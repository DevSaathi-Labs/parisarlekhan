// Shared server-side source trust, 7-point verification checklist validation,
// and conservative automated recheck signal analysis for Supabase Edge Functions.

export const UNTRUSTED_SOURCE_DOMAINS = [
  'retailmenot.com',
  'groupon.com',
  'joinhoney.com',
  'honey.com',
  'couponfollow.com',
  'coupons.com',
  'dealnews.com',
  'slickdeals.net',
  'grabon.in',
  'coupondunia.in',
  'cashkaro.com',
  'desidime.com',
  'reddit.com',
  'x.com',
  'twitter.com',
  'facebook.com',
  'instagram.com',
  'linkedin.com',
  'youtube.com',
  'youtu.be',
  'tiktok.com',
  'pinterest.com',
  'quora.com',
  'threads.net',
  'medium.com',
  'substack.com',
  'blogspot.com',
  'wordpress.com',
  'tumblr.com',
  'hashnode.dev',
  'dev.to',
  'bit.ly',
  'tinyurl.com',
  't.co',
  'lnkd.in',
  'goo.gl',
  'ow.ly',
];

export const CHECKLIST_KEYS = [
  'source_page_exists',
  'offer_described_on_source',
  'claim_url_working',
  'eligibility_changed',
  'countries_changed',
  'expiry_passed',
  'offer_withdrawn',
] as const;

const VERIFIED_STATES = new Set([
  'official_source_checked',
  'eligibility_checked',
  'recently_rechecked',
]);

const WITHDRAWAL_PHRASES = [
  'offer has ended',
  'promotion has ended',
  'no longer available',
  'no longer accepting',
  'program has been discontinued',
  'offer expired',
  'student discount has ended',
  'this offer is no longer active',
];

const ACCESS_CONTROL_PHRASES = [
  'verify you are human',
  'captcha',
  'cf-turnstile',
  'just a moment',
  'sign in to continue',
  'log in to continue',
  'please log in',
  'access denied',
];

export function findUntrustedSourceDomain(rawUrl: string): string | null {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return (
      UNTRUSTED_SOURCE_DOMAINS.find((d) => host === d || host.endsWith(`.${d}`)) || null
    );
  } catch {
    return 'invalid-url';
  }
}

export function validateSourceDomainTrust(
  sourceUrl: string,
  sourceType: string,
  evidenceNote: string | null,
): string | null {
  const blocked = findUntrustedSourceDomain(sourceUrl);
  if (blocked) {
    return `Sources hosted on ${blocked} (blog, coupon aggregator, social repost, or URL shortener) cannot serve as official proof.`;
  }

  if (
    (sourceType === 'authorized_partner' || sourceType === 'vendor_confirmation') &&
    (!evidenceNote || evidenceNote.trim().length < 10)
  ) {
    return 'Authorized partner or vendor confirmation URLs require reviewer evidence notes (min 10 characters).';
  }

  return null;
}

export function validateChecklistFindings(
  findings: unknown,
  nextStatus: string,
): { valid: boolean; normalized: Record<string, boolean> | null; error: string | null } {
  if (!findings || typeof findings !== 'object' || Array.isArray(findings)) {
    return { valid: false, normalized: null, error: 'Structured 7-point check_findings is required.' };
  }

  const record = findings as Record<string, unknown>;
  const normalized: Record<string, boolean> = {};

  for (const key of CHECKLIST_KEYS) {
    if (typeof record[key] !== 'boolean') {
      return {
        valid: false,
        normalized: null,
        error: `Checklist field "${key}" must be an explicit boolean.`,
      };
    }
    normalized[key] = Boolean(record[key]);
  }

  const claimingVerified = VERIFIED_STATES.has(nextStatus);
  if (claimingVerified && normalized.expiry_passed) {
    return {
      valid: false,
      normalized: null,
      error: 'Cannot mark offer as verified when expiry_passed is true.',
    };
  }
  if (claimingVerified && normalized.offer_withdrawn) {
    return {
      valid: false,
      normalized: null,
      error: 'Cannot mark offer as verified when offer_withdrawn is true.',
    };
  }
  if (
    claimingVerified &&
    (!normalized.source_page_exists ||
      !normalized.offer_described_on_source ||
      !normalized.claim_url_working)
  ) {
    return {
      valid: false,
      normalized: null,
      error:
        'Source page existence, active offer description, and working claim URL must all be confirmed before verifying.',
    };
  }
  if (
    (normalized.eligibility_changed || normalized.countries_changed) &&
    nextStatus === 'recently_rechecked'
  ) {
    return {
      valid: false,
      normalized: null,
      error:
        'Cannot mark recently_rechecked while eligibility_changed or countries_changed is true; update terms first.',
    };
  }

  return { valid: true, normalized, error: null };
}

