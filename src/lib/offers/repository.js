/**
 * @fileoverview Isolated, parameterized database repository for DevSaathi Labs
 * Student Offers. Separates public read-only view queries from authenticated
 * administrative workflows and Edge Function submissions.
 */

import {
  ADMIN_EDITOR_ROLES,
  ADMIN_ROLE_LEVELS,
  OFFER_BENEFIT_TYPES,
  OFFER_PUBLICATION_STATUSES,
  OFFER_SORT_OPTIONS,
  OFFER_TYPES,
  OFFER_VERIFICATION_STATUSES,
  PUBLIC_CATEGORY_SAFE_COLUMNS,
  PUBLIC_OFFER_SAFE_COLUMNS,
  PUBLIC_SOURCE_SAFE_COLUMNS,
  PUBLIC_VERIFICATION_SAFE_COLUMNS,
  VERIFICATION_METHODS,
  VERIFIED_PUBLIC_STATUSES,
} from '@/config/offers.js';
import { getSupabaseClient } from '@/lib/supabase/client.js';
import { sanitizePlainText } from '@/utils/url-safety.js';
import {
  isValidUuid,
  validateBrandPayload,
  validateCategoryPayload,
  validateInstitutionPayload,
  validateOfferPayload,
  validateOfferReportPayload,
  validateOfferSourcePayload,
  validateReportResolutionPayload,
  validateSlug,
  validateVerificationLogPayload,
} from '@/lib/offers/validators.js';

export class OfferAuthorizationError extends Error {
  constructor(message, statusCode = 403) {
    super(message);
    this.name = 'OfferAuthorizationError';
    this.statusCode = statusCode;
  }
}

export class OfferValidationError extends Error {
  constructor(errors) {
    super(Array.isArray(errors) ? errors.join(' ') : String(errors));
    this.name = 'OfferValidationError';
    this.errors = Array.isArray(errors) ? errors : [String(errors)];
    this.statusCode = 400;
  }
}

function resolveClient(injectedClient) {
  return injectedClient || getSupabaseClient();
}

