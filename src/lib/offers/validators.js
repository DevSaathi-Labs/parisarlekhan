/**
 * @fileoverview Pure input validators and normalizers for DevSaathi Labs
 * Student Offers records. Enforces schema bounds, country normalization,
 * chronological dates (without inventing dates), and HTTPS URL normalization.
 */

import {
  AVAILABILITY_STATUSES,
  OFFER_BENEFIT_TYPES,
  OFFER_VERIFICATION_STATUSES,
  OFFER_PUBLICATION_STATUSES,
  OFFER_SOURCE_TYPES,
  OFFER_CHECK_METHODS,
  OFFER_REPORT_REASONS,
  OFFER_REPORT_TRIAGE_STATUSES,
  OFFER_TYPES,
  REVIEW_STATUSES,
  VERIFICATION_TRANSITIONS,
  VERIFIED_PUBLIC_STATUSES,
} from '@/config/offers.js';
import { validateAndNormalizeHttpsUrl, sanitizePlainText } from '@/utils/url-safety.js';
import {
  validateHonestBenefitClaims,
  validateOfficialSourceTrust,
  validateStructuredVerificationChecklist,
} from '@/lib/offers/trust.js';

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COUNTRY_CODE_REGEX = /^(GLOBAL|[A-Z]{2})$/;
const DOMAIN_REGEX = /^[a-z0-9.-]+\.[a-z]{2,}$/i;

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function validateSlug(rawSlug) {
  if (typeof rawSlug !== 'string') {
    return { valid: false, slug: null, error: 'Slug must be a string.' };
  }
  const normalized = rawSlug.trim().toLowerCase();
  if (!SLUG_REGEX.test(normalized) || normalized.length > 120) {
    return {
      valid: false,
      slug: null,
      error: 'Slug must contain lowercase alphanumeric characters separated by single hyphens.',
    };
  }
  return { valid: true, slug: normalized, error: null };
}

export function normalizeCountryCodes(rawCodes) {
  const input = Array.isArray(rawCodes) ? rawCodes : typeof rawCodes === 'string' ? [rawCodes] : [];
  const normalized = [];

  for (const raw of input) {
    if (typeof raw !== 'string') {
      return { valid: false, countries: null, isGlobal: false, error: 'Country code must be a string.' };
    }
    const code = raw.trim().toUpperCase();
    if (!COUNTRY_CODE_REGEX.test(code)) {
      return {
        valid: false,
        countries: null,
        isGlobal: false,
        error: `Invalid country code "${code}". Expected GLOBAL or ISO 3166-1 alpha-2.`,
      };
    }
    if (!normalized.includes(code)) {
      normalized.push(code);
    }
  }

  if (normalized.length === 0) {
    return {
      valid: false,
      countries: null,
      isGlobal: false,
      error: 'At least one country code or GLOBAL is required.',
    };
  }

  return {
    valid: true,
    countries: normalized,
    isGlobal: normalized.includes('GLOBAL'),
    error: null,
  };
}

function parseOptionalIsoTimestamp(value, fieldName, errors) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    errors.push(`${fieldName} must be a valid ISO-8601 date/timestamp when supplied.`);
    return null;
  }
  return date.toISOString();
}

export function validateBrandPayload(input = {}) {
  const errors = [];
  const slugCheck = validateSlug(input.slug);
  if (!slugCheck.valid) errors.push(slugCheck.error);

  const name = sanitizePlainText(input.name, 120);
  if (name.length < 1) errors.push('Brand name is required.');

  const websiteCheck = validateAndNormalizeHttpsUrl(input.website_url, { stripTrackingParams: true });
  if (!websiteCheck.valid) errors.push(`website_url: ${websiteCheck.error}`);

  let logoUrl = null;
  if (input.logo_url !== undefined && input.logo_url !== null && input.logo_url !== '') {
    const logoCheck = validateAndNormalizeHttpsUrl(input.logo_url, { stripTrackingParams: false });
    if (!logoCheck.valid) errors.push(`logo_url: ${logoCheck.error}`);
    else logoUrl = logoCheck.url;
  }

  const description = input.description ? sanitizePlainText(input.description, 1000) : null;

  return {
    valid: errors.length === 0,
    errors,
    data: errors.length
      ? null
      : {
          slug: slugCheck.slug,
          name,
          website_url: websiteCheck.url,
          logo_url: logoUrl,
          description,
        },
  };
}

