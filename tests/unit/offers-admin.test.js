import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';

globalThis.React = React;

import {
  canPublishOffer,
  canTransitionVerificationStatus,
  validateVerificationLogPayload,
} from '@/lib/offers/validators.js';
import {
  OfferAuthorizationError,
  adminCreateOffer,
  adminRecordVerification,
  adminSetOfferPublicationStatus,
} from '@/lib/offers/repository.js';
import { AdminAuthGate } from '@/components/offers/admin/admin-auth-gate.jsx';
import { AdminOfferForm } from '@/components/offers/admin/admin-offer-form.jsx';
import { AdminVerificationPanel } from '@/components/offers/admin/admin-verification-panel.jsx';
import { AdminOffersDashboard } from '@/components/offers/admin/admin-offers-dashboard.jsx';
import AdminOffersPage, { metadata as adminMetadata } from '@/app/admin/offers/page.jsx';

describe('Phase 3 — Secure Admin Dashboard & Verification Workflow', () => {
  it('enforces controlled verification transitions and blocks premature publication', () => {
    // Unconfirmed offers cannot jump directly to recently_rechecked
    expect(canTransitionVerificationStatus('unconfirmed', 'official_source_checked')).toBe(true);
    expect(canTransitionVerificationStatus('unconfirmed', 'recently_rechecked')).toBe(false);
    expect(canTransitionVerificationStatus('official_source_checked', 'eligibility_checked')).toBe(true);
    expect(canTransitionVerificationStatus('eligibility_checked', 'recently_rechecked')).toBe(true);
    expect(canTransitionVerificationStatus('needs_review', 'official_source_checked')).toBe(true);
    expect(canTransitionVerificationStatus('expired', 'archived')).toBe(true);

    // URL alone without verified status cannot be published
    expect(
      canPublishOffer({
        verification_status: 'unconfirmed',
        official_source_url: 'https://example.org/students',
      }).allowed,
    ).toBe(false);

    // Verified status with missing source evidence count cannot be published
    expect(
      canPublishOffer(
        {
          verification_status: 'official_source_checked',
          official_source_url: 'https://example.org/students',
          last_checked_at: '2026-12-12T10:00:00Z',
        },
        0,
      ).allowed,
    ).toBe(false);

    // Verified status with last_checked_at and at least one official source entry can be published
    expect(
      canPublishOffer(
        {
          verification_status: 'official_source_checked',
          official_source_url: 'https://example.org/students',
          last_checked_at: '2026-12-12T10:00:00Z',
        },
        1,
      ).allowed,
    ).toBe(true);

    // Missing required verification fields are rejected
    const incompleteCheck = validateVerificationLogPayload({
      offer_id: '11111111-1111-4111-8111-000000000001',
      new_status: 'official_source_checked',
      official_source_url: 'https://example.org/students',
    });
    expect(incompleteCheck.valid).toBe(false);
  });

  it('rejects unauthenticated or non-admin calls to privileged repository operations', async () => {
    const anonDouble = {
      auth: { async getUser() { return { data: { user: null }, error: null }; } },
      from() { throw new Error('Should not query table directly for unauthenticated user'); },
      functions: { async invoke() { throw new Error('Should not invoke edge function when logged out'); } },
    };

    await expect(
      adminCreateOffer(
        {
          slug: 'sample-offer',
          name: 'Sample Offer',
          description: 'Official student plan.',
          brand_id: '11111111-1111-4111-8111-000000000001',
          category_id: '11111111-1111-4111-8111-000000000002',
          benefit_type: 'free_plan',
          benefit_details: 'Pro tier',
          country_availability: ['GLOBAL'],
          eligibility_conditions: 'University ID required.',
          official_source_url: 'https://example.org/edu',
          official_claim_url: 'https://example.org/claim',
        },
        anonDouble,
      ),
    ).rejects.toThrow(OfferAuthorizationError);

    const nonAdminDouble = {
      auth: { async getUser() { return { data: { user: { id: '22222222-2222-4222-8222-000000000002' } }, error: null }; } },
      from() {
        const builder = {
          select() { return builder; },
          eq() { return builder; },
          async maybeSingle() { return { data: null, error: null }; },
        };
        return builder;
      },
      functions: { async invoke() { throw new Error('Should not invoke edge function'); } },
    };

    await expect(
      adminRecordVerification(
        {
          offer_id: '11111111-1111-4111-8111-000000000001',
          new_status: 'official_source_checked',
          official_source_url: 'https://example.org/edu',
          source_type: 'official_offer_page',
          what_was_checked: 'Checked official terms.',
          eligibility_conditions: 'Student status required.',
          country_availability: ['IN'],
          check_findings: {
            source_page_exists: true,
            offer_described_on_source: true,
            claim_url_working: true,
            eligibility_changed: false,
            countries_changed: false,
            expiry_passed: false,
            offer_withdrawn: false,
          },
          notes: 'Checked page.',
        },
        nonAdminDouble,
      ),
    ).rejects.toThrow(OfferAuthorizationError);

    await expect(
      adminSetOfferPublicationStatus(
        '11111111-1111-4111-8111-000000000001',
        'published',
        nonAdminDouble,
      ),
    ).rejects.toThrow(OfferAuthorizationError);
  });

  it('sets noindex robots metadata on admin route and renders fail-closed UI shells', () => {
    expect(adminMetadata.robots).toEqual({ index: false, follow: false });

    const pageHtml = renderToStaticMarkup(React.createElement(AdminOffersPage));
    const dashboardHtml = renderToStaticMarkup(React.createElement(AdminOffersDashboard));
    expect(pageHtml).toContain('Verifying session');
    expect(pageHtml).not.toContain('Student Offers Admin Console');
    expect(dashboardHtml).toContain('Verifying session');
    expect(dashboardHtml).not.toContain('Student Offers Admin Console');

    const gateHtml = renderToStaticMarkup(
      React.createElement(AdminAuthGate, null, () => React.createElement('div', null, 'Secret')),
    );
    expect(gateHtml).not.toContain('Secret');

    const formHtml = renderToStaticMarkup(
      React.createElement(AdminOfferForm, {
        brands: [{ id: 'b1', name: 'Acme' }],
        categories: [{ id: 'c1', name: 'Developer Tools' }],
      }),
    );
    expect(formHtml).toContain('Create draft student offer');
    expect(formHtml).toContain('Official source URL');
    expect(formHtml).toContain('Official claim URL');

    const verifyHtml = renderToStaticMarkup(
      React.createElement(AdminVerificationPanel, {
        offer: {
          id: '11111111-1111-4111-8111-000000000001',
          name: 'Acme Student Plan',
          verification_status: 'unconfirmed',
          official_source_url: 'https://example.org/edu',
          eligibility_conditions: 'Student email verification',
          country_availability: ['GLOBAL'],
        },
        reviewerEmail: 'reviewer@devsaathilabs.com',
      }),
    );
    expect(verifyHtml).toContain('Verification workflow');
    expect(verifyHtml).toContain('What was checked');
    expect(verifyHtml).toContain('Evidence notes');
    expect(verifyHtml).toContain('Last checked:');
  });

  it('enforces Edge Function server security controls and reduced-motion styles', () => {
    const edgeFn = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/admin-offers/index.ts'),
      'utf8',
    );
    expect(edgeFn).toContain('MAX_ADMIN_WRITES_PER_MINUTE');
    expect(edgeFn).toContain('admin_audit_logs');
    expect(edgeFn).toContain("verification_status: 'unconfirmed'");
    expect(edgeFn).toContain("publication_status: 'draft'");
    expect(edgeFn).toContain('requireServerAdmin');

    const css = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/offers/admin/admin-offers.module.css'),
      'utf8',
    );
    expect(css).toContain('prefers-reduced-motion: reduce');
  });
});