function normalizeSearchTerms(query) {
  return sanitizePlainText(query, 120)
    .replace(/[%_,().:*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Computes an offer's honest runtime verification status.
 * Removes verified presentation immediately if:
 *  - confirmed expiry timestamp has passed -> `expired`
 *  - marked `needs_review`, review due date passed (`is_review_overdue` or `next_review_at`),
 *    or lacks `last_checked_at` while claiming a verified state
 *
 * @param {{ verification_status?: string, expires_at?: string | null, next_review_at?: string | null, is_review_overdue?: boolean, last_checked_at?: string | null }} offer
 * @param {Date} [now=new Date()]
 */
export function getEffectiveVerificationStatus(offer, now = new Date()) {
  if (!offer) return 'unconfirmed';
  const raw = offer.verification_status || 'unconfirmed';
  if (raw === 'archived') return 'archived';

  if (offer.expires_at) {
    const exp = new Date(offer.expires_at);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() <= now.getTime()) {
      return 'expired';
    }
  }

  if (raw === 'expired') return 'expired';
  if (raw === 'needs_review') return 'needs_review';
  if (offer.is_review_overdue === true) return 'needs_review';

  if (offer.next_review_at) {
    const due = new Date(offer.next_review_at);
    if (!Number.isNaN(due.getTime()) && due.getTime() <= now.getTime()) {
      return 'needs_review';
    }
  }

  if (raw === 'pending' || raw === 'unconfirmed') return 'unconfirmed';
  if (VERIFIED_PUBLIC_STATUSES.includes(raw) && offer.last_checked_at === null) {
    return 'unconfirmed';
  }

  return raw;
}

// ============================================================================
// PUBLIC READ-ONLY OPERATIONS (safe columns from RLS-protected views)
// ============================================================================

/**
 * Lists published, non-archived offers from `public_offers_view` using
 * parameterized filters and strict safe column selection.
 */
export async function listPublicOffers(filters = {}, client = null) {
  const supabase = resolveClient(client);
  const limit = Math.min(Math.max(Number(filters.limit) || 24, 1), 100);
  const offset = Math.max(Number(filters.offset) || 0, 0);

  let query = supabase
    .from('public_offers_view')
    .select(PUBLIC_OFFER_SAFE_COLUMNS.join(','), { count: 'exact' })
    .range(offset, offset + limit - 1);

  const sortBy = filters.sortBy || 'recently_checked';
  if (!OFFER_SORT_OPTIONS.includes(sortBy)) {
    throw new OfferValidationError('Invalid sortBy filter.');
  }
  if (sortBy === 'expiry_date') {
    query = query.order('expires_at', { ascending: true, nullsFirst: false });
  } else if (sortBy === 'recently_added') {
    query = query.order('created_at', { ascending: false, nullsFirst: false });
  } else {
    query = query.order('last_checked_at', { ascending: false, nullsFirst: false });
  }

  if (filters.isFeatured === true) {
    query = query.eq('is_featured', true);
  }

  if (filters.categorySlug && filters.categorySlug !== 'all') {
    const slugCheck = validateSlug(filters.categorySlug);
    if (!slugCheck.valid) throw new OfferValidationError(slugCheck.error);
    query = query.eq('category_slug', slugCheck.slug);
  }

  if (filters.benefitType && filters.benefitType !== 'all') {
    if (!OFFER_BENEFIT_TYPES.includes(filters.benefitType)) {
      throw new OfferValidationError('Invalid benefitType filter.');
    }
    query = query.eq('benefit_type', filters.benefitType);
  }

  if (filters.offerType && filters.offerType !== 'all') {
    if (!OFFER_TYPES.includes(filters.offerType)) {
      throw new OfferValidationError('Invalid offerType filter.');
    }
    query = query.eq('offer_type', filters.offerType);
  }

  if (filters.quickFilter && filters.quickFilter !== 'all') {
    switch (filters.quickFilter) {
      case 'completely_free':
        query = query.eq('offer_is_completely_free', true);
        break;
      case 'credits':
        query = query.eq('offer_type', 'free_credits');
        break;
      case 'discount':
        query = query.in('offer_type', ['student_discount', 'special_student_pricing']);
        break;
      case 'free_trial':
        query = query.eq('offer_type', 'free_trial');
        break;
      case 'institution':
        query = query.eq('institution_partnership_required', true);
        break;
      default:
        throw new OfferValidationError('Invalid quickFilter option.');
    }
  }

  if (filters.verificationMethod && filters.verificationMethod !== 'all') {
    if (!VERIFICATION_METHODS.includes(filters.verificationMethod)) {
      throw new OfferValidationError('Invalid verificationMethod filter.');
    }
    if (filters.verificationMethod === 'college_email') {
      query = query.eq('student_email_required', true);
    } else if (filters.verificationMethod === 'document_upload') {
      query = query.eq('document_verification_available', true);
    } else if (filters.verificationMethod === 'github_pack' && typeof query.or === 'function') {
      query = query.or('verification_provider.ilike.%GitHub%,verification_provider.ilike.%github_pack%');
    } else if (filters.verificationMethod === 'institution_sso') {
      if (typeof query.or === 'function') {
        query = query.or(
          'institution_partnership_required.eq.true,verification_provider.ilike.%SSO%,verification_provider.ilike.%University%,verification_provider.ilike.%Campus%,verification_provider.ilike.%School%',
        );
      } else {
        query = query.eq('institution_partnership_required', true);
      }
    } else if (filters.verificationMethod === 'bank_kyc' && typeof query.ilike === 'function') {
      query = query.ilike('verification_provider', '%KYC%');
    } else if (typeof query.ilike === 'function') {
      query = query.ilike('verification_provider', `%${filters.verificationMethod.replace(/_/g, ' ')}%`);
    }
  }

  let requestedCountry = null;
  if (filters.countryCode && filters.countryCode !== 'ALL') {
    const country = String(filters.countryCode).trim().toUpperCase();
    if (!/^(GLOBAL|[A-Z]{2})$/.test(country)) {
      throw new OfferValidationError('Invalid countryCode filter.');
    }
    requestedCountry = country;
    const targetCountries = country === 'GLOBAL' ? ['GLOBAL'] : [country, 'GLOBAL'];
    query = query.overlaps('country_availability', targetCountries);
    if (country === 'IN' && typeof query.neq === 'function') {
      query = query.neq('availability_status', 'UNAVAILABLE_IN_INDIA');
    }
    if (country !== 'GLOBAL' && typeof query.not === 'function') {
      query = query.not('excluded_countries', 'cs', `{${country}}`);
    }
  }

  const search = normalizeSearchTerms(filters.searchQuery || '');
  if (search) {
    query = query.or(
      `name.ilike.%${search}%,provider_name.ilike.%${search}%,brand_name.ilike.%${search}%,category_name.ilike.%${search}%,benefit_details.ilike.%${search}%,description.ilike.%${search}%`,
    );
  }

  const { data, error, count } = await query;
  if (error) {
    if (
      offset > 0 &&
      (error.code === 'PGRST103' || /range not satisfiable/i.test(error.message || ''))
    ) {
      if (typeof count === 'number') {
        return { items: [], total: count };
      }
      const fallback = await listPublicOffers({ ...filters, offset: 0 }, client);
      return { items: [], total: fallback.total };
    }
    throw new Error(`Failed to fetch public offers: ${error.message}`);
  }

  const nowMs = Date.now();
  const safeItems = (data || []).filter((row) => {
    if (row.review_status && row.review_status !== 'ACTIVE') return false;
    if (row.verification_status === 'expired' || row.verification_status === 'archived') return false;
    if (row.expires_at) {
      const exp = new Date(row.expires_at);
      if (!Number.isNaN(exp.getTime()) && exp.getTime() <= nowMs) return false;
    }
    if (requestedCountry && requestedCountry !== 'GLOBAL') {
      if (Array.isArray(row.excluded_countries) && row.excluded_countries.includes(requestedCountry)) {
        return false;
      }
      if (requestedCountry === 'IN' && row.availability_status === 'UNAVAILABLE_IN_INDIA') {
        return false;
      }
    }
    return true;
  });

  return {
    items: safeItems,
    total: typeof count === 'number' && safeItems.length === (data || []).length ? count : safeItems.length,
  };
}

/**
 * Fetches one published offer by slug along with its public evidence sources,
 * public verification summaries, and any documented institution scope.
 */
export async function getPublicOfferBySlug(rawSlug, client = null) {
  const slugCheck = validateSlug(rawSlug);
  if (!slugCheck.valid) throw new OfferValidationError(slugCheck.error);

  const supabase = resolveClient(client);
  const { data: offer, error: offerError } = await supabase
    .from('public_offers_view')
    .select(PUBLIC_OFFER_SAFE_COLUMNS.join(','))
    .eq('slug', slugCheck.slug)
    .maybeSingle();

  if (offerError) throw new Error(`Failed to load offer: ${offerError.message}`);
  if (!offer) return null;

  const [sourcesRes, verificationsRes, institutionsRes] = await Promise.all([
    supabase
      .from('public_offer_sources_view')
      .select(PUBLIC_SOURCE_SAFE_COLUMNS.join(','))
      .eq('offer_id', offer.id)
      .order('captured_at', { ascending: false }),
    supabase
      .from('public_offer_verifications_view')
      .select(PUBLIC_VERIFICATION_SAFE_COLUMNS.join(','))
      .eq('offer_id', offer.id)
      .order('checked_at', { ascending: false })
      .limit(10),
    supabase
      .from('offer_institutions')
      .select('eligibility_note, institutions(id, slug, name, country_code, domain, official_url)')
      .eq('offer_id', offer.id),
  ]);

  if (sourcesRes.error) throw new Error(`Failed to load offer sources: ${sourcesRes.error.message}`);
  if (verificationsRes.error) {
    throw new Error(`Failed to load verification history: ${verificationsRes.error.message}`);
  }
  if (institutionsRes.error) {
    throw new Error(`Failed to load institution eligibility: ${institutionsRes.error.message}`);
  }

  return {
    offer,
    sources: sourcesRes.data || [],
    verifications: verificationsRes.data || [],
    institutions: institutionsRes.data || [],
  };
}

export async function listPublicCategories(client = null) {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from('public_categories_view')
    .select(PUBLIC_CATEGORY_SAFE_COLUMNS.join(','))
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (error) throw new Error(`Failed to load categories: ${error.message}`);
  return data || [];
}

export async function listPublicBrands(client = null) {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from('brands')
    .select('id, slug, name, website_url, logo_url, description')
    .order('name', { ascending: true });

  if (error) throw new Error(`Failed to load brands: ${error.message}`);
  return data || [];
}

/**
 * Submits a student offer report exclusively via the rate-limited Edge Function
 * (`submit-offer-report`), never writing directly to `offer_reports` from anon.
 */
export async function submitOfferReport(payload, client = null) {
  const validation = validateOfferReportPayload(payload);
  if (!validation.valid) {
    throw new OfferValidationError(validation.errors);
  }

  const supabase = resolveClient(client);
  const { data, error } = await supabase.functions.invoke('submit-offer-report', {
    body: validation.data,
  });

  if (error) {
    throw new Error(`Failed to submit offer report: ${error.message}`);
  }

  return data;
}

// ============================================================================
// AUTHENTICATED ADMINISTRATIVE OPERATIONS (RLS & Edge Function verified)
// ============================================================================

/**
 * Reads the currently signed-in user's active administrative role from `admin_roles`.
 */
export async function getCurrentAdminRole(client = null) {
  const supabase = resolveClient(client);
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData?.user) {
    return null;
  }

  const { data: roleRow, error: roleError } = await supabase
    .from('admin_roles')
    .select('user_id, role, is_active')
    .eq('user_id', userData.user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (roleError || !roleRow || roleRow.is_active !== true) return null;

  return {
    userId: userData.user.id,
    role: roleRow.role,
  };
}

/**
 * Verifies an active session and administrative role before running admin actions.
 * Database RLS and Edge Functions re-enforce these exact checks server-side.
 */
export async function assertAdminAccess(allowedRoles = ADMIN_ROLE_LEVELS, client = null) {
  const supabase = resolveClient(client);
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData?.user) {
    throw new OfferAuthorizationError('Authentication required.', 401);
  }

  const adminInfo = await getCurrentAdminRole(supabase);
  if (!adminInfo || !allowedRoles.includes(adminInfo.role)) {
    throw new OfferAuthorizationError('Administrator role required for this action.', 403);
  }

  return adminInfo;
}

async function invokeAdminEdge(action, payload, supabase) {
  const { data, error } = await supabase.functions.invoke('admin-offers', {
    body: { action, ...payload },
  });

  if (error) {
    throw new Error(error.message || `Admin action "${action}" failed.`);
  }
  if (data && data.error) {
    throw new Error(data.error);
  }
  return data;
}

export async function signInAdminWithPassword(email, password, client = null) {
  const supabase = resolveClient(client);
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(email || '').trim(),
    password: String(password || ''),
  });
  if (error) {
    throw new OfferAuthorizationError(error.message || 'Sign-in failed.', 401);
  }
  return data;
}