export function validateCategoryPayload(input = {}) {
  const errors = [];
  const slugCheck = validateSlug(input.slug);
  if (!slugCheck.valid) errors.push(slugCheck.error);

  const name = sanitizePlainText(input.name, 80);
  if (name.length < 1) errors.push('Category name is required.');

  const description = input.description ? sanitizePlainText(input.description, 500) : null;
  const sortOrder = Number.isInteger(input.sort_order) ? input.sort_order : 0;

  return {
    valid: errors.length === 0,
    errors,
    data: errors.length
      ? null
      : {
          slug: slugCheck.slug,
          name,
          description,
          sort_order: sortOrder,
        },
  };
}

export function validateInstitutionPayload(input = {}) {
  const errors = [];
  const slugCheck = validateSlug(input.slug);
  if (!slugCheck.valid) errors.push(slugCheck.error);

  const name = sanitizePlainText(input.name, 160);
  if (name.length < 2) errors.push('Institution name must be at least 2 characters.');

  const countryCode = typeof input.country_code === 'string' ? input.country_code.trim().toUpperCase() : '';
  if (!/^[A-Z]{2}$/.test(countryCode)) {
    errors.push('country_code must be an uppercase ISO 3166-1 alpha-2 code.');
  }

  let domain = null;
  if (input.domain) {
    const cleanDomain = String(input.domain).trim().toLowerCase();
    if (!DOMAIN_REGEX.test(cleanDomain)) {
      errors.push('domain must be a valid academic domain (e.g. university.edu).');
    } else {
      domain = cleanDomain;
    }
  }

  let officialUrl = null;
  if (input.official_url) {
    const urlCheck = validateAndNormalizeHttpsUrl(input.official_url);
    if (!urlCheck.valid) errors.push(`official_url: ${urlCheck.error}`);
    else officialUrl = urlCheck.url;
  }

  return {
    valid: errors.length === 0,
    errors,
    data: errors.length
      ? null
      : {
          slug: slugCheck.slug,
          name,
          country_code: countryCode,
          domain,
          official_url: officialUrl,
        },
  };
}

