// Server-side privileged administrative endpoint for DevSaathi Labs Student Offers.
// Enforces Supabase Auth JWT verification, active `admin_roles` RBAC,
// per-minute rate limiting, strict input/URL validation, controlled status
// transitions, publish prerequisites, and immutable `admin_audit_logs` writes.

import {
  buildCorsHeaders,
  jsonResponse,
  requireServerAdmin,
  sanitizeText,
  validateStrictHttpsUrl,
} from '../_shared/admin-auth.ts';
import {
  validateChecklistFindings,
  validateSourceDomainTrust,
} from '../_shared/offer-trust.ts';

const EDITOR_ROLES: Array<'super_admin' | 'admin'> = ['super_admin', 'admin'];
const ALL_ADMIN_ROLES: Array<'super_admin' | 'admin' | 'reviewer'> = [
  'super_admin',
  'admin',
  'reviewer',
];

const BENEFIT_TYPES = new Set([
  'free_plan',
  'discount',
  'credits',
  'extended_trial',
  'license',
  'bundle',
  'other',
]);
const SOURCE_TYPES = new Set([
  'official_offer_page',
  'official_pricing',
  'official_terms',
  'official_announcement',
  'authorized_partner',
  'vendor_confirmation',
  'screenshot_evidence',
]);
const VERIFIED_STATES = new Set([
  'official_source_checked',
  'eligibility_checked',
  'recently_rechecked',
]);
const PUBLICATION_STATUSES = new Set(['draft', 'published', 'unpublished', 'archived']);
const TRIAGE_STATUSES = new Set(['open', 'in_review', 'resolved', 'dismissed']);

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  unconfirmed: ['official_source_checked', 'needs_review', 'expired', 'archived'],
  official_source_checked: [
    'official_source_checked',
    'eligibility_checked',
    'needs_review',
    'expired',
    'archived',
  ],
  eligibility_checked: [
    'eligibility_checked',
    'recently_rechecked',
    'needs_review',
    'expired',
    'archived',
  ],
  recently_rechecked: [
    'recently_rechecked',
    'eligibility_checked',
    'needs_review',
    'expired',
    'archived',
  ],
  needs_review: [
    'official_source_checked',
    'eligibility_checked',
    'recently_rechecked',
    'expired',
    'archived',
  ],
  expired: ['official_source_checked', 'needs_review', 'archived'],
  archived: ['unconfirmed', 'needs_review'],
};

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_ADMIN_WRITES_PER_MINUTE = 30;

function normalizeCountries(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') return null;
    const code = item.trim().toUpperCase();
    if (!/^(GLOBAL|[A-Z]{2})$/.test(code)) return null;
    if (!out.includes(code)) out.push(code);
  }
  return out;
}

async function enforceAdminRateLimit(serviceClient: ReturnType<typeof Object>, userId: string) {
  const oneMinuteAgo = new Date(Date.now() - 60 * 1000).toISOString();
  const { count, error } = await (serviceClient as { from: Function })
    .from('admin_audit_logs')
    .select('id', { count: 'exact', head: true })
    .eq('actor_user_id', userId)
    .gte('created_at', oneMinuteAgo);

  if (!error && typeof count === 'number' && count >= MAX_ADMIN_WRITES_PER_MINUTE) {
    throw Object.assign(
      new Error('Admin rate limit exceeded. Please wait briefly before making further changes.'),
      { status: 429 },
    );
  }
}

