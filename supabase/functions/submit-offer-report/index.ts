// Public edge endpoint for submitting student offer reports.
// Enforces offer publication check, sanitization, salted hashing (zero raw IP
// retention), and hourly rate limiting without granting direct anon DB inserts.

import {
  buildCorsHeaders,
  createServiceClient,
  jsonResponse,
  sanitizeText,
} from '../_shared/admin-auth.ts';

const VALID_REASONS = new Set([
  'expired',
  'broken_link',
  'eligibility_changed',
  'benefit_changed',
  'inaccurate_terms',
  'region_restriction',
  'other',
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_REPORTS_PER_HOUR = 5;

async function hashReporterIp(ip: string): Promise<string> {
  const salt =
    Deno.env.get('REPORT_HASH_SALT') ||
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ||
    '';
  if (!salt) {
    throw new Error('Missing server salt configuration for report fingerprinting.');
  }
  const dayBucket = new Date().toISOString().slice(0, 10);
  const input = new TextEncoder().encode(`${salt}:${dayBucket}:${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405, corsHeaders);
  }

  const MAX_BODY_BYTES = 16_384;
  const ALLOWED_KEYS = new Set(['offer_id', 'report_reason', 'details']);
  const contentLength = Number(req.headers.get('content-length') || '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Request payload too large.' }, 413, corsHeaders);
  }

  let body: Record<string, unknown>;
  try {
    const rawText = await req.text();
    if (new TextEncoder().encode(rawText).byteLength > MAX_BODY_BYTES) {
      return jsonResponse({ error: 'Request payload too large.' }, 413, corsHeaders);
    }
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders);
  }

  const unknownKeys = Object.keys(body).filter((k) => !ALLOWED_KEYS.has(k));
  if (unknownKeys.length > 0) {
    return jsonResponse({ error: 'Unexpected request fields.' }, 400, corsHeaders);
  }

  const offerId = typeof body.offer_id === 'string' ? body.offer_id.trim() : '';
  const reason = typeof body.report_reason === 'string' ? body.report_reason.trim() : '';
  const details = sanitizeText(body.details, 1000);

  if (!UUID_REGEX.test(offerId)) {
    return jsonResponse({ error: 'Valid offer_id is required.' }, 400, corsHeaders);
  }

  if (!VALID_REASONS.has(reason)) {
    return jsonResponse({ error: 'Valid report_reason is required.' }, 400, corsHeaders);
  }

  const serviceClient = createServiceClient();

  // Confirm target offer exists and is published (prevent probing draft slugs/UUIDs)
  const { data: offerRow, error: offerError } = await serviceClient
    .from('offers')
    .select('id')
    .eq('id', offerId)
    .eq('publication_status', 'published')
    .neq('verification_status', 'archived')
    .maybeSingle();

  if (offerError || !offerRow) {
    return jsonResponse({ error: 'Target published offer not found.' }, 404, corsHeaders);
  }

  const forwardedParts = (req.headers.get('x-forwarded-for') || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const clientIp =
    req.headers.get('cf-connecting-ip')?.trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    forwardedParts[forwardedParts.length - 1] ||
    'unknown';
  const fingerprint = await hashReporterIp(clientIp);
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

  const { count, error: rateError } = await serviceClient
    .from('offer_reports')
    .select('id', { count: 'exact', head: true })
    .eq('reporter_fingerprint', fingerprint)
    .gte('created_at', oneHourAgo);

  if (!rateError && typeof count === 'number' && count >= MAX_REPORTS_PER_HOUR) {
    return jsonResponse(
      { error: 'Too many reports submitted recently. Please try again later.' },
      429,
      corsHeaders,
    );
  }

  const { data: inserted, error: insertError } = await serviceClient
    .from('offer_reports')
    .insert({
      offer_id: offerId,
      report_reason: reason,
      details,
      reporter_fingerprint: fingerprint,
      triage_status: 'open',
    })
    .select('id, created_at')
    .single();

  if (insertError) {
    return jsonResponse({ error: 'Unable to record offer report.' }, 500, corsHeaders);
  }

  return jsonResponse({ ok: true, reportId: inserted.id, createdAt: inserted.created_at }, 201, corsHeaders);
});