export async function signOutAdmin(client = null) {
  const supabase = resolveClient(client);
  await supabase.auth.signOut();
}

export async function adminCreateBrand(payload, client = null) {
  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_EDITOR_ROLES, supabase);

  const validation = validateBrandPayload(payload);
  if (!validation.valid) throw new OfferValidationError(validation.errors);

  const res = await invokeAdminEdge('create_brand', validation.data, supabase);
  return res.brand;
}

export async function adminUpdateBrand(brandId, payload, client = null) {
  if (!isValidUuid(brandId)) throw new OfferValidationError('brandId must be a valid UUID.');
  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_EDITOR_ROLES, supabase);

  const validation = validateBrandPayload(payload);
  if (!validation.valid) throw new OfferValidationError(validation.errors);

  const res = await invokeAdminEdge('update_brand', { id: brandId.trim(), ...validation.data }, supabase);
  return res.brand;
}

export async function adminCreateCategory(payload, client = null) {
  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_EDITOR_ROLES, supabase);

  const validation = validateCategoryPayload(payload);
  if (!validation.valid) throw new OfferValidationError(validation.errors);

  const res = await invokeAdminEdge('create_category', validation.data, supabase);
  return res.category;
}

export async function adminUpdateCategory(categoryId, payload, client = null) {
  if (!isValidUuid(categoryId)) throw new OfferValidationError('categoryId must be a valid UUID.');
  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_EDITOR_ROLES, supabase);

  const validation = validateCategoryPayload(payload);
  if (!validation.valid) throw new OfferValidationError(validation.errors);

  const res = await invokeAdminEdge(
    'update_category',
    { id: categoryId.trim(), ...validation.data },
    supabase,
  );
  return res.category;
}

