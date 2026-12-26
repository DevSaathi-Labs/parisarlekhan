// Conservative scheduled recheck worker for DevSaathi Labs Student Offers.
// Invoked by scheduled cron (x-cron-secret) or an authorized admin reviewer.
// Enforces:
//   - strict HTTPS + private-network SSRF blocking
//   - conservative sequential pacing (MIN_INTER_REQUEST_MS = 2000ms)
//   - per-request timeout (REQUEST_TIMEOUT_MS = 8000ms) & capped transient retries (MAX_RETRIES = 1)
//   - respects provider access controls (401/403/429/CAPTCHA -> stops immediately & flags needs_review)
//   - NEVER promotes an offer to verified status automatically; only logs telemetry or flags needs_review/expired.

import {
  buildCorsHeaders,
  createServiceClient,
  jsonResponse,
  requireServerAdmin,
  validateStrictHttpsUrl,
} from '../_shared/admin-auth.ts';
import { evaluateRecheckSignals, type ProbeResult } from '../_shared/offer-trust.ts';

const MAX_BATCH_SIZE = 8;
const MIN_INTER_REQUEST_MS = 2000;
const REQUEST_TIMEOUT_MS = 8000;
const MAX_RETRIES = 1;
const RETRY_DELAY_MS = 1500;
const MAX_BODY_CHARS = 65536;

function constantTimeEquals(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const MAX_REDIRECTS = 5;

async function fetchWithValidatedRedirects(initialUrl: string): Promise<Response | null> {
  let currentUrl: string | null = validateStrictHttpsUrl(initialUrl);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!currentUrl) return null;

    const response = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        'User-Agent': 'DevSaathiLabs-OfferVerifier/1.0 (+https://www.devsaathilabs.com/offers/how-we-verify)',
        Accept: 'text/html,application/xhtml+xml;q=0.9,text/plain;q=0.5',
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) return response;
      const resolved = new URL(location, currentUrl).toString();
      currentUrl = validateStrictHttpsUrl(resolved);
      if (!currentUrl) return null;
      continue;
    }

    return response;
  }

  return null;
}

async function probeUrlConservatively(rawUrl: string): Promise<ProbeResult> {
  const safeUrl = validateStrictHttpsUrl(rawUrl);
  if (!safeUrl) {
    return { status: 400, bodyText: '', networkError: true };
  }

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const response = await fetchWithValidatedRedirects(safeUrl);
      if (!response) {
        return { status: 400, bodyText: '', networkError: true };
      }

      // Never retry auth gates, rate limits, or client 4xx responses
      if (response.status === 401 || response.status === 403 || response.status === 429) {
        return { status: response.status, bodyText: '' };
      }

      if (response.status >= 500 && attempt < MAX_RETRIES) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }

      const rawText = await response.text();
      return {
        status: response.status,
        bodyText: rawText.slice(0, MAX_BODY_CHARS),
      };
    } catch (err) {
      const timedOut = err instanceof Error && err.name === 'TimeoutError';
      if (attempt < MAX_RETRIES) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      return {
        status: 0,
        bodyText: '',
        timedOut,
        networkError: !timedOut,
      };
    }
  }

  return { status: 0, bodyText: '', networkError: true };
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405, corsHeaders);
  }

  const cronSecret = Deno.env.get('RECHECK_CRON_SECRET') || '';
  const providedCronHeader = req.headers.get('x-cron-secret') || '';

  let serviceClient = createServiceClient();
  let triggeredByUserId: string | null = null;
  let triggerLabel = 'scheduled_cron';

  if (cronSecret && constantTimeEquals(providedCronHeader, cronSecret)) {
    triggerLabel = 'scheduled_cron';
  } else {
    try {
      const adminCtx = await requireServerAdmin(req, ['super_admin', 'admin']);
      serviceClient = adminCtx.serviceClient;
      triggeredByUserId = adminCtx.userId;
      triggerLabel = `admin:${adminCtx.role}`;
    } catch (err) {
      const status = typeof (err as { status?: number })?.status === 'number'
        ? (err as { status: number }).status
        : 401;
      const msg = err instanceof Error ? err.message : 'Unauthorized';
      return jsonResponse({ error: msg }, status, corsHeaders);
    }
  }

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const targetOfferId = typeof body.offer_id === 'string' ? body.offer_id.trim() : null;
  const now = new Date();
  const nowIso = now.toISOString();

  let query = serviceClient
    .from('offers')
    .select(
      'id, slug, verification_status, publication_status, official_source_url, official_claim_url, expires_at, next_review_at, last_checked_at, source_content_hash',
    )
    .eq('publication_status', 'published')
    .in('verification_status', ['official_source_checked', 'eligibility_checked', 'recently_rechecked'])
    .limit(MAX_BATCH_SIZE);

  if (targetOfferId) {
    query = query.eq('id', targetOfferId);
  } else {
    query = query.or(`next_review_at.lte.${nowIso},next_review_at.is.null`);
  }

  const { data: candidates, error: queryErr } = await query;
  if (queryErr) {
    return jsonResponse({ error: `Failed to query due offers: ${queryErr.message}` }, 500, corsHeaders);
  }

  const results: Array<{
    offer_id: string;
    slug: string;
    outcome: string;
    flagged_status: string | null;
    summary: string;
  }> = [];

  for (let i = 0; i < (candidates || []).length; i += 1) {
    const offer = candidates![i];
    if (i > 0) {
      await sleep(MIN_INTER_REQUEST_MS);
    }

    const sourceProbe = await probeUrlConservatively(offer.official_source_url);
    await sleep(MIN_INTER_REQUEST_MS);
    const claimProbe = await probeUrlConservatively(offer.official_claim_url);

    const evaluation = evaluateRecheckSignals({
      offer,
      sourceProbe,
      claimProbe,
      now: new Date(),
    });

    const newStatus = evaluation.nextVerificationStatus || offer.verification_status;

    await serviceClient.from('offer_verification_logs').insert({
      offer_id: offer.id,
      checked_by: triggeredByUserId,
      reviewer_label: triggerLabel,
      check_method: 'scheduled_recheck',
      previous_status: offer.verification_status,
      new_status: newStatus,
      official_source_url: offer.official_source_url,
      http_status: sourceProbe.status || null,
      notes: evaluation.summary,
      check_findings: {
        automated_probe: true,
        source_http_status: sourceProbe.status,
        claim_http_status: claimProbe.status,
        outcome: evaluation.outcome,
      },
      is_public_summary: evaluation.nextVerificationStatus !== null,
      checked_at: evaluation.checkedAt,
    });

    await serviceClient
      .from('offers')
      .update({
        last_auto_check_at: evaluation.checkedAt,
        auto_check_outcome: evaluation.outcome,
        source_content_hash: evaluation.sourceContentHash,
        ...(evaluation.nextVerificationStatus
          ? {
              verification_status: evaluation.nextVerificationStatus,
              flag_reason: evaluation.summary.slice(0, 500),
            }
          : {}),
      })
      .eq('id', offer.id);

    results.push({
      offer_id: offer.id,
      slug: offer.slug,
      outcome: evaluation.outcome,
      flagged_status: evaluation.nextVerificationStatus,
      summary: evaluation.summary,
    });
  }

  return jsonResponse(
    {
      ok: true,
      processed: results.length,
      results,
    },
    200,
    corsHeaders,
  );
});
