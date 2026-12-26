/**
 * @fileoverview Domain trust policies, untrusted source classification,
 * 7-point structured verification checklist rules, and conservative automated
 * recheck signal analysis for Student Offers.
 */

import { VERIFICATION_CHECKLIST_KEYS, VERIFIED_PUBLIC_STATUSES } from '@/config/offers.js';
import { validateAndNormalizeHttpsUrl } from '@/utils/url-safety.js';

/**
 * Domains that must NEVER be accepted as official proof of a student offer:
 * ordinary blogs, coupon aggregators, deal forums, URL shorteners, and social
 * media reposts.
 */
export const UNTRUSTED_SOURCE_DOMAINS = Object.freeze([
  // Coupon aggregators & deal sites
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
  // Social media & forums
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
  // Blogging / newsletter platforms (non-official reposts)
  'medium.com',
  'substack.com',
  'blogspot.com',
  'wordpress.com',
  'tumblr.com',
  'hashnode.dev',
  'dev.to',
  // URL shorteners hiding final origin
  'bit.ly',
  'tinyurl.com',
  't.co',
  'lnkd.in',
  'goo.gl',
  'ow.ly',
]);

const WITHDRAWAL_PHRASES = Object.freeze([
  'offer has ended',
  'promotion has ended',
  'no longer available',
  'no longer accepting',
  'program has been discontinued',
  'offer expired',
  'student discount has ended',
  'this offer is no longer active',
]);

const ACCESS_CONTROL_PHRASES = Object.freeze([
  'verify you are human',
  'captcha',
  'cf-turnstile',
  'just a moment',
  'sign in to continue',
  'log in to continue',
  'please log in',
  'access denied',
]);