export async function adminCreateInstitution(payload, client = null) {
  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_EDITOR_ROLES, supabase);

  const validation = validateInstitutionPayload(payload);
  if (!validation.valid) throw new OfferValidationError(validation.errors);

  const { data, error } = await supabase
    .from('institutions')
    .insert(validation.data)
    .select('*')
    .single();

  if (error) throw new Error(`Failed to create institution: ${error.message}`);
  return data;
}

export async function adminListOffers(filters = {}, client = null) {
  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_ROLE_LEVELS, supabase);

  let query = supabase
    .from('offers')
    .select('*, brands(id, slug, name), categories(id, slug, name)')
    .order('updated_at', { ascending: false });

  if (filters.publicationStatus) {
    if (!OFFER_PUBLICATION_STATUSES.includes(filters.publicationStatus)) {
      throw new OfferValidationError('Invalid publicationStatus filter.');
    }
    query = query.eq('publication_status', filters.publicationStatus);
  }

  if (filters.verificationStatus) {
    if (!OFFER_VERIFICATION_STATUSES.includes(filters.verificationStatus)) {
      throw new OfferValidationError('Invalid verificationStatus filter.');
    }
    query = query.eq('verification_status', filters.verificationStatus);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to list admin offers: ${error.message}`);
  return data || [];
}

export async function adminListOfferSources(offerId, client = null) {
  if (!isValidUuid(offerId)) throw new OfferValidationError('offerId must be a valid UUID.');
  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_ROLE_LEVELS, supabase);

  const { data, error } = await supabase
    .from('offer_sources')
    .select('*')
    .eq('offer_id', offerId.trim())
    .order('captured_at', { ascending: false });

  if (error) throw new Error(`Failed to load offer sources: ${error.message}`);
  return data || [];
}

export async function adminListVerificationLogs(offerId, client = null) {
  if (!isValidUuid(offerId)) throw new OfferValidationError('offerId must be a valid UUID.');
  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_ROLE_LEVELS, supabase);

  const { data, error } = await supabase
    .from('offer_verification_logs')
    .select('*')
    .eq('offer_id', offerId.trim())
    .order('checked_at', { ascending: false });

  if (error) throw new Error(`Failed to load verification history: ${error.message}`);
  return data || [];
}

export async function adminListAuditLogs(limit = 30, client = null) {
  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_ROLE_LEVELS, supabase);

  const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
  const { data, error } = await supabase
    .from('admin_audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(safeLimit);

  if (error) throw new Error(`Failed to load admin audit logs: ${error.message}`);
  return data || [];
}

export async function adminCreateOffer(payload, client = null) {
  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_EDITOR_ROLES, supabase);

  const validation = validateOfferPayload(payload);
  if (!validation.valid) throw new OfferValidationError(validation.errors);

  const res = await invokeAdminEdge('create_offer', validation.data, supabase);
  return res.offer;
}

export async function adminUpdateOffer(offerId, payload, client = null) {
  if (!isValidUuid(offerId)) throw new OfferValidationError('offerId must be a valid UUID.');

  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_EDITOR_ROLES, supabase);

  const validation = validateOfferPayload(payload);
  if (!validation.valid) throw new OfferValidationError(validation.errors);

  const res = await invokeAdminEdge('update_offer', { id: offerId.trim(), ...validation.data }, supabase);
  return res.offer;
}

export async function adminSetOfferPublicationStatus(offerId, publicationStatus, client = null) {
  if (!isValidUuid(offerId)) throw new OfferValidationError('offerId must be a valid UUID.');
  if (!OFFER_PUBLICATION_STATUSES.includes(publicationStatus)) {
    throw new OfferValidationError('Invalid publicationStatus.');
  }

  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_EDITOR_ROLES, supabase);

  const res = await invokeAdminEdge(
    'set_publication_status',
    { offer_id: offerId.trim(), publication_status: publicationStatus },
    supabase,
  );
  return res.offer;
}

export async function adminAddOfferSource(payload, client = null) {
  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_EDITOR_ROLES, supabase);

  const validation = validateOfferSourcePayload(payload);
  if (!validation.valid) throw new OfferValidationError(validation.errors);

  const res = await invokeAdminEdge('add_source', validation.data, supabase);
  return res.source;
}

/**
 * Records a controlled verification step via the privileged server Edge Function
 * (`verify_offer`), preserving immutable `offer_verification_logs` history.
 */
export async function adminRecordVerification(payload, client = null) {
  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_ROLE_LEVELS, supabase);

  const validation = validateVerificationLogPayload(payload);
  if (!validation.valid) throw new OfferValidationError(validation.errors);

  const res = await invokeAdminEdge(
    'verify_offer',
    {
      ...validation.data,
      eligibility_conditions: validation.data.eligibility_snapshot,
      country_availability: validation.data.country_availability_snapshot,
    },
    supabase,
  );
  return { logEntry: res.logEntry, offer: res.offer };
}

export async function adminTriggerScheduledRecheck(offerId = null, client = null) {
  if (offerId !== null && !isValidUuid(offerId)) {
    throw new OfferValidationError('offerId must be a valid UUID.');
  }

  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_ROLE_LEVELS, supabase);

  const { data, error } = await supabase.functions.invoke('scheduled-recheck', {
    body: offerId ? { offer_id: offerId.trim() } : {},
  });

  if (error) {
    throw new Error(error.message || 'Scheduled recheck invocation failed.');
  }
  if (data && data.error) {
    throw new Error(data.error);
  }
  return data;
}

export async function adminListReports(triageStatus = null, client = null) {
  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_ROLE_LEVELS, supabase);

  let query = supabase
    .from('offer_reports')
    .select('*, offers(id, slug, name, verification_status)')
    .order('created_at', { ascending: false });

  if (triageStatus) {
    query = query.eq('triage_status', triageStatus);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to fetch offer reports: ${error.message}`);
  return data || [];
}

export async function adminResolveReport(reportId, resolution, client = null) {
  if (!isValidUuid(reportId)) throw new OfferValidationError('reportId must be a valid UUID.');

  const supabase = resolveClient(client);
  await assertAdminAccess(ADMIN_ROLE_LEVELS, supabase);

  const validation = validateReportResolutionPayload(resolution);
  if (!validation.valid) throw new OfferValidationError(validation.errors);

  const res = await invokeAdminEdge(
    'resolve_report',
    { report_id: reportId.trim(), ...validation.data },
    supabase,
  );
  return res.report;
}