export function validateOfferPayload(input = {}) {
  const errors = [];
  const slugCheck = validateSlug(input.slug);
  if (!slugCheck.valid) errors.push(slugCheck.error);

  const name = sanitizePlainText(input.name, 160);
  if (name.length < 2) errors.push('Offer name must be at least 2 characters.');

  const description = sanitizePlainText(input.description, 4000);
  if (description.length < 10) errors.push('Offer description must be at least 10 characters.');

  if (!isValidUuid(input.brand_id)) errors.push('brand_id must be a valid UUID.');
  if (!isValidUuid(input.category_id)) errors.push('category_id must be a valid UUID.');

  if (!OFFER_BENEFIT_TYPES.includes(input.benefit_type)) {
    errors.push(`benefit_type must be one of: ${OFFER_BENEFIT_TYPES.join(', ')}.`);
  }

  const benefitDetails = sanitizePlainText(input.benefit_details, 500);
  if (benefitDetails.length < 2) errors.push('benefit_details must be at least 2 characters.');

  const countryCheck = normalizeCountryCodes(input.country_availability || ['GLOBAL']);
  if (!countryCheck.valid) errors.push(countryCheck.error);

  const eligibilityConditions = sanitizePlainText(input.eligibility_conditions, 2000);
  if (eligibilityConditions.length < 5) {
    errors.push('eligibility_conditions must be at least 5 characters.');
  }

  const sourceUrlCheck = validateAndNormalizeHttpsUrl(input.official_source_url);
  if (!sourceUrlCheck.valid) {
    errors.push(`official_source_url: ${sourceUrlCheck.error}`);
  } else {
    const sourceTrust = validateOfficialSourceTrust({
      sourceUrl: sourceUrlCheck.url,
      sourceType: 'official_offer_page',
      evidenceNote: description,
      brandWebsiteUrl: input.brand_website_url || null,
    });
    if (!sourceTrust.trusted) {
      errors.push(`official_source_url: ${sourceTrust.reason}`);
    }
  }

  const claimUrlCheck = validateAndNormalizeHttpsUrl(input.official_claim_url);
  if (!claimUrlCheck.valid) errors.push(`official_claim_url: ${claimUrlCheck.error}`);

  let termsUrl = null;
  if (input.terms_url !== undefined && input.terms_url !== null && input.terms_url !== '') {
    const termsCheck = validateAndNormalizeHttpsUrl(input.terms_url);
    if (!termsCheck.valid) errors.push(`terms_url: ${termsCheck.error}`);
    else termsUrl = termsCheck.url;
  }

  // Dates are strictly optional and never fabricated.
  const startsAt = parseOptionalIsoTimestamp(input.starts_at, 'starts_at', errors);
  const expiresAt = parseOptionalIsoTimestamp(input.expires_at, 'expires_at', errors);
  if (startsAt && expiresAt && new Date(expiresAt) < new Date(startsAt)) {
    errors.push('expires_at must not be earlier than starts_at.');
  }

  const verificationStatus = input.verification_status || 'unconfirmed';
  if (!OFFER_VERIFICATION_STATUSES.includes(verificationStatus)) {
    errors.push(`verification_status must be one of: ${OFFER_VERIFICATION_STATUSES.join(', ')}.`);
  }

  const publicationStatus = input.publication_status || 'draft';
  if (!OFFER_PUBLICATION_STATUSES.includes(publicationStatus)) {
    errors.push(`publication_status must be one of: ${OFFER_PUBLICATION_STATUSES.join(', ')}.`);
  }

  const lastCheckedAt = parseOptionalIsoTimestamp(input.last_checked_at, 'last_checked_at', errors);
  const nextReviewAt = parseOptionalIsoTimestamp(input.next_review_at, 'next_review_at', errors);
  if (lastCheckedAt && nextReviewAt && new Date(nextReviewAt) < new Date(lastCheckedAt)) {
    errors.push('next_review_at must not be earlier than last_checked_at.');
  }

  const claimDeadline = parseOptionalIsoTimestamp(input.claim_deadline, 'claim_deadline', errors);

  const offerType = input.offer_type || 'student_discount';
  if (!OFFER_TYPES.includes(offerType)) {
    errors.push(`offer_type must be one of: ${OFFER_TYPES.join(', ')}.`);
  }

  const reviewStatus = input.review_status || 'DRAFT';
  if (!REVIEW_STATUSES.includes(reviewStatus)) {
    errors.push(`review_status must be one of: ${REVIEW_STATUSES.join(', ')}.`);
  }

  const availabilityStatus =
    input.availability_status ||
    (countryCheck.countries?.includes('IN')
      ? 'INDIA_AVAILABLE'
      : countryCheck.isGlobal
        ? 'GLOBAL'
        : 'REGIONAL');
  if (!AVAILABILITY_STATUSES.includes(availabilityStatus)) {
    errors.push(`availability_status must be one of: ${AVAILABILITY_STATUSES.join(', ')}.`);
  }

  const honestyCheck = validateHonestBenefitClaims({
    ...input,
    name,
    description,
    benefit_details: benefitDetails,
    offer_type: offerType,
  });
  if (!honestyCheck.valid) {
    errors.push(...honestyCheck.errors);
  }

  const benefitCurrency = input.benefit_currency
    ? String(input.benefit_currency).trim().toUpperCase()
    : null;
  if (benefitCurrency && !/^[A-Z]{3}$/.test(benefitCurrency)) {
    errors.push('benefit_currency must be a 3-letter ISO currency code.');
  }

  const billingCurrency = input.billing_currency
    ? String(input.billing_currency).trim().toUpperCase()
    : null;
  if (billingCurrency && !/^[A-Z]{3}$/.test(billingCurrency)) {
    errors.push('billing_currency must be a 3-letter ISO currency code.');
  }

  let officialVerificationUrl = null;
  if (input.official_verification_url) {
    const verifUrlCheck = validateAndNormalizeHttpsUrl(input.official_verification_url);
    if (!verifUrlCheck.valid) errors.push(`official_verification_url: ${verifUrlCheck.error}`);
    else officialVerificationUrl = verifUrlCheck.url;
  }

  const shortDescription = input.short_description
    ? sanitizePlainText(input.short_description, 320)
    : null;
  const fullDescription = input.full_description
    ? sanitizePlainText(input.full_description, 6000)
    : null;
  const renewalConditions = input.renewal_conditions
    ? sanitizePlainText(input.renewal_conditions, 1000)
    : null;
  const expiryReasonNone = input.expiry_reason_none
    ? sanitizePlainText(input.expiry_reason_none, 400)
    : null;

  return {
    valid: errors.length === 0,
    errors,
    data: errors.length
      ? null
      : {
          slug: slugCheck.slug,
          name,
          provider_name: input.provider_name ? sanitizePlainText(input.provider_name, 160) : null,
          short_description: shortDescription,
          description,
          full_description: fullDescription,
          brand_id: input.brand_id.trim(),
          category_id: input.category_id.trim(),
          benefit_type: input.benefit_type,
          offer_type: offerType,
          benefit_details: benefitDetails,
          benefit_value: input.benefit_value ? sanitizePlainText(input.benefit_value, 160) : null,
          benefit_currency: benefitCurrency,
          plan_name: input.plan_name ? sanitizePlainText(input.plan_name, 160) : null,
          benefit_duration: input.benefit_duration ? sanitizePlainText(input.benefit_duration, 160) : null,
          offer_is_completely_free: Boolean(input.offer_is_completely_free),
          free_trial_duration: input.free_trial_duration ? sanitizePlainText(input.free_trial_duration, 120) : null,
          country_availability: countryCheck.countries,
          is_global: countryCheck.isGlobal,
          availability_status: availabilityStatus,
          eligibility_conditions: eligibilityConditions,
          student_email_required:
            input.student_email_required !== undefined ? Boolean(input.student_email_required) : null,
          document_verification_available:
            input.document_verification_available !== undefined
              ? Boolean(input.document_verification_available)
              : null,
          verification_provider: input.verification_provider
            ? sanitizePlainText(input.verification_provider, 120)
            : null,
          institution_partnership_required: Boolean(input.institution_partnership_required),
          payment_method_required:
            input.payment_method_required !== undefined && input.payment_method_required !== null
              ? Boolean(input.payment_method_required)
              : null,
          payment_card_required:
            input.payment_card_required !== undefined && input.payment_card_required !== null
              ? Boolean(input.payment_card_required)
              : null,
          price_during_offer:
            input.price_during_offer !== undefined && input.price_during_offer !== null && input.price_during_offer !== ''
              ? Number(input.price_during_offer)
              : null,
          price_after_offer:
            input.price_after_offer !== undefined && input.price_after_offer !== null && input.price_after_offer !== ''
              ? Number(input.price_after_offer)
              : null,
          billing_currency: billingCurrency,
          auto_renewal:
            input.auto_renewal !== undefined && input.auto_renewal !== null
              ? Boolean(input.auto_renewal)
              : null,
          cancellation_required:
            input.cancellation_required !== undefined && input.cancellation_required !== null
              ? Boolean(input.cancellation_required)
              : null,
          renewal_conditions: renewalConditions,
          usage_limits: input.usage_limits ? sanitizePlainText(input.usage_limits, 1000) : null,
          credit_expiry: input.credit_expiry ? sanitizePlainText(input.credit_expiry, 240) : null,
          official_source_url: sourceUrlCheck.url,
          official_claim_url: claimUrlCheck.url,
          terms_url: termsUrl,
          official_verification_url: officialVerificationUrl,
          starts_at: startsAt,
          claim_deadline: claimDeadline,
          expires_at: expiresAt,
          expiry_reason_none: expiryReasonNone,
          verification_status: verificationStatus,
          review_status: reviewStatus,
          last_checked_at: lastCheckedAt,
          next_review_at: nextReviewAt,
          publication_status: publicationStatus,
          is_featured: Boolean(input.is_featured),
        },
  };
}

