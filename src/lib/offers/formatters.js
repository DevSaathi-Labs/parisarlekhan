/**
 * @fileoverview Shared formatting and display helpers for Student Offers UI.
 * Prevents duplicate status/date/country mapping across cards, directories,
 * and detail views.
 */

import { OFFER_COUNTRIES } from '@/config/offers.js';
import { getEffectiveVerificationStatus } from '@/lib/offers/repository.js';

const BENEFIT_TYPE_LABELS = Object.freeze({
  free_plan: 'Free Plan',
  discount: 'Student Discount',
  credits: 'Credits',
  extended_trial: 'Extended Trial',
  license: 'Student License',
  bundle: 'Bundle',
  other: 'Student Benefit',
});

const OFFER_TYPE_LABELS = Object.freeze({
  free_for_verified_students: 'Free for verified students',
  free_trial: 'Free trial',
  free_credits: 'Free credits',
  student_discount: 'Student discount',
  special_student_pricing: 'Special student pricing',
  free_general_plan: 'Free general plan (not student-exclusive)',
  institution_dependent_access: 'Institution-dependent access',
  student_membership: 'Student membership',
  seasonal_offer: 'Seasonal offer',
  limited_time_promotion: 'Limited-time promotion',
});

const REVIEW_STATUS_LABELS = Object.freeze({
  DRAFT: 'Draft (internal)',
  NEEDS_VERIFICATION: 'Needs verification',
  SOURCE_CHECKED: 'Source checked',
  ACTIVE: 'Active',
  PAUSED: 'Paused',
  EXPIRED: 'Expired',
  NEEDS_RECHECK: 'Needs recheck',
});

const AVAILABILITY_STATUS_LABELS = Object.freeze({
  INDIA_AVAILABLE: 'Available in India',
  GLOBAL: 'Global (includes India unless excluded)',
  REGIONAL: 'Regional availability',
  US_ONLY: 'US only (not India)',
  INSTITUTION_ONLY: 'Institution partnership required',
  UNAVAILABLE_IN_INDIA: 'Unavailable in India',
  UNKNOWN: 'Availability unconfirmed',
});

const SOURCE_TYPE_LABELS = Object.freeze({
  official_offer_page: 'Official Offer Page',
  official_pricing: 'Official Pricing Page',
  official_terms: 'Official Terms & Eligibility',
  official_announcement: 'Official Announcement',
  authorized_partner: 'Authorized Partner URL',
  vendor_confirmation: 'Provider Confirmation',
  screenshot_evidence: 'Captured Snapshot',
});

const COUNTRY_NAME_MAP = new Map(OFFER_COUNTRIES.map((c) => [c.code, c.label]));

export function formatBenefitType(benefitType) {
  return BENEFIT_TYPE_LABELS[benefitType] || 'Student Benefit';
}

export function formatOfferType(offerType) {
  return OFFER_TYPE_LABELS[offerType] || 'Student discount';
}

export function formatReviewStatus(reviewStatus) {
  return REVIEW_STATUS_LABELS[reviewStatus] || 'Draft (internal)';
}

export function formatAvailabilityStatus(availabilityStatus) {
  return AVAILABILITY_STATUS_LABELS[availabilityStatus] || 'Availability unconfirmed';
}

export function buildCostAndRenewalSummary(offer) {
  if (!offer) return 'Check official provider terms before subscribing.';
  if (offer.offer_type === 'free_credits') {
    return offer.credit_expiry
      ? `Credit benefit (not cash). Expiry: ${offer.credit_expiry}.`
      : 'Usage credits only (not cash value). Check credit expiry on official portal.';
  }
  if (offer.offer_type === 'free_general_plan') {
    return 'Free general plan available without student status — listed for transparency, not student-exclusive.';
  }
  if (offer.auto_renewal && offer.price_after_offer != null) {
    const currency = offer.billing_currency || offer.benefit_currency || 'USD';
    return `Auto-renews after offer period at ${currency} ${offer.price_after_offer}. Cancellation required before renewal.`;
  }
  if (offer.payment_card_required) {
    return 'Payment card required by provider during signup.';
  }
  if (offer.payment_method_required === true) {
    return 'Payment method required by provider.';
  }
  if (offer.payment_method_required === false && offer.offer_is_completely_free) {
    return 'No payment method required during verified student period.';
  }
  return offer.renewal_conditions || 'Confirm renewal and billing rules on official terms page.';
}

export function formatSourceType(sourceType) {
  return SOURCE_TYPE_LABELS[sourceType] || 'Official Source';
}

export function formatCountryList(countryAvailability, isGlobal = false) {
  if (isGlobal || (Array.isArray(countryAvailability) && countryAvailability.includes('GLOBAL'))) {
    const specific = Array.isArray(countryAvailability)
      ? countryAvailability.filter((code) => code !== 'GLOBAL')
      : [];
    if (specific.length === 0) return 'Global availability';
    const names = specific.map((code) => COUNTRY_NAME_MAP.get(code) || code).join(', ');
    return `Global (${names})`;
  }

  if (!Array.isArray(countryAvailability) || countryAvailability.length === 0) {
    return 'Region not specified';
  }

  return countryAvailability.map((code) => COUNTRY_NAME_MAP.get(code) || code).join(', ');
}

export function formatDisplayDate(isoValue) {
  if (!isoValue) return null;
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

/**
 * Returns honest badge state for an offer using the controlled Phase 3
 * workflow states. Never labels expired or unconfirmed offers as verified.
 */
export function getVerificationDisplay(offer, now = new Date()) {
  const effective = getEffectiveVerificationStatus(offer, now);

  switch (effective) {
    case 'official_source_checked':
      return {
        status: 'official_source_checked',
        label: 'Official source checked',
        tone: 'cobalt',
      };
    case 'eligibility_checked':
      return {
        status: 'eligibility_checked',
        label: 'Eligibility checked',
        tone: 'cobalt',
      };
    case 'recently_rechecked':
      return {
        status: 'recently_rechecked',
        label: 'Recently rechecked',
        tone: 'cobalt',
      };
    case 'verified':
      return {
        status: 'eligibility_checked',
        label: 'Verified',
        tone: 'cobalt',
      };
    case 'needs_review':
      return {
        status: 'needs_review',
        label: 'Needs review',
        tone: 'terracotta',
      };
    case 'expired':
      return {
        status: 'expired',
        label: 'Expired',
        tone: 'orange',
      };
    case 'archived':
      return {
        status: 'archived',
        label: 'Archived',
        tone: 'neutral',
      };
    default:
      return {
        status: 'unconfirmed',
        label: 'Unconfirmed',
        tone: 'neutral',
      };
  }
}
