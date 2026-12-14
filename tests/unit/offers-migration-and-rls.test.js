import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'supabase/migrations');

function readMigration(filename) {
  return fs.readFileSync(path.join(MIGRATIONS_DIR, filename), 'utf8');
}

describe('Phase 1 — SQL Migrations, Constraints, Indexes & RLS Policies', () => {
  const schemaSql = readMigration('20261212133937_0001_student_offers_schema.sql');
  const rlsSql = readMigration('20261212134042_0002_student_offers_rls.sql');
  const seedSql = readMigration('20261212134122_0003_seed_categories.sql');
  const phase3Sql = readMigration('20261212134144_0004_phase3_verification_workflow.sql');
  const phase4Sql = readMigration('20261212134206_0005_phase4_trust_and_rechecks.sql');
  const labhsetuSchemaSql = readMigration('20261212134240_0006_labhsetu_schema_and_categories.sql');
  const labhsetuSeedSql = [
    readMigration('20261212134805_0007a_brands_and_proc.sql'),
    readMigration('20261212140228_0007b_seed_candidate_offers.sql'),
  ].join('\n');
  const labhsetuRemediationSql = [
    readMigration('20261212140305_0008a_brands_and_remediation.sql'),
    readMigration('20261212140445_0008b_proc_import_v2.sql'),
    readMigration('20261212140604_0008c_seed_v2_and_countries.sql'),
  ].join('\n');

  const expectedTables = [
    'brands',
    'categories',
    'institutions',
    'offers',
    'offer_institutions',
    'offer_sources',
    'offer_verification_logs',
    'offer_reports',
    'admin_roles',
  ];

  it('defines all required relational tables, FKs, chronological checks, and HTTPS constraints', () => {
    for (const table of expectedTables) {
      expect(schemaSql).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`);
    }

    // Foreign key relationships
    expect(schemaSql).toContain('brand_id               uuid NOT NULL REFERENCES public.brands(id)');
    expect(schemaSql).toContain('category_id            uuid NOT NULL REFERENCES public.categories(id)');
    expect(schemaSql).toContain('offer_id            uuid NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE');
    expect(schemaSql).toContain('institution_id   uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE');
    expect(schemaSql).toContain('user_id    uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE');

    // Offer data requirements & integrity checks
    for (const requiredCol of [
      'name',
      'description',
      'benefit_type',
      'benefit_details',
      'country_availability',
      'eligibility_conditions',
      'official_source_url',
      'official_claim_url',
      'terms_url',
      'starts_at',
      'expires_at',
      'verification_status',
      'last_checked_at',
      'next_review_at',
      'publication_status',
      'created_at',
      'updated_at',
    ]) {
      expect(schemaSql).toContain(requiredCol);
    }

    expect(schemaSql).toContain('chk_offers_dates_order');
    expect(schemaSql).toContain('chk_offers_review_order');
    expect(schemaSql).toContain('idx_offers_public_catalog');
    expect(schemaSql).toContain('idx_offers_country_gin');
    expect(schemaSql).toContain('idx_offers_search_tsv');
    expect(schemaSql).toContain('idx_offers_next_review');
  });

  it('enables RLS on every table, isolates admin/audit tables, and projects only safe public fields', () => {
    for (const table of expectedTables) {
      expect(rlsSql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
    }

    // Direct anonymous table reads/writes revoked on sensitive/internal tables
    expect(rlsSql).toContain('REVOKE ALL ON public.offers FROM anon;');
    expect(rlsSql).toContain('REVOKE ALL ON public.offer_sources FROM anon;');
    expect(rlsSql).toContain('REVOKE ALL ON public.offer_verification_logs FROM anon;');
    expect(rlsSql).toContain('REVOKE ALL ON public.offer_reports FROM anon, authenticated;');
    expect(rlsSql).toContain('REVOKE ALL ON public.admin_roles FROM anon;');

    // Public views restrict rows and omit staff/private columns
    expect(rlsSql).toContain('CREATE OR REPLACE VIEW public.public_offers_view');
    expect(rlsSql).toContain("WHERE o.publication_status = 'published'");
    expect(rlsSql).toContain("AND o.verification_status <> 'archived'");

    const viewStart = rlsSql.indexOf('CREATE OR REPLACE VIEW public.public_offers_view');
    const viewsSection = rlsSql.slice(viewStart);
    expect(viewsSection).not.toContain('o.created_by');
    expect(viewsSection).not.toContain('o.updated_by');
    expect(viewsSection).not.toContain('storage_object_path');
    expect(viewsSection).not.toContain('reporter_fingerprint');
    expect(viewsSection).not.toContain('resolution_note');

    // Admin role helpers use SECURITY DEFINER pinned search_path
    expect(rlsSql).toContain('SET search_path = public, auth');
    expect(rlsSql).toContain('is_offer_admin');
    expect(rlsSql).toContain('is_offer_super_admin');
  });

  it('seeds only structural categories and never invents sample offers or expiry dates', () => {
    expect(seedSql).toContain('INSERT INTO public.categories');
    expect(seedSql).not.toContain('INSERT INTO public.offers');
    expect(seedSql).not.toContain('INSERT INTO public.brands');
    expect(seedSql).not.toContain('expires_at');
  });

  it('never leaks service_role keys or privileged server env vars in frontend source', () => {
    const srcDir = path.resolve(process.cwd(), 'src');
    const stack = [srcDir];
    const files = [];

    while (stack.length > 0) {
      const dir = stack.pop();
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (/\.(js|jsx|ts|tsx)$/.test(entry.name)) files.push(full);
      }
    }

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toMatch(/SUPABASE_SERVICE_ROLE_KEY/);
      expect(content).not.toMatch(/NEXT_PUBLIC_.*SERVICE/i);
    }
  });

  it('enforces Phase 3 controlled verification transitions, append-only history, and audit logging in SQL', () => {
    expect(phase3Sql).toContain('CREATE TABLE IF NOT EXISTS public.admin_audit_logs');
    expect(phase3Sql).toContain('ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY');
    expect(phase3Sql).toContain('REVOKE UPDATE, DELETE ON public.offer_verification_logs');
    expect(phase3Sql).toContain('CREATE OR REPLACE FUNCTION public.offers_enforce_workflow()');
    expect(phase3Sql).toContain('official_source_checked');
    expect(phase3Sql).toContain('eligibility_checked');
    expect(phase3Sql).toContain('recently_rechecked');
  });

  it('adds Phase 4 authorized partner sources, overdue review projection, and scheduled recheck metadata', () => {
    expect(phase4Sql).toContain("'authorized_partner'");
    expect(phase4Sql).toContain('ADD COLUMN IF NOT EXISTS reviewed_at');
    expect(phase4Sql).toContain('ADD COLUMN IF NOT EXISTS check_findings jsonb');
    expect(phase4Sql).toContain('ADD COLUMN IF NOT EXISTS source_content_hash');
    expect(phase4Sql).toContain('idx_offers_recheck_due');
    expect(phase4Sql).toContain('AS is_review_overdue');
  });

  it('adds LabhSetu 15 categories, normalized countries, public views, and unpublished candidate seeds', () => {
    expect(labhsetuSchemaSql).toContain('CREATE TABLE IF NOT EXISTS public.offer_countries');
    expect(labhsetuSchemaSql).toContain('public_offers_view');
    expect(labhsetuSchemaSql).toContain('public_categories_view');
    expect(labhsetuSchemaSql).toContain("'free_for_verified_students'");
    expect(labhsetuSchemaSql).toContain("'institution_dependent_access'");
    expect(labhsetuSchemaSql).toContain("'NEEDS_RECHECK'");
    expect(labhsetuSchemaSql).toContain("'region_restriction'");
    expect(labhsetuSeedSql).toContain('import_candidate');
    expect(labhsetuSeedSql).not.toMatch(/'ACTIVE'/);
    expect(labhsetuSeedSql).toContain('false,');
    expect(labhsetuRemediationSql).toContain('import_candidate_v2');
    expect(labhsetuRemediationSql).not.toMatch(/'ACTIVE'/);
    expect(labhsetuRemediationSql).toContain("WHERE slug = 'amazon-prime-youth-india'");
    expect(labhsetuRemediationSql).toContain('INSERT INTO public.offer_countries');
  });
});