export function validateOfferSourcePayload(input = {}) {
  const errors = [];
  if (!isValidUuid(input.offer_id)) errors.push('offer_id must be a valid UUID.');

  const urlCheck = validateAndNormalizeHttpsUrl(input.source_url);
  if (!urlCheck.valid) errors.push(`source_url: ${urlCheck.error}`);

  if (!OFFER_SOURCE_TYPES.includes(input.source_type)) {
    errors.push(`source_type must be one of: ${OFFER_SOURCE_TYPES.join(', ')}.`);
  }

  const evidenceNote = input.evidence_note ? sanitizePlainText(input.evidence_note, 1000) : null;
  if (urlCheck.valid && OFFER_SOURCE_TYPES.includes(input.source_type)) {
    const trustCheck = validateOfficialSourceTrust({
      sourceUrl: urlCheck.url,
      sourceType: input.source_type,
      evidenceNote: evidenceNote || '',
      brandWebsiteUrl: input.brand_website_url || null,
    });
    if (!trustCheck.trusted) {
      errors.push(`source_url: ${trustCheck.reason}`);
    }
  }

  const reviewedAt = parseOptionalIsoTimestamp(input.reviewed_at, 'reviewed_at', errors);
  const storageObjectPath = input.storage_object_path
    ? sanitizePlainText(input.storage_object_path, 500)
    : null;

  return {
    valid: errors.length === 0,
    errors,
    data: errors.length
      ? null
      : {
          offer_id: input.offer_id.trim(),
          source_url: urlCheck.url,
          source_type: input.source_type,
          evidence_note: evidenceNote,
          reviewed_at: reviewedAt || new Date().toISOString(),
          storage_object_path: storageObjectPath,
          is_public: input.is_public !== undefined ? Boolean(input.is_public) : true,
        },
  };
}