function matchesDomainOrSubdomain(hostname, domain) {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

/**
 * Checks whether a hostname belongs to a blocked aggregator, social repost,
 * ordinary blog host, or URL shortener.
 */
export function findUntrustedSourceDomain(hostname) {
  const host = String(hostname || '').trim().toLowerCase();
  if (!host) return null;
  return UNTRUSTED_SOURCE_DOMAINS.find((blocked) => matchesDomainOrSubdomain(host, blocked)) || null;
}

/**
 * Validates whether an official source URL satisfies source-trust policy:
 *  - Rejects ordinary blogs, coupon aggregators, URL shorteners, and social reposts.
 *  - Distinguishes provider-owned domains vs `authorized_partner` / `vendor_confirmation`.
 *  - Rejects `authorized_partner` entries without meaningful authorization evidence notes
 *    when hosted on a distinct third-party domain.
 */
export function validateOfficialSourceTrust({
  sourceUrl,
  sourceType = 'official_offer_page',
  evidenceNote = '',
  brandWebsiteUrl = null,
} = {}) {
  const parsed = validateAndNormalizeHttpsUrl(sourceUrl, { stripTrackingParams: false });
  if (!parsed.valid) {
    return {
      trusted: false,
      classification: 'invalid_url',
      reason: parsed.error || 'Official source URL must be a valid public HTTPS URL.',
    };
  }

  const blockedDomain = findUntrustedSourceDomain(parsed.hostname);
  if (blockedDomain) {
    return {
      trusted: false,
      classification: 'untrusted_aggregator_or_social',
      reason: `Sources hosted on ${blockedDomain} (blog, coupon aggregator, social media repost, or shortener) cannot serve as official proof.`,
    };
  }

  let brandHost = null;
  if (brandWebsiteUrl) {
    const brandParsed = validateAndNormalizeHttpsUrl(brandWebsiteUrl, { stripTrackingParams: false });
    if (brandParsed.valid) brandHost = brandParsed.hostname;
  }

  const note = String(evidenceNote || '').trim();
  const isProviderHosted = Boolean(
    brandHost &&
      (parsed.hostname === brandHost ||
        parsed.hostname.endsWith(`.${brandHost}`) ||
        brandHost.endsWith(`.${parsed.hostname}`)),
  );

  if (sourceType === 'authorized_partner' || sourceType === 'vendor_confirmation') {
    if (!isProviderHosted && note.length < 10) {
      return {
        trusted: false,
        classification: 'missing_partner_documentation',
        reason:
          'Authorised partner or vendor confirmation URLs on an external domain require reviewer evidence notes (min 10 characters).',
      };
    }
    return {
      trusted: true,
      classification: sourceType,
      reason: null,
    };
  }

  return {
    trusted: true,
    classification: isProviderHosted ? 'provider_official' : 'official_external',
    reason: null,
  };
}

/**
 * Validates the 7 structured verification checks recorded by an administrator:
 * - source_page_exists (boolean)
 * - offer_described_on_source (boolean)
 * - claim_url_working (boolean)
 * - eligibility_changed (boolean)
 * - countries_changed (boolean)
 * - expiry_passed (boolean)
 * - offer_withdrawn (boolean)
 *
 * Ensures broken, withdrawn, expired, or unconfirmed findings CANNOT confirm a
 * verified status and instead flag the offer as `needs_review`, `expired`, or `archived`.
 */
export function validateStructuredVerificationChecklist(findings, nextStatus) {
  if (!findings || typeof findings !== 'object') {
    return {
      valid: false,
      normalized: null,
      errors: ['Structured 7-point verification checklist is required.'],
    };
  }

  const normalized = {};
  const errors = [];

  for (const key of VERIFICATION_CHECKLIST_KEYS) {
    if (typeof findings[key] !== 'boolean') {
      errors.push(`Checklist item "${key}" must be explicitly checked as true or false.`);
    } else {
      normalized[key] = findings[key];
    }
  }

  if (errors.length > 0) {
    return { valid: false, normalized: null, errors };
  }

  const isClaimingVerified = VERIFIED_PUBLIC_STATUSES.includes(nextStatus);

  if (normalized.expiry_passed && isClaimingVerified) {
    errors.push('Cannot mark offer as verified when "expiry_passed" is true; transition to "expired" or "needs_review".');
  }

  if (normalized.offer_withdrawn && isClaimingVerified) {
    errors.push('Cannot mark offer as verified when "offer_withdrawn" is true; transition to "expired", "needs_review", or "archived".');
  }

  if (!normalized.source_page_exists && isClaimingVerified) {
    errors.push('Cannot verify an offer when the source page no longer exists ("source_page_exists" is false); flag for review.');
  }

  if (!normalized.offer_described_on_source && isClaimingVerified) {
    errors.push('Cannot verify an offer if the student benefit is no longer described on the source page; flag for review.');
  }

  if (!normalized.claim_url_working && isClaimingVerified) {
    errors.push('Cannot verify an offer while the claim URL is failing ("claim_url_working" is false); flag for review.');
  }

  if ((normalized.eligibility_changed || normalized.countries_changed) && nextStatus === 'recently_rechecked') {
    errors.push('Cannot mark "recently_rechecked" while eligibility or country changes remain unreviewed; update terms first via "needs_review" or "eligibility_checked".');
  }

  return {
    valid: errors.length === 0,
    normalized,
    errors,
  };
}

/**
 * Computes a compact deterministic FNV-1a hex fingerprint of normalized text
 * so scheduled rechecks can detect meaningful source-page copy changes cleanly
 * across both browser/Node and Edge runtimes without heavy crypto setup.
 */
function stripHtmlToPlainText(rawText) {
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

export function computeTextFingerprint(rawText) {
  const normalized = stripHtmlToPlainText(rawText);

  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, '0')}-${normalized.length}`;
}

/**
 * Evaluates conservative automated recheck responses.
 * INVARIANT: Never promotes an offer to any verified status (`official_source_checked`,
 * `eligibility_checked`, or `recently_rechecked`). Only detects problems and flags
 * `needs_review` or `expired` for human review.
 */
export function evaluateAutomatedRecheckSignals({
  offer,
  sourceProbe = null,
  claimProbe = null,
  now = new Date(),
} = {}) {
  const checkedAt = now.toISOString();

  if (offer?.expires_at) {
    const exp = new Date(offer.expires_at);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() <= now.getTime()) {
      return {
        checkedAt,
        nextVerificationStatus: 'expired',
        outcome: 'flagged_expired',
        requiresHumanReview: true,
        sourceContentHash: offer.source_content_hash || null,
        summary: 'Confirmed expiry timestamp has passed.',
      };
    }
  }

  const probes = [
    { kind: 'source', res: sourceProbe },
    { kind: 'claim', res: claimProbe },
  ];

  for (const { kind, res } of probes) {
    if (!res) continue;
    const status = Number(res.status || 0);
    const bodyLower = String(res.bodyText || '').toLowerCase();

    if (
      status === 401 ||
      status === 403 ||
      status === 429 ||
      ACCESS_CONTROL_PHRASES.some((phrase) => bodyLower.includes(phrase))
    ) {
      return {
        checkedAt,
        nextVerificationStatus: 'needs_review',
        outcome: 'flagged_access_control',
        requiresHumanReview: true,
        sourceContentHash: offer?.source_content_hash || null,
        summary: `Stopped without bypassing access control or CAPTCHA on ${kind} URL (HTTP ${status || 'gated'}).`,
      };
    }

    if (res.timedOut || res.networkError || status >= 500) {
      return {
        checkedAt,
        nextVerificationStatus: 'needs_review',
        outcome: 'flagged_transient_error',
        requiresHumanReview: true,
        sourceContentHash: offer?.source_content_hash || null,
        summary: `Transient or server failure probing ${kind} URL (${res.timedOut ? 'timeout' : status || 'network error'}).`,
      };
    }

    if (status === 404 || status === 410 || (status >= 400 && status < 500)) {
      return {
        checkedAt,
        nextVerificationStatus: 'needs_review',
        outcome: kind === 'claim' ? 'flagged_claim_broken' : 'flagged_source_missing',
        requiresHumanReview: true,
        sourceContentHash: offer?.source_content_hash || null,
        summary: `${kind === 'claim' ? 'Claim' : 'Official source'} URL returned HTTP ${status}.`,
      };
    }
  }

  const sourceBody = String(sourceProbe?.bodyText || '');
  const sourceBodyLower = sourceBody.toLowerCase();
  if (WITHDRAWAL_PHRASES.some((phrase) => sourceBodyLower.includes(phrase))) {
    return {
      checkedAt,
      nextVerificationStatus: 'needs_review',
      outcome: 'flagged_offer_withdrawn',
      requiresHumanReview: true,
      sourceContentHash: offer?.source_content_hash || null,
      summary: 'Source page text contains possible offer withdrawal notice; flagged for human verification.',
    };
  }

  const nextHash = sourceBody ? computeTextFingerprint(sourceBody) : offer?.source_content_hash || null;
  if (offer?.source_content_hash && nextHash && offer.source_content_hash !== nextHash) {
    return {
      checkedAt,
      nextVerificationStatus: 'needs_review',
      outcome: 'flagged_content_changed',
      requiresHumanReview: true,
      sourceContentHash: nextHash,
      summary: 'Source page text fingerprint changed since last verification; human review required.',
    };
  }

  // Working URLs NEVER automatically verify or renew approval — only log non-failing signal
  return {
    checkedAt,
    nextVerificationStatus: null,
    outcome: 'unchanged_signal',
    requiresHumanReview: false,
    sourceContentHash: nextHash,
    summary: 'Automated HTTP check succeeded without drift or withdrawal markers (human status unchanged).',
  };
}

const UNSUPPORTED_MARKETING_PHRASES = Object.freeze([
  /\b100%\s*free\b/i,
  /\bguaranteed\b/i,
]);

/**
 * Validates Phase 3 honest labeling & phrasing constraints so trials requiring
 * cards, usage credits, general free plans, or paid discounts never make
 * misleading "100% free" or "guaranteed" claims without evidence.
 */
export function validateHonestBenefitClaims(offer = {}) {
  const errors = [];
  const textFields = [
    offer.name,
    offer.short_description,
    offer.description,
    offer.full_description,
    offer.benefit_details,
  ]
    .filter(Boolean)
    .join(' ');

  for (const pattern of UNSUPPORTED_MARKETING_PHRASES) {
    if (pattern.test(textFields)) {
      if (pattern.source.includes('100%') && offer.offer_is_completely_free === true && !offer.payment_card_required) {
        continue;
      }
      errors.push(
        `Marketing text contains "${pattern.source}" which requires confirmed non-paid, non-card-gated evidence.`,
      );
    }
  }

  if (offer.offer_type === 'free_trial' && offer.offer_is_completely_free && offer.payment_card_required) {
    errors.push('A free trial requiring a payment card must not be marked completely free.');
  }

  if (offer.offer_type === 'free_credits' && offer.offer_is_completely_free && offer.auto_renewal) {
    errors.push('Credit offers with auto-renewal must disclose renewal conditions rather than completely free.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