async function writeAuditLog(
  serviceClient: ReturnType<typeof Object>,
  entry: {
    actorUserId: string;
    actorRole: string;
    actionType: string;
    targetTable: string;
    targetId: string | null;
    summary: string;
    metadata?: Record<string, unknown>;
  },
) {
  await (serviceClient as { from: Function }).from('admin_audit_logs').insert({
    actor_user_id: entry.actorUserId,
    actor_role: entry.actorRole,
    action_type: entry.actionType,
    target_table: entry.targetTable,
    target_id: entry.targetId,
    summary: entry.summary.slice(0, 500),
    metadata: entry.metadata || {},
  });
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405, corsHeaders);
  }

  const MAX_BODY_BYTES = 65_536;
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

  const action = typeof body.action === 'string' ? body.action.trim() : '';

  try {
    if (action === 'create_brand' || action === 'update_brand') {
      const { userId, role, serviceClient } = await requireServerAdmin(req, EDITOR_ROLES);
      await enforceAdminRateLimit(serviceClient, userId);

      const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
      const name = sanitizeText(body.name, 120);
      const websiteUrl = validateStrictHttpsUrl(body.website_url);
      const logoUrl = body.logo_url ? validateStrictHttpsUrl(body.logo_url) : null;
      const description = sanitizeText(body.description, 1000);

      if (!SLUG_REGEX.test(slug) || !name || !websiteUrl) {
        return jsonResponse({ error: 'Valid brand slug, name, and HTTPS website_url are required.' }, 400, corsHeaders);
      }

      if (action === 'create_brand') {
        const { data, error } = await serviceClient
          .from('brands')
          .insert({ slug, name, website_url: websiteUrl, logo_url: logoUrl, description })
          .select('*')
          .single();
        if (error) return jsonResponse({ error: error.message }, 400, corsHeaders);

        await writeAuditLog(serviceClient, {
          actorUserId: userId,
          actorRole: role,
          actionType: 'create_brand',
          targetTable: 'brands',
          targetId: data.id,
          summary: `Created brand ${data.name} (${data.slug})`,
        });
        return jsonResponse({ ok: true, brand: data }, 201, corsHeaders);
      }

      const brandId = typeof body.id === 'string' ? body.id.trim() : '';
      if (!UUID_REGEX.test(brandId)) {
        return jsonResponse({ error: 'Valid brand id is required.' }, 400, corsHeaders);
      }
      const { data, error } = await serviceClient
        .from('brands')
        .update({ slug, name, website_url: websiteUrl, logo_url: logoUrl, description })
        .eq('id', brandId)
        .select('*')
        .single();
      if (error) return jsonResponse({ error: error.message }, 400, corsHeaders);

      await writeAuditLog(serviceClient, {
        actorUserId: userId,
        actorRole: role,
        actionType: 'update_brand',
        targetTable: 'brands',
        targetId: data.id,
        summary: `Updated brand ${data.name} (${data.slug})`,
      });
      return jsonResponse({ ok: true, brand: data }, 200, corsHeaders);
    }

    if (action === 'create_category' || action === 'update_category') {
      const { userId, role, serviceClient } = await requireServerAdmin(req, EDITOR_ROLES);
      await enforceAdminRateLimit(serviceClient, userId);

      const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
      const name = sanitizeText(body.name, 80);
      const description = sanitizeText(body.description, 500);
      const sortOrder = Number.isInteger(body.sort_order) ? Number(body.sort_order) : 0;

      if (!SLUG_REGEX.test(slug) || !name) {
        return jsonResponse({ error: 'Valid category slug and name are required.' }, 400, corsHeaders);
      }

      if (action === 'create_category') {
        const { data, error } = await serviceClient
          .from('categories')
          .insert({ slug, name, description, sort_order: sortOrder })
          .select('*')
          .single();
        if (error) return jsonResponse({ error: error.message }, 400, corsHeaders);

        await writeAuditLog(serviceClient, {
          actorUserId: userId,
          actorRole: role,
          actionType: 'create_category',
          targetTable: 'categories',
          targetId: data.id,
          summary: `Created category ${data.name} (${data.slug})`,
        });
        return jsonResponse({ ok: true, category: data }, 201, corsHeaders);
      }

      const categoryId = typeof body.id === 'string' ? body.id.trim() : '';
      if (!UUID_REGEX.test(categoryId)) {
        return jsonResponse({ error: 'Valid category id is required.' }, 400, corsHeaders);
      }
      const { data, error } = await serviceClient
        .from('categories')
        .update({ slug, name, description, sort_order: sortOrder })
        .eq('id', categoryId)
        .select('*')
        .single();
      if (error) return jsonResponse({ error: error.message }, 400, corsHeaders);

      await writeAuditLog(serviceClient, {
        actorUserId: userId,
        actorRole: role,
        actionType: 'update_category',
        targetTable: 'categories',
        targetId: data.id,
        summary: `Updated category ${data.name} (${data.slug})`,
      });
      return jsonResponse({ ok: true, category: data }, 200, corsHeaders);
    }

    if (action === 'create_offer' || action === 'update_offer') {
      const { userId, role, serviceClient } = await requireServerAdmin(req, EDITOR_ROLES);
      await enforceAdminRateLimit(serviceClient, userId);

      const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
      const name = sanitizeText(body.name, 160);
      const description = sanitizeText(body.description, 4000);
      const brandId = typeof body.brand_id === 'string' ? body.brand_id.trim() : '';
      const categoryId = typeof body.category_id === 'string' ? body.category_id.trim() : '';
      const benefitType = typeof body.benefit_type === 'string' ? body.benefit_type.trim() : '';
      const benefitDetails = sanitizeText(body.benefit_details, 500);
      const countries = normalizeCountries(body.country_availability || ['GLOBAL']);
      const eligibility = sanitizeText(body.eligibility_conditions, 2000);
      const sourceUrl = validateStrictHttpsUrl(body.official_source_url);
      const claimUrl = validateStrictHttpsUrl(body.official_claim_url);
      const termsUrl = body.terms_url ? validateStrictHttpsUrl(body.terms_url) : null;
      const startsAt = typeof body.starts_at === 'string' && body.starts_at ? body.starts_at : null;
      const expiresAt = typeof body.expires_at === 'string' && body.expires_at ? body.expires_at : null;
      const nextReviewAt =
        typeof body.next_review_at === 'string' && body.next_review_at ? body.next_review_at : null;

      if (
        !SLUG_REGEX.test(slug) ||
        !name ||
        !description ||
        description.length < 10 ||
        !UUID_REGEX.test(brandId) ||
        !UUID_REGEX.test(categoryId) ||
        !BENEFIT_TYPES.has(benefitType) ||
        !benefitDetails ||
        !countries ||
        !eligibility ||
        !sourceUrl ||
        !claimUrl
      ) {
        return jsonResponse({ error: 'Offer payload failed validation.' }, 400, corsHeaders);
      }

      const sourceTrustError = validateSourceDomainTrust(sourceUrl, 'official_offer_page', description);
      if (sourceTrustError) {
        return jsonResponse({ error: sourceTrustError }, 400, corsHeaders);
      }

      if (startsAt && expiresAt && new Date(expiresAt) < new Date(startsAt)) {
        return jsonResponse({ error: 'expires_at cannot be earlier than starts_at.' }, 400, corsHeaders);
      }

      if (action === 'create_offer') {
        // An offer NEVER becomes verified or published upon creation alone.
        const offerType = typeof body.offer_type === 'string' ? body.offer_type.trim() : 'student_discount';
        const availabilityStatus =
          typeof body.availability_status === 'string' && body.availability_status
            ? body.availability_status.trim()
            : countries.includes('IN')
              ? 'INDIA_AVAILABLE'
              : countries.includes('GLOBAL')
                ? 'GLOBAL'
                : 'REGIONAL';

        const { data, error } = await serviceClient
          .from('offers')
          .insert({
            slug,
            name,
            provider_name: sanitizeText(body.provider_name, 160),
            short_description: sanitizeText(body.short_description, 320),
            description,
            full_description: sanitizeText(body.full_description, 6000),
            brand_id: brandId,
            category_id: categoryId,
            benefit_type: benefitType,
            offer_type: offerType,
            benefit_details: benefitDetails,
            benefit_value: sanitizeText(body.benefit_value, 160),
            benefit_currency: typeof body.benefit_currency === 'string' ? body.benefit_currency.trim().toUpperCase() : null,
            plan_name: sanitizeText(body.plan_name, 160),
            benefit_duration: sanitizeText(body.benefit_duration, 160),
            offer_is_completely_free: Boolean(body.offer_is_completely_free),
            free_trial_duration: sanitizeText(body.free_trial_duration, 120),
            country_availability: countries,
            is_global: countries.includes('GLOBAL'),
            availability_status: availabilityStatus,
            eligibility_conditions: eligibility,
            student_email_required:
              body.student_email_required !== undefined ? Boolean(body.student_email_required) : null,
            document_verification_available:
              body.document_verification_available !== undefined ? Boolean(body.document_verification_available) : null,
            verification_provider: sanitizeText(body.verification_provider, 120),
            institution_partnership_required: Boolean(body.institution_partnership_required),
            payment_method_required:
              body.payment_method_required !== undefined && body.payment_method_required !== null
                ? Boolean(body.payment_method_required)
                : null,
            payment_card_required:
              body.payment_card_required !== undefined && body.payment_card_required !== null
                ? Boolean(body.payment_card_required)
                : null,
            price_during_offer: typeof body.price_during_offer === 'number' ? body.price_during_offer : null,
            price_after_offer: typeof body.price_after_offer === 'number' ? body.price_after_offer : null,
            billing_currency: typeof body.billing_currency === 'string' ? body.billing_currency.trim().toUpperCase() : null,
            auto_renewal:
              body.auto_renewal !== undefined && body.auto_renewal !== null ? Boolean(body.auto_renewal) : null,
            cancellation_required:
              body.cancellation_required !== undefined && body.cancellation_required !== null
                ? Boolean(body.cancellation_required)
                : null,
            renewal_conditions: sanitizeText(body.renewal_conditions, 1000),
            usage_limits: sanitizeText(body.usage_limits, 1000),
            credit_expiry: sanitizeText(body.credit_expiry, 240),
            official_source_url: sourceUrl,
            official_claim_url: claimUrl,
            terms_url: termsUrl,
            official_verification_url: body.official_verification_url ? validateStrictHttpsUrl(body.official_verification_url) : null,
            starts_at: startsAt,
            expires_at: expiresAt,
            expiry_reason_none: sanitizeText(body.expiry_reason_none, 400),
            next_review_at: nextReviewAt,
            verification_status: 'unconfirmed',
            review_status: 'DRAFT',
            is_published: false,
            publication_status: 'draft',
            created_by: userId,
            updated_by: userId,
          })
          .select('*')
          .single();

        if (error) return jsonResponse({ error: error.message }, 400, corsHeaders);

        await writeAuditLog(serviceClient, {
          actorUserId: userId,
          actorRole: role,
          actionType: 'create_offer',
          targetTable: 'offers',
          targetId: data.id,
          summary: `Created draft offer ${data.name} (${data.slug})`,
        });

        return jsonResponse({ ok: true, offer: data }, 201, corsHeaders);
      }

      const offerId = typeof body.id === 'string' ? body.id.trim() : '';
      if (!UUID_REGEX.test(offerId)) {
        return jsonResponse({ error: 'Valid offer id is required.' }, 400, corsHeaders);
      }

      // Edit preserves verification_status & publication_status (enforced separately)
      const { data, error } = await serviceClient
        .from('offers')
        .update({
          slug,
          name,
          provider_name: sanitizeText(body.provider_name, 160),
          short_description: sanitizeText(body.short_description, 320),
          description,
          full_description: sanitizeText(body.full_description, 6000),
          brand_id: brandId,
          category_id: categoryId,
          benefit_type: benefitType,
          offer_type: typeof body.offer_type === 'string' ? body.offer_type.trim() : 'student_discount',
          benefit_details: benefitDetails,
          benefit_value: sanitizeText(body.benefit_value, 160),
          benefit_currency: typeof body.benefit_currency === 'string' ? body.benefit_currency.trim().toUpperCase() : null,
          plan_name: sanitizeText(body.plan_name, 160),
          benefit_duration: sanitizeText(body.benefit_duration, 160),
          offer_is_completely_free: Boolean(body.offer_is_completely_free),
          free_trial_duration: sanitizeText(body.free_trial_duration, 120),
          country_availability: countries,
          is_global: countries.includes('GLOBAL'),
          availability_status: typeof body.availability_status === 'string' && body.availability_status ? body.availability_status.trim() : undefined,
          eligibility_conditions: eligibility,
          payment_method_required:
            body.payment_method_required !== undefined && body.payment_method_required !== null
              ? Boolean(body.payment_method_required)
              : undefined,
          payment_card_required:
            body.payment_card_required !== undefined && body.payment_card_required !== null
              ? Boolean(body.payment_card_required)
              : undefined,
          price_after_offer: typeof body.price_after_offer === 'number' ? body.price_after_offer : undefined,
          billing_currency: typeof body.billing_currency === 'string' ? body.billing_currency.trim().toUpperCase() : undefined,
          auto_renewal:
            body.auto_renewal !== undefined && body.auto_renewal !== null ? Boolean(body.auto_renewal) : undefined,
          cancellation_required:
            body.cancellation_required !== undefined && body.cancellation_required !== null
              ? Boolean(body.cancellation_required)
              : undefined,
          renewal_conditions: sanitizeText(body.renewal_conditions, 1000),
          usage_limits: sanitizeText(body.usage_limits, 1000),
          credit_expiry: sanitizeText(body.credit_expiry, 240),
          official_source_url: sourceUrl,
          official_claim_url: claimUrl,
          terms_url: termsUrl,
          starts_at: startsAt,
          expires_at: expiresAt,
          expiry_reason_none: sanitizeText(body.expiry_reason_none, 400),
          next_review_at: nextReviewAt,
          is_featured: body.is_featured !== undefined ? Boolean(body.is_featured) : undefined,
          updated_by: userId,
        })
        .eq('id', offerId)
        .select('*')
        .single();

      if (error) return jsonResponse({ error: error.message }, 400, corsHeaders);

      await writeAuditLog(serviceClient, {
        actorUserId: userId,
        actorRole: role,
        actionType: 'update_offer',
        targetTable: 'offers',
        targetId: data.id,
        summary: `Updated offer ${data.name} (${data.slug})`,
      });
      return jsonResponse({ ok: true, offer: data }, 200, corsHeaders);
    }

    if (action === 'add_source') {
      const { userId, role, serviceClient } = await requireServerAdmin(req, EDITOR_ROLES);
      await enforceAdminRateLimit(serviceClient, userId);

      const offerId = typeof body.offer_id === 'string' ? body.offer_id.trim() : '';
      const normalizedUrl = validateStrictHttpsUrl(body.source_url);
      const sourceType = typeof body.source_type === 'string' ? body.source_type.trim() : '';

      if (!UUID_REGEX.test(offerId) || !normalizedUrl || !SOURCE_TYPES.has(sourceType)) {
        return jsonResponse(
          { error: 'Valid offer_id, HTTPS source_url, and source_type are required.' },
          400,
          corsHeaders,
        );
      }

      const evidenceNote = sanitizeText(body.evidence_note, 1000);
      const trustError = validateSourceDomainTrust(normalizedUrl, sourceType, evidenceNote);
      if (trustError) {
        return jsonResponse({ error: trustError }, 400, corsHeaders);
      }

      const reviewedAt =
        typeof body.reviewed_at === 'string' && body.reviewed_at
          ? body.reviewed_at
          : new Date().toISOString();

      const { data: sourceRow, error } = await serviceClient
        .from('offer_sources')
        .insert({
          offer_id: offerId,
          source_url: normalizedUrl,
          source_type: sourceType,
          evidence_note: evidenceNote,
          reviewed_at: reviewedAt,
          is_public: body.is_public !== undefined ? Boolean(body.is_public) : true,
          captured_by: userId,
        })
        .select('*')
        .single();

      if (error) return jsonResponse({ error: error.message }, 400, corsHeaders);

      await writeAuditLog(serviceClient, {
        actorUserId: userId,
        actorRole: role,
        actionType: 'add_source',
        targetTable: 'offer_sources',
        targetId: sourceRow.id,
        summary: `Added ${sourceType} source to offer ${offerId}`,
      });

      return jsonResponse({ ok: true, source: sourceRow }, 201, corsHeaders);
    }

    if (action === 'verify_offer') {
      const { userId, role, serviceClient } = await requireServerAdmin(req, ALL_ADMIN_ROLES);
      await enforceAdminRateLimit(serviceClient, userId);

      const offerId = typeof body.offer_id === 'string' ? body.offer_id.trim() : '';
      const newStatus = typeof body.new_status === 'string' ? body.new_status.trim() : '';
      const officialSourceUrl = validateStrictHttpsUrl(body.official_source_url);
      const sourceType = typeof body.source_type === 'string' ? body.source_type.trim() : '';
      const whatWasChecked = sanitizeText(body.what_was_checked, 1000);
      const eligibilitySnapshot = sanitizeText(body.eligibility_conditions, 2000);
      const countriesSnapshot = normalizeCountries(body.country_availability);
      const evidenceNotes = sanitizeText(body.notes, 1000);

      if (
        !UUID_REGEX.test(offerId) ||
        !officialSourceUrl ||
        !SOURCE_TYPES.has(sourceType) ||
        !whatWasChecked ||
        whatWasChecked.length < 3 ||
        !eligibilitySnapshot ||
        eligibilitySnapshot.length < 5 ||
        !countriesSnapshot ||
        !evidenceNotes ||
        evidenceNotes.length < 3
      ) {
        return jsonResponse(
          {
            error:
              'Verification requires official_source_url, source_type, what_was_checked, eligibility_conditions, country_availability, and evidence notes.',
          },
          400,
          corsHeaders,
        );
      }

      const sourceTrustError = validateSourceDomainTrust(officialSourceUrl, sourceType, evidenceNotes);
      if (sourceTrustError) {
        return jsonResponse({ error: sourceTrustError }, 400, corsHeaders);
      }

      let normalizedChecklist: Record<string, boolean> = {};
      if (body.check_findings !== undefined || VERIFIED_STATES.has(newStatus)) {
        const checklistRes = validateChecklistFindings(body.check_findings, newStatus);
        if (!checklistRes.valid || !checklistRes.normalized) {
          return jsonResponse({ error: checklistRes.error || 'Checklist validation failed.' }, 400, corsHeaders);
        }
        normalizedChecklist = checklistRes.normalized;
      }

      const { data: currentOffer, error: loadErr } = await serviceClient
        .from('offers')
        .select('id, slug, verification_status')
        .eq('id', offerId)
        .maybeSingle();

      if (loadErr || !currentOffer) {
        return jsonResponse({ error: 'Offer not found.' }, 404, corsHeaders);
      }

      const allowedNext = ALLOWED_TRANSITIONS[currentOffer.verification_status] || [];
      if (!allowedNext.includes(newStatus)) {
        return jsonResponse(
          {
            error: `Invalid status transition from "${currentOffer.verification_status}" to "${newStatus}".`,
          },
          400,
          corsHeaders,
        );
      }

      const checkedAt = new Date().toISOString();
      const httpStatus =
        typeof body.http_status === 'number' && Number.isInteger(body.http_status)
          ? body.http_status
          : null;

      const { data: authUser } = await serviceClient.auth.admin.getUserById(userId);
      const reviewerLabel = authUser?.user?.email || userId;

      // Ensure source evidence row exists for the verified source URL
      const { data: existingSource } = await serviceClient
        .from('offer_sources')
        .select('id')
        .eq('offer_id', offerId)
        .eq('source_url', officialSourceUrl)
        .maybeSingle();

      if (!existingSource) {
        await serviceClient.from('offer_sources').insert({
          offer_id: offerId,
          source_url: officialSourceUrl,
          source_type: sourceType,
          evidence_note: evidenceNotes,
          is_public: true,
          captured_by: userId,
          captured_at: checkedAt,
        });
      }

      const { data: logEntry, error: logErr } = await serviceClient
        .from('offer_verification_logs')
        .insert({
          offer_id: offerId,
          checked_by: userId,
          reviewer_label: reviewerLabel,
          check_method: 'manual_admin',
          previous_status: currentOffer.verification_status,
          new_status: newStatus,
          official_source_url: officialSourceUrl,
          source_type: sourceType,
          what_was_checked: whatWasChecked,
          eligibility_snapshot: eligibilitySnapshot,
          country_availability_snapshot: countriesSnapshot,
          check_findings: normalizedChecklist,
          http_status: httpStatus,
          notes: evidenceNotes,
          is_public_summary: body.is_public_summary !== undefined ? Boolean(body.is_public_summary) : true,
          checked_at: checkedAt,
        })
        .select('*')
        .single();

      if (logErr) {
        return jsonResponse({ error: `Failed to write verification log: ${logErr.message}` }, 500, corsHeaders);
      }

      const flagReason =
        newStatus === 'needs_review' || newStatus === 'expired'
          ? evidenceNotes.slice(0, 500)
          : null;

      const { data: updatedOffer, error: updErr } = await serviceClient
        .from('offers')
        .update({
          verification_status: newStatus,
          official_source_url: officialSourceUrl,
          eligibility_conditions: eligibilitySnapshot,
          country_availability: countriesSnapshot,
          is_global: countriesSnapshot.includes('GLOBAL'),
          last_checked_at: checkedAt,
          flag_reason: flagReason,
          updated_by: userId,
          ...(typeof body.next_review_at === 'string' && body.next_review_at
            ? { next_review_at: body.next_review_at }
            : {}),
        })
        .eq('id', offerId)
        .select('*')
        .single();

      if (updErr) {
        return jsonResponse({ error: `Failed to update offer verification state: ${updErr.message}` }, 500, corsHeaders);
      }

      await writeAuditLog(serviceClient, {
        actorUserId: userId,
        actorRole: role,
        actionType: 'verify_offer',
        targetTable: 'offers',
        targetId: offerId,
        summary: `Verified ${currentOffer.slug}: ${currentOffer.verification_status} -> ${newStatus}`,
        metadata: { logId: logEntry.id, sourceUrl: officialSourceUrl },
      });

      return jsonResponse({ ok: true, offer: updatedOffer, logEntry }, 200, corsHeaders);
    }

    if (action === 'set_publication_status') {
      const { userId, role, serviceClient } = await requireServerAdmin(req, EDITOR_ROLES);
      await enforceAdminRateLimit(serviceClient, userId);

      const offerId = typeof body.offer_id === 'string' ? body.offer_id.trim() : '';
      const pubStatus =
        typeof body.publication_status === 'string' ? body.publication_status.trim() : '';

      if (!UUID_REGEX.test(offerId) || !PUBLICATION_STATUSES.has(pubStatus)) {
        return jsonResponse({ error: 'Valid offer_id and publication_status are required.' }, 400, corsHeaders);
      }

      const { data: offerRow, error: fetchErr } = await serviceClient
        .from('offers')
        .select(
          'id, slug, verification_status, review_status, last_checked_at, expires_at, expiry_reason_none, next_review_at, official_claim_url, official_source_url, eligibility_conditions, payment_method_required, auto_renewal, renewal_conditions',
        )
        .eq('id', offerId)
        .maybeSingle();

      if (fetchErr || !offerRow) {
        return jsonResponse({ error: 'Offer not found.' }, 404, corsHeaders);
      }

      if (pubStatus === 'published') {
        if (!VERIFIED_STATES.has(offerRow.verification_status) || !offerRow.last_checked_at) {
          return jsonResponse(
            { error: 'Offer must complete source verification before publishing.' },
            400,
            corsHeaders,
          );
        }

        if (!offerRow.official_claim_url || !offerRow.official_source_url) {
          return jsonResponse(
            { error: 'Official claim URL and official source URL are required before publishing.' },
            400,
            corsHeaders,
          );
        }

        if (offerRow.payment_method_required === null) {
          return jsonResponse(
            { error: 'Document cost and payment_method_required condition before publishing.' },
            400,
            corsHeaders,
          );
        }

        if (offerRow.auto_renewal === true && !offerRow.renewal_conditions) {
          return jsonResponse(
            { error: 'Auto-renewing offers require documented renewal_conditions before publishing.' },
            400,
            corsHeaders,
          );
        }

        if (offerRow.expires_at && new Date(offerRow.expires_at).getTime() <= Date.now()) {
          return jsonResponse(
            { error: 'Expired offers cannot be published as active.' },
            400,
            corsHeaders,
          );
        }

        if (!offerRow.expires_at && (!offerRow.expiry_reason_none || offerRow.expiry_reason_none.length < 5)) {
          return jsonResponse(
            { error: 'An expiration date or documented expiry_reason_none is required before publishing.' },
            400,
            corsHeaders,
          );
        }

        if (offerRow.next_review_at && new Date(offerRow.next_review_at).getTime() <= Date.now()) {
          return jsonResponse(
            { error: 'Review due date has passed; complete a human recheck before publishing.' },
            400,
            corsHeaders,
          );
        }

        const { count: srcCount } = await serviceClient
          .from('offer_sources')
          .select('id', { count: 'exact', head: true })
          .eq('offer_id', offerId);

        if (!srcCount || srcCount < 1) {
          return jsonResponse(
            { error: 'At least one source evidence record is required before publishing.' },
            400,
            corsHeaders,
          );
        }
      }

      const nextReviewStatus =
        pubStatus === 'published'
          ? 'ACTIVE'
          : pubStatus === 'archived'
            ? 'PAUSED'
            : pubStatus === 'unpublished'
              ? 'PAUSED'
              : 'DRAFT';

      const { data: updated, error } = await serviceClient
        .from('offers')
        .update({
          publication_status: pubStatus,
          review_status: nextReviewStatus,
          is_published: pubStatus === 'published',
          updated_by: userId,
        })
        .eq('id', offerId)
        .select('*')
        .single();

      if (error) {
        return jsonResponse({ error: `Failed to update publication status: ${error.message}` }, 400, corsHeaders);
      }

      await writeAuditLog(serviceClient, {
        actorUserId: userId,
        actorRole: role,
        actionType: `publication_${pubStatus}`,
        targetTable: 'offers',
        targetId: offerId,
        summary: `Set ${offerRow.slug} publication_status -> ${pubStatus}`,
      });

      return jsonResponse({ ok: true, offer: updated }, 200, corsHeaders);
    }

    if (action === 'resolve_report') {
      const { userId, role, serviceClient } = await requireServerAdmin(req, ALL_ADMIN_ROLES);
      await enforceAdminRateLimit(serviceClient, userId);

      const reportId = typeof body.report_id === 'string' ? body.report_id.trim() : '';
      const triageStatus =
        typeof body.triage_status === 'string' ? body.triage_status.trim() : '';

      if (!UUID_REGEX.test(reportId) || !TRIAGE_STATUSES.has(triageStatus)) {
        return jsonResponse({ error: 'Valid report_id and triage_status are required.' }, 400, corsHeaders);
      }

      const resolutionNote = sanitizeText(body.resolution_note, 1000);
      const { data: resolved, error } = await serviceClient
        .from('offer_reports')
        .update({
          triage_status: triageStatus,
          resolution_note: resolutionNote,
          resolved_by: userId,
          resolved_at: new Date().toISOString(),
        })
        .eq('id', reportId)
        .select('*')
        .single();

      if (error) {
        return jsonResponse({ error: `Failed to update report triage status: ${error.message}` }, 400, corsHeaders);
      }

      await writeAuditLog(serviceClient, {
        actorUserId: userId,
        actorRole: role,
        actionType: 'resolve_report',
        targetTable: 'offer_reports',
        targetId: reportId,
        summary: `Marked report ${reportId} as ${triageStatus}`,
      });

      return jsonResponse({ ok: true, report: resolved }, 200, corsHeaders);
    }

    return jsonResponse({ error: `Unsupported action "${action}".` }, 400, corsHeaders);
  } catch (err) {
    const status =
      typeof (err as { status?: number })?.status === 'number'
        ? (err as { status: number }).status
        : 500;
    const message = err instanceof Error ? err.message : 'Internal server error.';
    return jsonResponse({ error: message }, status, corsHeaders);
  }
});