function stripHtmlToPlainText(rawText: string): string {
  const input = String(rawText || '');
  const lower = input.toLowerCase();
  let result = '';
  let i = 0;

  while (i < input.length) {
    const lt = input.indexOf('<', i);
    if (lt === -1) {
      result += input.slice(i);
      break;
    }
    if (lt > i) {
      result += input.slice(i, lt);
    }
    const gt = input.indexOf('>', lt + 1);
    if (gt === -1) break;

    const head = lower.slice(lt + 1, Math.min(gt, lt + 12)).trimStart();
    if (head.startsWith('script') && (head.length === 6 || head[6] <= ' ')) {
      const end = lower.indexOf('</script', gt + 1);
      const endGt = end === -1 ? -1 : input.indexOf('>', end + 8);
      result += ' ';
      i = endGt === -1 ? gt + 1 : endGt + 1;
      continue;
    }
    if (head.startsWith('style') && (head.length === 5 || head[5] <= ' ')) {
      const end = lower.indexOf('</style', gt + 1);
      const endGt = end === -1 ? -1 : input.indexOf('>', end + 7);
      result += ' ';
      i = endGt === -1 ? gt + 1 : endGt + 1;
      continue;
    }

    result += ' ';
    i = gt + 1;
  }

  return result.replace(/\s+/g, ' ').trim().toLowerCase();
}

export function computeTextFingerprint(rawHtml: string): string {
  const normalized = stripHtmlToPlainText(rawHtml);

  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, '0')}-${normalized.length}`;
}

export interface ProbeResult {
  status: number;
  bodyText: string;
  timedOut?: boolean;
  networkError?: boolean;
}

export function evaluateRecheckSignals(params: {
  offer: { expires_at?: string | null; source_content_hash?: string | null };
  sourceProbe: ProbeResult | null;
  claimProbe: ProbeResult | null;
  now?: Date;
}) {
  const now = params.now || new Date();
  const checkedAt = now.toISOString();

  if (params.offer.expires_at) {
    const exp = new Date(params.offer.expires_at);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() <= now.getTime()) {
      return {
        checkedAt,
        nextVerificationStatus: 'expired' as const,
        outcome: 'flagged_expired' as const,
        sourceContentHash: params.offer.source_content_hash || null,
        summary: 'Confirmed expiry timestamp has passed.',
      };
    }
  }

  for (const [kind, res] of [
    ['source', params.sourceProbe] as const,
    ['claim', params.claimProbe] as const,
  ]) {
    if (!res) continue;
    const bodyLower = (res.bodyText || '').toLowerCase();

    if (
      res.status === 401 ||
      res.status === 403 ||
      res.status === 429 ||
      ACCESS_CONTROL_PHRASES.some((p) => bodyLower.includes(p))
    ) {
      return {
        checkedAt,
        nextVerificationStatus: 'needs_review' as const,
        outcome: 'flagged_access_control' as const,
        sourceContentHash: params.offer.source_content_hash || null,
        summary: `Stopped without bypassing access control or CAPTCHA on ${kind} URL (HTTP ${res.status || 'gated'}).`,
      };
    }

    if (res.timedOut || res.networkError || res.status >= 500) {
      return {
        checkedAt,
        nextVerificationStatus: 'needs_review' as const,
        outcome: 'flagged_transient_error' as const,
        sourceContentHash: params.offer.source_content_hash || null,
        summary: `Transient failure probing ${kind} URL (${res.timedOut ? 'timeout' : res.status || 'network'}).`,
      };
    }

    if (res.status >= 400) {
      return {
        checkedAt,
        nextVerificationStatus: 'needs_review' as const,
        outcome: (kind === 'claim' ? 'flagged_claim_broken' : 'flagged_source_missing') as const,
        sourceContentHash: params.offer.source_content_hash || null,
        summary: `${kind} URL returned HTTP ${res.status}.`,
      };
    }
  }

  const sourceBody = params.sourceProbe?.bodyText || '';
  if (WITHDRAWAL_PHRASES.some((p) => sourceBody.toLowerCase().includes(p))) {
    return {
      checkedAt,
      nextVerificationStatus: 'needs_review' as const,
      outcome: 'flagged_offer_withdrawn' as const,
      sourceContentHash: params.offer.source_content_hash || null,
      summary: 'Source page contains possible withdrawal notice; flagged for human verification.',
    };
  }

  const nextHash = sourceBody ? computeTextFingerprint(sourceBody) : params.offer.source_content_hash || null;
  if (params.offer.source_content_hash && nextHash && params.offer.source_content_hash !== nextHash) {
    return {
      checkedAt,
      nextVerificationStatus: 'needs_review' as const,
      outcome: 'flagged_content_changed' as const,
      sourceContentHash: nextHash,
      summary: 'Source page content fingerprint changed since prior verification; human review required.',
    };
  }

  return {
    checkedAt,
    nextVerificationStatus: null,
    outcome: 'unchanged_signal' as const,
    sourceContentHash: nextHash,
    summary: 'Automated HTTP check succeeded without drift or withdrawal markers (human status unchanged).',
  };
}