/**
 * Checks controlled verification status transitions defined by Phase 3 workflow.
 */
export function canTransitionVerificationStatus(fromStatus, toStatus) {
  const from = fromStatus || 'unconfirmed';
  const allowed = VERIFICATION_TRANSITIONS[from];
  return Boolean(Array.isArray(allowed) && allowed.includes(toStatus));
}

/**
 * Checks whether an offer meets minimum verification requirements to publish.
 */
export function canPublishOffer(offer, sourceCount = 0, now = new Date()) {
  if (!offer) return { allowed: false, reason: 'Offer record is missing.' };
  if (!VERIFIED_PUBLIC_STATUSES.includes(offer.verification_status)) {
    return {
      allowed: false,
      reason:
        'Offer must be verified ("official_source_checked", "eligibility_checked", or "recently_rechecked") before publishing.',
    };
  }
  if (!offer.last_checked_at) {
    return { allowed: false, reason: 'Offer must have a recorded last_checked_at verification date.' };
  }
  if (offer.expires_at) {
    const exp = new Date(offer.expires_at);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() <= now.getTime()) {
      return { allowed: false, reason: 'Expired offers cannot be published as active.' };
    }
  } else if (offer.review_status !== undefined && (!offer.expiry_reason_none || String(offer.expiry_reason_none).trim().length < 5)) {
    return { allowed: false, reason: 'Provide an expiration date or documented reason why no end date is given.' };
  }
  if (offer.next_review_at) {
    const due = new Date(offer.next_review_at);
    if (!Number.isNaN(due.getTime()) && due.getTime() <= now.getTime()) {
      return { allowed: false, reason: 'Review due date has passed; complete a human recheck before publishing.' };
    }
  }
  if (offer.official_claim_url !== undefined) {
    const claimCheck = validateAndNormalizeHttpsUrl(offer.official_claim_url);
    if (!claimCheck.valid) {
      return { allowed: false, reason: 'A working HTTPS official provider claim URL is required before publishing.' };
    }
  }
  if (offer.payment_method_required === undefined && offer.review_status !== undefined) {
    return { allowed: false, reason: 'Document cost and payment_method_required condition before publishing.' };
  }
  if (offer.auto_renewal === true && (!offer.renewal_conditions || String(offer.renewal_conditions).trim().length < 3)) {
    return { allowed: false, reason: 'Auto-renewing offers require documented renewal_conditions before publishing.' };
  }
  if (sourceCount < 1) {
    return { allowed: false, reason: 'At least one official source evidence entry is required before publishing.' };
  }
  return { allowed: true, reason: null };
}

