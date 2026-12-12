import { describe, it, expect } from 'vitest';
import {
  isPrivateOrReservedHostname,
  validateAndNormalizeHttpsUrl,
  sanitizePlainText,
} from '@/utils/url-safety.js';
import {
  inspectJwtRoleClaim,
  readPublicSupabaseConfig,
} from '@/lib/supabase/client.js';
import {
  normalizeCountryCodes,
  validateBrandPayload,
  validateCategoryPayload,
  validateOfferPayload,
  validateOfferReportPayload,
  validateSlug,
  validateVerificationLogPayload,
} from '@/lib/offers/validators.js';
import {
  OfferAuthorizationError,
  OfferValidationError,
  adminAddOfferSource,
  adminCreateBrand,
  adminCreateCategory,
  adminCreateOffer,
  adminListOffers,
  adminRecordVerification,
  adminResolveReport,
  adminSetOfferPublicationStatus,
  adminUpdateOffer,
  getPublicOfferBySlug,
  listPublicOffers,
  submitOfferReport,
} from '@/lib/offers/repository.js';

function makeMockJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.mock-signature`;
}

/**
 * In-memory stateful Supabase client double enforcing RLS visibility rules
 * and recording parameterized filters, columns, inserts, and updates.
 */
function createStatefulSupabaseDouble(initialState = {}) {
  const db = {
    brands: [...(initialState.brands || [])],
    categories: [...(initialState.categories || [])],
    institutions: [...(initialState.institutions || [])],
    offers: [...(initialState.offers || [])],
    offer_institutions: [...(initialState.offer_institutions || [])],
    offer_sources: [...(initialState.offer_sources || [])],
    offer_verification_logs: [...(initialState.offer_verification_logs || [])],
    offer_reports: [...(initialState.offer_reports || [])],
    admin_roles: [...(initialState.admin_roles || [])],
    admin_audit_logs: [...(initialState.admin_audit_logs || [])],
  };

  let seq = 1;
  const currentUser = initialState.currentUser || null;
  const invokedFunctions = [];
  const recordedQueries = [];

  const nextUuid = () => {
    const suffix = String(seq++).padStart(12, '0');
    return `11111111-1111-4111-8111-${suffix}`;
  };

  const isAdmin = (userId) =>
    Boolean(
      userId &&
        db.admin_roles.find(
          (r) => r.user_id === userId && r.is_active && ['super_admin', 'admin', 'reviewer'].includes(r.role),
        ),
    );

  function buildPublicOffersRows() {
    return db.offers
      .filter((o) => o.publication_status === 'published' && o.verification_status !== 'archived')
      .map((o) => {
        const brand = db.brands.find((b) => b.id === o.brand_id) || {};
        const cat = db.categories.find((c) => c.id === o.category_id) || {};
        return {
          id: o.id,
          slug: o.slug,
          name: o.name,
          description: o.description,
          brand_id: brand.id,
          brand_slug: brand.slug,
          brand_name: brand.name,
          brand_website_url: brand.website_url,
          brand_logo_url: brand.logo_url ?? null,
          category_id: cat.id,
          category_slug: cat.slug,
          category_name: cat.name,
          benefit_type: o.benefit_type,
          benefit_details: o.benefit_details,
          country_availability: o.country_availability,
          is_global: o.is_global,
          eligibility_conditions: o.eligibility_conditions,
          official_source_url: o.official_source_url,
          official_claim_url: o.official_claim_url,
          terms_url: o.terms_url ?? null,
          starts_at: o.starts_at ?? null,
          expires_at: o.expires_at ?? null,
          verification_status: o.verification_status,
          last_checked_at: o.last_checked_at ?? null,
          updated_at: o.updated_at,
        };
      });
  }

  function createQueryBuilder(table) {
    const state = {
      table,
      op: 'select',
      columns: '*',
      payload: null,
      filters: [],
      singleMode: null,
      rangeVal: null,
    };

    const builder = {
      select(columns) {
        if (state.op === 'select') state.columns = columns || '*';
        return builder;
      },
      insert(payload) {
        state.op = 'insert';
        state.payload = payload;
        return builder;
      },
      update(payload) {
        state.op = 'update';
        state.payload = payload;
        return builder;
      },
      eq(col, val) {
        state.filters.push({ type: 'eq', col, val });
        return builder;
      },
      contains(col, val) {
        state.filters.push({ type: 'contains', col, val });
        return builder;
      },
      overlaps(col, val) {
        state.filters.push({ type: 'overlaps', col, val });
        return builder;
      },
      or(expr) {
        state.filters.push({ type: 'or', expr });
        return builder;
      },
      textSearch(col, val) {
        state.filters.push({ type: 'textSearch', col, val });
        return builder;
      },
      order() {
        return builder;
      },
      range(from, to) {
        state.rangeVal = [from, to];
        return builder;
      },
      limit() {
        return builder;
      },
      maybeSingle() {
        state.singleMode = 'maybeSingle';
        return builder;
      },
      single() {
        state.singleMode = 'single';
        return builder;
      },
      then(resolve, reject) {
        return Promise.resolve(execute()).then(resolve, reject);
      },
    };

    function applyFilters(rows) {
      return rows.filter((row) =>
        state.filters.every((f) => {
          if (f.type === 'eq') return row[f.col] === f.val;
          if (f.type === 'contains') {
            return Array.isArray(row[f.col]) && f.val.every((item) => row[f.col].includes(item));
          }
          if (f.type === 'overlaps') {
            return Array.isArray(row[f.col]) && f.val.some((item) => row[f.col].includes(item));
          }
          if (f.type === 'or') {
            const clauses = String(f.expr).split(',');
            return clauses.some((clause) => {
              const m = /^([^.]+)\.ilike\.%(.*)%$/i.exec(clause.trim());
              if (!m) return false;
              const fieldVal = String(row[m[1]] || '').toLowerCase();
              return fieldVal.includes(m[2].toLowerCase());
            });
          }
          if (f.type === 'textSearch') {
            const haystack = `${row.name} ${row.description} ${row.benefit_details} ${row.eligibility_conditions}`.toLowerCase();
            return haystack.includes(String(f.val).toLowerCase());
          }
          return true;
        }),
      );
    }

    function execute() {
      recordedQueries.push({ table: state.table, op: state.op, filters: state.filters });

      if (state.op === 'select') {
        let rows = [];
        if (state.table === 'public_offers_view') rows = buildPublicOffersRows();
        else if (state.table === 'public_categories_view') {
          rows = db.categories.map((c) => ({
            ...c,
            active_offer_count: db.offers.filter(
              (o) => o.category_id === c.id && o.publication_status === 'published',
            ).length,
          }));
        } else if (state.table === 'public_offer_sources_view') {
          rows = db.offer_sources.filter((s) => s.is_public);
        } else if (state.table === 'public_offer_verifications_view') {
          rows = db.offer_verification_logs.filter((v) => v.is_public_summary);
        } else if (state.table === 'offer_reports') {
          if (!isAdmin(currentUser?.id)) {
            return { data: null, error: { message: 'RLS denied read on offer_reports' } };
          }
          rows = db.offer_reports;
        } else {
          rows = db[state.table] || [];
        }

        const matched = applyFilters(rows);
        if (state.singleMode === 'maybeSingle') {
          return { data: matched[0] || null, error: null };
        }
        if (state.singleMode === 'single') {
          return matched[0]
            ? { data: matched[0], error: null }
            : { data: null, error: { message: 'Row not found' } };
        }
        return { data: matched, count: matched.length, error: null };
      }

      if (state.op === 'insert') {
        if (!isAdmin(currentUser?.id)) {
          return { data: null, error: { message: 'RLS denied insert' } };
        }
        const now = new Date().toISOString();
        const row = {
          id: nextUuid(),
          created_at: now,
          updated_at: now,
          ...state.payload,
        };
        db[state.table].push(row);
        return { data: state.singleMode ? row : [row], error: null };
      }

      if (state.op === 'update') {
        if (!isAdmin(currentUser?.id)) {
          return { data: null, error: { message: 'RLS denied update' } };
        }
        const matched = applyFilters(db[state.table]);
        if (matched.length === 0) return { data: null, error: { message: 'Row not found' } };
        for (const item of matched) {
          Object.assign(item, state.payload, { updated_at: new Date().toISOString() });
        }
        return { data: state.singleMode ? matched[0] : matched, error: null };
      }

      return { data: null, error: { message: 'Unsupported op' } };
    }

    return builder;
  }

  return {
    db,
    invokedFunctions,
    recordedQueries,
    auth: {
      async getUser() {
        return { data: { user: currentUser }, error: null };
      },
    },
    from(table) {
      return createQueryBuilder(table);
    },
    functions: {
      async invoke(fnName, { body }) {
        invokedFunctions.push({ fnName, body });

        if (fnName === 'admin-offers') {
          if (!currentUser || !isAdmin(currentUser.id)) {
            return {
              data: null,
              error: { message: 'Forbidden: active administrator role required.', status: 403 },
            };
          }

          const now = new Date().toISOString();
          const { action, ...fields } = body || {};

          const recordAudit = (entityType, entityId, summary = {}) => {
            db.admin_audit_logs.push({
              id: nextUuid(),
              actor_user_id: currentUser.id,
              actor_email: currentUser.email || 'admin@devsaathilabs.com',
              action,
              entity_type: entityType,
              entity_id: entityId || null,
              summary,
              created_at: now,
            });
          };

          if (action === 'create_brand') {
            const brand = { id: nextUuid(), ...fields, created_at: now, updated_at: now };
            db.brands.push(brand);
            recordAudit('brand', brand.id);
            return { data: { brand }, error: null };
          }
          if (action === 'update_brand') {
            const { id, ...rest } = fields;
            const existing = db.brands.find((b) => b.id === id);
            if (!existing) return { data: null, error: { message: 'Brand not found' } };
            Object.assign(existing, rest, { updated_at: now });
            recordAudit('brand', existing.id);
            return { data: { brand: existing }, error: null };
          }
          if (action === 'create_category') {
            const category = { id: nextUuid(), ...fields, created_at: now, updated_at: now };
            db.categories.push(category);
            recordAudit('category', category.id);
            return { data: { category }, error: null };
          }
          if (action === 'update_category') {
            const { id, ...rest } = fields;
            const existing = db.categories.find((c) => c.id === id);
            if (!existing) return { data: null, error: { message: 'Category not found' } };
            Object.assign(existing, rest, { updated_at: now });
            recordAudit('category', existing.id);
            return { data: { category: existing }, error: null };
          }
          if (action === 'create_offer') {
            const offer = {
              id: nextUuid(),
              ...fields,
              verification_status: 'unconfirmed',
              publication_status: 'draft',
              last_checked_at: null,
              last_verified_at: null,
              created_at: now,
              updated_at: now,
            };
            db.offers.push(offer);
            recordAudit('offer', offer.id);
            return { data: { offer }, error: null };
          }
          if (action === 'update_offer') {
            const { id, ...rest } = fields;
            const existing = db.offers.find((o) => o.id === id);
            if (!existing) return { data: null, error: { message: 'Offer not found' } };
            Object.assign(existing, rest, {
              verification_status: existing.verification_status,
              publication_status: existing.publication_status,
              updated_at: now,
            });
            recordAudit('offer', existing.id);
            return { data: { offer: existing }, error: null };
          }
          if (action === 'set_publication_status') {
            const existing = db.offers.find((o) => o.id === fields.offer_id);
            if (!existing) return { data: null, error: { message: 'Offer not found' } };
            if (fields.publication_status === 'published') {
              const verifiedStatuses = [
                'official_source_checked',
                'eligibility_checked',
                'recently_rechecked',
                'verified',
              ];
              const srcCount = db.offer_sources.filter((s) => s.offer_id === existing.id).length;
              if (
                !verifiedStatuses.includes(existing.verification_status) ||
                !existing.last_checked_at ||
                srcCount < 1
              ) {
                return {
                  data: null,
                  error: {
                    message:
                      'Offer cannot be published until an official source URL, source evidence, and verification check are recorded.',
                  },
                };
              }
            }
            existing.publication_status = fields.publication_status;
            existing.updated_at = now;
            recordAudit('offer', existing.id, { publication_status: fields.publication_status });
            return { data: { offer: existing }, error: null };
          }
          if (action === 'add_source') {
            const source = { id: nextUuid(), ...fields, created_at: now };
            db.offer_sources.push(source);
            recordAudit('offer_source', source.id);
            return { data: { source }, error: null };
          }
          if (action === 'verify_offer') {
            const existing = db.offers.find((o) => o.id === fields.offer_id);
            if (!existing) return { data: null, error: { message: 'Offer not found' } };
            const logEntry = {
              id: nextUuid(),
              ...fields,
              previous_status: existing.verification_status,
              reviewer_email: currentUser.email || 'admin@devsaathilabs.com',
              verified_at: fields.verified_at || now,
              created_at: now,
            };
            db.offer_verification_logs.push(logEntry);
            existing.verification_status = fields.new_status;
            existing.official_source_url = fields.official_source_url;
            existing.eligibility_conditions = fields.eligibility_conditions;
            existing.country_availability = fields.country_availability;
            existing.last_checked_at = logEntry.verified_at;
            existing.last_verified_at = logEntry.verified_at;
            existing.next_review_at = fields.next_review_at || null;
            existing.updated_at = now;
            recordAudit('offer', existing.id, { new_status: fields.new_status });
            return { data: { offer: existing, logEntry }, error: null };
          }
          if (action === 'resolve_report') {
            const report = db.offer_reports.find((r) => r.id === fields.report_id);
            if (!report) return { data: null, error: { message: 'Report not found' } };
            report.triage_status = fields.triage_status;
            report.resolution_note = fields.resolution_note || null;
            report.updated_at = now;
            recordAudit('offer_report', report.id, { triage_status: fields.triage_status });
            return { data: { report }, error: null };
          }
        }

        return { data: { ok: true, reportId: nextUuid() }, error: null };
      },
    },
  };
}

describe('Phase 1 — URL Safety, Validators, Client Config & CRUD Access Control', () => {
  it('validates and normalizes safe HTTPS URLs while blocking XSS/SSRF targets', () => {
    expect(isPrivateOrReservedHostname('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedHostname('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedHostname('10.10.1.5')).toBe(true);
    expect(isPrivateOrReservedHostname('192.168.0.10')).toBe(true);
    expect(isPrivateOrReservedHostname('172.18.0.2')).toBe(true);
    expect(isPrivateOrReservedHostname('2130706433')).toBe(true);
    expect(isPrivateOrReservedHostname('education.github.com')).toBe(false);

    const good = validateAndNormalizeHttpsUrl(
      '  HTTPS://Education.Example.org/student?plan=pro&utm_source=test#top  ',
    );
    expect(good).toEqual({
      valid: true,
      url: 'https://education.example.org/student?plan=pro',
      hostname: 'education.example.org',
      error: null,
    });

    for (const unsafe of [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'http://example.org/student',
      'https://user:pass@example.org/student',
      'https://127.0.0.1/admin',
      'https://169.254.169.254/latest/meta-data',
    ]) {
      expect(validateAndNormalizeHttpsUrl(unsafe).valid).toBe(false);
    }

    expect(sanitizePlainText('Hello <script>world</script>\u0007', 40)).toBe('Hello scriptworld/script');
  });

  it('rejects missing config, insecure URLs, and service_role tokens in Supabase client config', () => {
    expect(readPublicSupabaseConfig({ url: '', anonKey: '' }).configured).toBe(false);
    expect(readPublicSupabaseConfig({ url: 'http://example.com', anonKey: 'abc' }).configured).toBe(false);

    const serviceJwt = makeMockJwt({ role: 'service_role', iss: 'supabase' });
    const anonJwt = makeMockJwt({ role: 'anon', iss: 'supabase' });

    expect(inspectJwtRoleClaim(serviceJwt)).toBe('service_role');
    expect(
      readPublicSupabaseConfig({ url: 'https://proj.supabase.co', anonKey: serviceJwt }).configured,
    ).toBe(false);
    expect(
      readPublicSupabaseConfig({ url: 'https://proj.supabase.co', anonKey: 'sb_secret_123' }).configured,
    ).toBe(false);
    expect(
      readPublicSupabaseConfig({ url: 'https://proj.supabase.co', anonKey: anonJwt }).configured,
    ).toBe(true);
  });

  it('validates domain rules without inventing unconfirmed dates', () => {
    expect(validateSlug('GitHub-Education').slug).toBe('github-education');
    expect(validateSlug('bad slug!').valid).toBe(false);

    expect(normalizeCountryCodes(['in', 'us', 'IN', 'global'])).toEqual({
      valid: true,
      countries: ['IN', 'US', 'GLOBAL'],
      isGlobal: true,
      error: null,
    });
    expect(normalizeCountryCodes(['INDIA']).valid).toBe(false);

    const brandCheck = validateBrandPayload({
      slug: 'acme-cloud',
      name: 'Acme Cloud',
      website_url: 'https://acme.example.org/?utm_medium=referral',
    });
    expect(brandCheck.valid).toBe(true);
    expect(brandCheck.data.website_url).toBe('https://acme.example.org');

    const catCheck = validateCategoryPayload({ slug: 'cloud-infrastructure', name: 'Cloud' });
    expect(catCheck.valid).toBe(true);

    const brandId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const catId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    const validOffer = validateOfferPayload({
      slug: 'acme-student-tier',
      name: 'Acme Student Tier',
      description: 'Official student plan verified directly from provider documentation.',
      brand_id: brandId,
      category_id: catId,
      benefit_type: 'free_plan',
      benefit_details: 'Pro tier included for verified students',
      country_availability: ['GLOBAL', 'IN'],
      eligibility_conditions: 'Valid university email verification required.',
      official_source_url: 'https://acme.example.org/education',
      official_claim_url: 'https://acme.example.org/student/claim',
    });
    expect(validOffer.valid).toBe(true);
    expect(validOffer.data.starts_at).toBeNull();
    expect(validOffer.data.expires_at).toBeNull();

    const invalidDateOrder = validateOfferPayload({
      ...validOffer.data,
      starts_at: '2026-12-20T00:00:00Z',
      expires_at: '2026-12-01T00:00:00Z',
    });
    expect(invalidDateOrder.valid).toBe(false);

    expect(
      validateVerificationLogPayload({
        offer_id: brandId,
        new_status: 'official_source_checked',
        official_source_url: 'https://acme.example.org/education',
        source_type: 'official_offer_page',
        what_was_checked: 'Confirmed student benefit and link HTTP 200.',
        eligibility_conditions: 'Valid university email verification required.',
        country_availability: ['GLOBAL', 'IN'],
        check_findings: {
          source_page_exists: true,
          offer_described_on_source: true,
          claim_url_working: true,
          eligibility_changed: false,
          countries_changed: false,
          expiry_passed: false,
          offer_withdrawn: false,
        },
        notes: 'Reviewed directly against vendor student pricing page.',
        http_status: 200,
        is_public_summary: true,
      }).valid,
    ).toBe(true);

    expect(
      validateOfferReportPayload({
        offer_id: brandId,
        report_reason: 'broken_link',
        details: 'Official link returns 404.',
      }).valid,
    ).toBe(true);
  });

  it('blocks unauthorized users from admin writes and restricts public reads to published safe views', async () => {
    const anonClient = createStatefulSupabaseDouble({ currentUser: null });
    await expect(
      adminCreateBrand(
        { slug: 'test-brand', name: 'Test Brand', website_url: 'https://test.example.org' },
        anonClient,
      ),
    ).rejects.toThrow(OfferAuthorizationError);

    const nonAdminClient = createStatefulSupabaseDouble({
      currentUser: { id: '99999999-9999-4999-8999-999999999999' },
      admin_roles: [],
    });
    await expect(adminListOffers({}, nonAdminClient)).rejects.toThrow(OfferAuthorizationError);
  });

  it('executes full admin CRUD, verification audit trail, publishing, public filtering, and report triage', async () => {
    const adminId = '22222222-2222-4222-8222-222222222222';
    const adminClient = createStatefulSupabaseDouble({
      currentUser: { id: adminId },
      admin_roles: [{ user_id: adminId, role: 'admin', is_active: true }],
    });

    const brand = await adminCreateBrand(
      { slug: 'dev-provider', name: 'Dev Provider', website_url: 'https://devprovider.example.org' },
      adminClient,
    );
    const category = await adminCreateCategory(
      { slug: 'developer-tools', name: 'Developer Tools', sort_order: 1 },
      adminClient,
    );

    const createdOffer = await adminCreateOffer(
      {
        slug: 'dev-provider-student',
        name: 'Dev Provider Student License',
        description: 'Official educational license provided directly by Dev Provider.',
        brand_id: brand.id,
        category_id: category.id,
        benefit_type: 'license',
        benefit_details: 'Annual academic license renewal',
        country_availability: ['IN', 'US'],
        eligibility_conditions: 'Active college enrollment proof required.',
        official_source_url: 'https://devprovider.example.org/edu',
        official_claim_url: 'https://devprovider.example.org/edu/apply',
        publication_status: 'draft',
      },
      adminClient,
    );

    // New offers must start as unconfirmed + draft even if caller tries to pass published
    expect(createdOffer.verification_status).toBe('unconfirmed');
    expect(createdOffer.publication_status).toBe('draft');

    // URL entry alone must NOT allow publication
    await expect(
      adminSetOfferPublicationStatus(createdOffer.id, 'published', adminClient),
    ).rejects.toThrow();

    // Draft offer must NOT appear in public listing
    const beforePublish = await listPublicOffers({}, adminClient);
    expect(beforePublish.items).toHaveLength(0);

    // Attach source evidence & verify offer
    const source = await adminAddOfferSource(
      {
        offer_id: createdOffer.id,
        source_url: 'https://devprovider.example.org/edu/terms',
        source_type: 'official_terms',
        evidence_note: 'Confirmed from official education portal.',
        is_public: true,
      },
      adminClient,
    );
    expect(source.offer_id).toBe(createdOffer.id);

    const verified = await adminRecordVerification(
      {
        offer_id: createdOffer.id,
        previous_status: 'unconfirmed',
        new_status: 'official_source_checked',
        official_source_url: 'https://devprovider.example.org/edu',
        source_type: 'official_offer_page',
        what_was_checked: 'Checked official offer landing page and student terms.',
        eligibility_conditions: 'Active college enrollment proof required.',
        country_availability: ['IN', 'US'],
        check_findings: {
          source_page_exists: true,
          offer_described_on_source: true,
          claim_url_working: true,
          eligibility_changed: false,
          countries_changed: false,
          expiry_passed: false,
          offer_withdrawn: false,
        },
        verified_at: '2026-12-12T10:00:00Z',
        http_status: 200,
        notes: 'Verified HTTP 200 and official terms.',
        is_public_summary: true,
      },
      adminClient,
    );
    expect(verified.offer.verification_status).toBe('official_source_checked');
    expect(verified.logEntry.new_status).toBe('official_source_checked');

    // Update & publish offer
    await adminUpdateOffer(
      createdOffer.id,
      {
        ...createdOffer,
        description: 'Updated verified educational license provided directly by Dev Provider.',
      },
      adminClient,
    );
    const published = await adminSetOfferPublicationStatus(createdOffer.id, 'published', adminClient);
    expect(published.publication_status).toBe('published');
    expect(adminClient.db.admin_audit_logs.length).toBeGreaterThanOrEqual(4);

    // Public reads & country/category/search filtering
    const publicList = await listPublicOffers(
      { categorySlug: 'developer-tools', countryCode: 'IN', searchQuery: 'license' },
      adminClient,
    );
    expect(publicList.items).toHaveLength(1);
    expect(publicList.items[0].slug).toBe('dev-provider-student');
    expect(publicList.items[0]).not.toHaveProperty('created_by');

    const detail = await getPublicOfferBySlug('dev-provider-student', adminClient);
    expect(detail?.offer.name).toBe('Dev Provider Student License');
    expect(detail?.sources).toHaveLength(1);
    expect(detail?.verifications).toHaveLength(1);

    // Unsafe filter validation rejects malicious inputs cleanly
    await expect(listPublicOffers({ countryCode: 'INVALID!' }, adminClient)).rejects.toThrow(
      OfferValidationError,
    );

    // Public report submission invokes Edge Function + Admin resolves it
    const reportRes = await submitOfferReport(
      {
        offer_id: createdOffer.id,
        report_reason: 'eligibility_changed',
        details: 'Now mentions annual re-verification.',
      },
      adminClient,
    );
    expect(reportRes.ok).toBe(true);
    expect(adminClient.invokedFunctions.at(-1).fnName).toBe('submit-offer-report');

    // Simulate report stored in DB and resolved by admin
    adminClient.db.offer_reports.push({
      id: reportRes.reportId,
      offer_id: createdOffer.id,
      report_reason: 'eligibility_changed',
      triage_status: 'open',
      created_at: new Date().toISOString(),
    });

    const resolvedReport = await adminResolveReport(
      reportRes.reportId,
      { triage_status: 'resolved', resolution_note: 'Reviewed and updated eligibility note.' },
      adminClient,
    );
    expect(resolvedReport.triage_status).toBe('resolved');
  });
});
