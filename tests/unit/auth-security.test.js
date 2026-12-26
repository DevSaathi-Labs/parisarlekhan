import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  OfferAuthorizationError,
  adminCreateBrand,
  adminCreateOffer,
  adminListOffers,
  adminResolveReport,
  adminSetOfferPublicationStatus,
} from '@/lib/offers/repository.js';
import { inspectJwtRoleClaim, readPublicSupabaseConfig } from '@/lib/supabase/client.js';

function makeAuthDouble({ user = null, roleRow = null } = {}) {
  return {
    auth: {
      async getUser() {
        return { data: { user }, error: null };
      },
    },
    from(table) {
      if (table === 'admin_roles') {
        return {
          select() { return this; },
          eq() { return this; },
          async maybeSingle() {
            return { data: roleRow, error: null };
          },
        };
      }
      throw new Error(`Unexpected direct table access to "${table}"`);
    },
    functions: {
      async invoke() {
        throw new Error('Edge function must not be invoked when unauthorized');
      },
    },
  };
}

describe('Phase 3 — Authentication, Authorization, IDOR & Token Security', () => {
  it('denies unauthenticated access to all protected admin operations', async () => {
    const anonClient = makeAuthDouble({ user: null, roleRow: null });

    await expect(adminListOffers({}, anonClient)).rejects.toThrow(OfferAuthorizationError);
    await expect(
      adminCreateBrand({ name: 'Acme', slug: 'acme', official_website_url: 'https://acme.example' }, anonClient),
    ).rejects.toThrow(OfferAuthorizationError);
    await expect(
      adminCreateOffer({ slug: 'x', name: 'X', description: 'Desc', brand_id: '11111111-1111-4111-8111-000000000001', category_id: '11111111-1111-4111-8111-000000000002', benefit_type: 'discount', official_source_url: 'https://acme.example' }, anonClient),
    ).rejects.toThrow(OfferAuthorizationError);
    await expect(
      adminSetOfferPublicationStatus('11111111-1111-4111-8111-000000000001', 'published', anonClient),
    ).rejects.toThrow(OfferAuthorizationError);
    await expect(
      adminResolveReport('11111111-1111-4111-8111-000000000001', { triage_status: 'resolved' }, anonClient),
    ).rejects.toThrow(OfferAuthorizationError);
  });

  it('denies non-admin authenticated users and inactive admin accounts (IDOR / access control)', async () => {
    const regularUserClient = makeAuthDouble({
      user: { id: 'user-regular-1' },
      roleRow: null,
    });
    const inactiveAdminClient = makeAuthDouble({
      user: { id: 'user-inactive-1' },
      roleRow: { user_id: 'user-inactive-1', role: 'super_admin', is_active: false },
    });

    await expect(adminListOffers({}, regularUserClient)).rejects.toThrow(OfferAuthorizationError);
    await expect(adminListOffers({}, inactiveAdminClient)).rejects.toThrow(OfferAuthorizationError);
  });

  it('blocks privilege escalation from reviewer role to editor-only actions', async () => {
    const reviewerClient = makeAuthDouble({
      user: { id: 'user-reviewer-1' },
      roleRow: { user_id: 'user-reviewer-1', role: 'reviewer', is_active: true },
    });

    await expect(
      adminCreateBrand({ name: 'Acme', slug: 'acme', official_website_url: 'https://acme.example' }, reviewerClient),
    ).rejects.toThrow(OfferAuthorizationError);
    await expect(
      adminCreateOffer({ slug: 'x', name: 'X', description: 'Desc', brand_id: '11111111-1111-4111-8111-000000000001', category_id: '11111111-1111-4111-8111-000000000002', benefit_type: 'discount', official_source_url: 'https://acme.example' }, reviewerClient),
    ).rejects.toThrow(OfferAuthorizationError);
    await expect(
      adminSetOfferPublicationStatus('11111111-1111-4111-8111-000000000001', 'published', reviewerClient),
    ).rejects.toThrow(OfferAuthorizationError);
  });

  it('rejects service_role, sb_secret_, and malformed/alg=none tokens in frontend config', () => {
    const serviceRoleJwt = [
      Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url'),
      Buffer.from('{"role":"service_role"}').toString('base64url'),
      'sig',
    ].join('.');
    const algNoneJwt = [
      Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url'),
      Buffer.from('{"role":"service_role"}').toString('base64url'),
      '',
    ].join('.');

    expect(inspectJwtRoleClaim(serviceRoleJwt)).toBe('service_role');
    expect(inspectJwtRoleClaim(algNoneJwt)).toBe('service_role');
    expect(
      readPublicSupabaseConfig({ url: 'https://example.supabase.co', anonKey: serviceRoleJwt }).configured,
    ).toBe(false);
    expect(
      readPublicSupabaseConfig({ url: 'https://example.supabase.co', anonKey: 'sb_secret_test123' }).configured,
    ).toBe(false);
  });

  it('enforces RLS on every Postgres table and prevents mass assignment in admin-offers Edge Function', () => {
    const migrationsDir = path.resolve(process.cwd(), 'supabase/migrations');
    const allSql = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8'))
      .join('\n');

    const createdTables = [...allSql.matchAll(/CREATE TABLE IF NOT EXISTS public\.([a-z0-9_]+)/gi)].map(
      (m) => m[1],
    );
    expect(createdTables.length).toBeGreaterThanOrEqual(11);
    for (const table of createdTables) {
      expect(allSql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
    }

    const adminOffersEdge = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/admin-offers/index.ts'),
      'utf8',
    );
    expect(adminOffersEdge).not.toMatch(/\.\.\.body\b|\.\.\.payload\b/);
    expect(adminOffersEdge).toContain('requireServerAdmin');
  });
});