export function validateVerificationLogPayload(input = {}) {
  const errors = [];
  if (!isValidUuid(input.offer_id)) errors.push('offer_id must be a valid UUID.');

  const checkMethod = input.check_method || 'manual_admin';
  if (!OFFER_CHECK_METHODS.includes(checkMethod)) {
    errors.push(`check_method must be one of: ${OFFER_CHECK_METHODS.join(', ')}.`);
  }

  const previousStatus = input.previous_status || 'unconfirmed';
  if (!OFFER_VERIFICATION_STATUSES.includes(previousStatus)) {
    errors.push('previous_status is invalid.');
  }

  if (!OFFER_VERIFICATION_STATUSES.includes(input.new_status)) {
    errors.push(`new_status must be one of: ${OFFER_VERIFICATION_STATUSES.join(', ')}.`);
  } else if (!canTransitionVerificationStatus(previousStatus, input.new_status)) {
    errors.push(
      `Invalid status transition from "${previousStatus}" to "${input.new_status}".`,
    );
  }

  const sourceUrlCheck = validateAndNormalizeHttpsUrl(input.official_source_url);
  if (!sourceUrlCheck.valid) {
    errors.push(`official_source_url: ${sourceUrlCheck.error}`);
  }

  if (!OFFER_SOURCE_TYPES.includes(input.source_type)) {
    errors.push(`source_type must be one of: ${OFFER_SOURCE_TYPES.join(', ')}.`);
  }

  const whatWasChecked = sanitizePlainText(input.what_was_checked, 1000);
  if (whatWasChecked.length < 3) {
    errors.push('what_was_checked is required (min 3 characters).');
  }

  const eligibilitySnapshot = sanitizePlainText(input.eligibility_conditions, 2000);
  if (eligibilitySnapshot.length < 5) {
    errors.push('eligibility_conditions is required (min 5 characters).');
  }

  const countryCheck = normalizeCountryCodes(input.country_availability || ['GLOBAL']);
  if (!countryCheck.valid) errors.push(countryCheck.error);

  const notes = sanitizePlainText(input.notes, 1000);
  if (notes.length < 3) {
    errors.push('Evidence notes are required (min 3 characters).');
  }

  if (sourceUrlCheck.valid && OFFER_SOURCE_TYPES.includes(input.source_type)) {
    const sourceTrust = validateOfficialSourceTrust({
      sourceUrl: sourceUrlCheck.url,
      sourceType: input.source_type,
      evidenceNote: notes,
      brandWebsiteUrl: input.brand_website_url || null,
    });
    if (!sourceTrust.trusted) {
      errors.push(`official_source_url: ${sourceTrust.reason}`);
    }
  }

  let normalizedChecklist = {};
  if (input.check_findings !== undefined || VERIFIED_PUBLIC_STATUSES.includes(input.new_status)) {
    const checklistResult = validateStructuredVerificationChecklist(
      input.check_findings,
      input.new_status,
    );
    if (!checklistResult.valid) {
      errors.push(...checklistResult.errors);
    } else {
      normalizedChecklist = checklistResult.normalized;
    }
  }

  let httpStatus = null;
  if (input.http_status !== undefined && input.http_status !== null && input.http_status !== '') {
    const code = Number(input.http_status);
    if (!Number.isInteger(code) || code < 100 || code > 599) {
      errors.push('http_status must be a valid HTTP status integer (100-599).');
    } else {
      httpStatus = code;
    }
  }

  const nextReviewAt = parseOptionalIsoTimestamp(input.next_review_at, 'next_review_at', errors);

  return {
    valid: errors.length === 0,
    errors,
    data: errors.length
      ? null
      : {
          offer_id: input.offer_id.trim(),
          check_method: checkMethod,
          previous_status: previousStatus,
          new_status: input.new_status,
          official_source_url: sourceUrlCheck.url,
          source_type: input.source_type,
          what_was_checked: whatWasChecked,
          eligibility_snapshot: eligibilitySnapshot,
          country_availability_snapshot: countryCheck.countries,
          check_findings: normalizedChecklist,
          http_status: httpStatus,
          notes,
          is_public_summary: input.is_public_summary !== undefined ? Boolean(input.is_public_summary) : true,
          next_review_at: nextReviewAt,
        },
  };
}

export function validateOfferReportPayload(input = {}) {
  const errors = [];
  if (!isValidUuid(input.offer_id)) errors.push('offer_id must be a valid UUID.');

  if (!OFFER_REPORT_REASONS.includes(input.report_reason)) {
    errors.push(`report_reason must be one of: ${OFFER_REPORT_REASONS.join(', ')}.`);
  }

  const details = input.details ? sanitizePlainText(input.details, 1000) : null;

  return {
    valid: errors.length === 0,
    errors,
    data: errors.length
      ? null
      : {
          offer_id: input.offer_id.trim(),
          report_reason: input.report_reason,
          details,
        },
  };
}

export function validateReportResolutionPayload(input = {}) {
  const errors = [];
  if (!OFFER_REPORT_TRIAGE_STATUSES.includes(input.triage_status)) {
    errors.push(`triage_status must be one of: ${OFFER_REPORT_TRIAGE_STATUSES.join(', ')}.`);
  }
  const resolutionNote = input.resolution_note
    ? sanitizePlainText(input.resolution_note, 1000)
    : null;

  return {
    valid: errors.length === 0,
    errors,
    data: errors.length
      ? null
      : {
          triage_status: input.triage_status,
          resolution_note: resolutionNote,
        },
  };
}
