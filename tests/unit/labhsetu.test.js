import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';

globalThis.React = React;

vi.mock('next/navigation', () => ({
  usePathname: () => '/offers/all',
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(''),
}));

import {
  AVAILABILITY_STATUSES,
  STUDO_BRAND,
  STUDO_CATEGORIES,
  OFFER_REPORT_REASONS,
  OFFER_TYPES,
  REVIEW_STATUSES,
} from '@/config/offers.js';
import {
  buildCostAndRenewalSummary,
  formatAvailabilityStatus,
  formatOfferType,
  formatReviewStatus,
} from '@/lib/offers/formatters.js';
import { validateHonestBenefitClaims } from '@/lib/offers/trust.js';
import { canPublishOffer, validateOfferPayload } from '@/lib/offers/validators.js';
import { OfferDetailClient } from '@/components/offers/offer-detail-client.jsx';
import { OffersDirectoryClient } from '@/components/offers/offers-directory-client.jsx';
import { OffersHomeClient } from '@/components/offers/offers-home-client.jsx';

describe('Studo — 15 Categories, Data Model, Trust Labels, India-First & Candidate Inventory', () => {
  it('defines exact 15 categories, 10 offer types, 7 review statuses, and India default', () => {
    expect(STUDO_BRAND.name).toBe('Studo');
    expect(STUDO_BRAND.tagline).toBe('Student benefits, all in one place.');
    expect(STUDO_BRAND.defaultCountry).toBe('IN');
    expect(STUDO_CATEGORIES).toHaveLength(15);
    expect(OFFER_TYPES).toHaveLength(10);
    expect(REVIEW_STATUSES).toEqual([
      'DRAFT',
      'NEEDS_VERIFICATION',
      'SOURCE_CHECKED',
      'ACTIVE',
      'PAUSED',
      'EXPIRED',
      'NEEDS_RECHECK',
    ]);
    expect(AVAILABILITY_STATUSES).toContain('INDIA_AVAILABLE');
    expect(AVAILABILITY_STATUSES).toContain('UNAVAILABLE_IN_INDIA');
    expect(OFFER_REPORT_REASONS).toContain('region_restriction');

    expect(formatOfferType('free_credits')).toBe('Free credits');
    expect(formatOfferType('free_general_plan')).toContain('not student-exclusive');
    expect(formatReviewStatus('ACTIVE')).toBe('Active');
    expect(formatAvailabilityStatus('INDIA_AVAILABLE')).toBe('Available in India');
  });

  it('enforces honest benefit labeling and distinguishes credits, trials, cards, and renewals', () => {
    expect(
      buildCostAndRenewalSummary({
        offer_type: 'free_credits',
        credit_expiry: '12 months from activation',
      }),
    ).toContain('Credit benefit (not cash)');

    expect(
      buildCostAndRenewalSummary({
        offer_type: 'free_trial',
        auto_renewal: true,
        price_after_offer: 199,
        billing_currency: 'INR',
      }),
    ).toContain('Cancellation required before renewal');

    // Blocks "100% free" or "guaranteed" without non-card-gated evidence
    expect(
      validateHonestBenefitClaims({
        name: 'Cloud Pro Trial',
        benefit_details: '100% free student plan',
        offer_type: 'free_trial',
        offer_is_completely_free: false,
        payment_card_required: true,
      }).valid,
    ).toBe(false);

    expect(
      validateHonestBenefitClaims({
        name: 'Discounted IDE',
        benefit_details: 'Guaranteed approval for all users',
        offer_type: 'student_discount',
        offer_is_completely_free: false,
      }).valid,
    ).toBe(false);

    // Rejects offer payload with misleading "free trial + completely free + card required"
    const misleadingOffer = validateOfferPayload({
      slug: 'sample-trial',
      name: 'Sample Trial',
      description: 'Official student trial requiring payment card upfront.',
      brand_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      category_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      benefit_type: 'extended_trial',
      offer_type: 'free_trial',
      offer_is_completely_free: true,
      payment_card_required: true,
      benefit_details: '1 month free trial',
      country_availability: ['IN'],
      eligibility_conditions: 'Valid student ID required.',
      official_source_url: 'https://example.org/students',
      official_claim_url: 'https://example.org/claim',
    });
    expect(misleadingOffer.valid).toBe(false);
  });

  it('enforces Phase 4 server/client publish gate requiring expiry or reason_none and payment documentation', () => {
    const baseValid = {
      verification_status: 'official_source_checked',
      review_status: 'ACTIVE',
      official_source_url: 'https://example.org/edu',
      official_claim_url: 'https://example.org/edu/claim',
      last_checked_at: '2026-12-12T10:00:00Z',
      payment_method_required: false,
      auto_renewal: false,
      expiry_reason_none: 'Ongoing academic program with annual renewal.',
    };

    expect(canPublishOffer(baseValid, 1).allowed).toBe(true);

    // Missing expiry_reason_none when expires_at is null
    expect(
      canPublishOffer({ ...baseValid, expiry_reason_none: '' }, 1).allowed,
    ).toBe(false);

    // Missing renewal_conditions when auto_renewal is true
    expect(
      canPublishOffer({ ...baseValid, auto_renewal: true, renewal_conditions: '' }, 1).allowed,
    ).toBe(false);

    // Expired offer blocked
    expect(
      canPublishOffer({ ...baseValid, expires_at: '2020-01-01T00:00:00Z' }, 1).allowed,
    ).toBe(false);
  });

  it('renders Studo homepage with all 15 categories, India-first directory, and Phase 6 detail fields', () => {
    const homeHtml = renderToStaticMarkup(React.createElement(OffersHomeClient));
    expect(homeHtml).toContain('Studo where students find offers worth claiming.');
    expect(homeHtml).not.toContain('Explore student plans, useful credits and discounts from official providers.');
    for (const cat of STUDO_CATEGORIES) {
      expect(homeHtml.replace(/&amp;/g, '&')).toContain(cat.name);
    }
    expect(homeHtml).not.toContain('LabhSetu');

    const dirHtml = renderToStaticMarkup(React.createElement(OffersDirectoryClient, { mode: 'all' }));
    expect(dirHtml).toContain('Country');
    expect(dirHtml).toContain('Recently checked');
    expect(dirHtml).toContain('Offer type');
    expect(dirHtml).toContain('Eligibility');
    expect(dirHtml).toContain('Verification method');

    const singleRow = {
      id: '11111111-1111-4111-8111-000000000099',
      slug: 'azure-students',
      name: 'Microsoft Azure for Students',
      provider_name: 'Microsoft',
      brand_name: 'Microsoft',
      category_name: 'Cloud & Hosting',
      benefit_type: 'credits',
      offer_type: 'free_credits',
      benefit_details: '$100 Azure credit (12 months; credit only, not cash)',
      full_description: 'Cloud compute & app service credits for students.',
      eligibility_conditions: 'Full-time students aged 18+ at accredited colleges.',
      country_availability: ['GLOBAL', 'IN'],
      is_global: true,
      availability_status: 'INDIA_AVAILABLE',
      student_email_required: true,
      payment_method_required: false,
      payment_card_required: false,
      auto_renewal: false,
      credit_expiry: '12 months from activation',
      expiry_reason_none: 'Ongoing annual academic program.',
      official_source_url: 'https://azure.microsoft.com/en-us/free/students/',
      official_claim_url: 'https://azure.microsoft.com/en-us/free/students/',
      verification_status: 'official_source_checked',
      last_checked_at: '2026-12-12T10:00:00Z',
    };

    const detailHtml = renderToStaticMarkup(
      React.createElement(OfferDetailClient, {
        injectedSlug: 'azure-students',
        initialRecord: {
          offer: singleRow,
          sources: [],
          verifications: [],
          institutions: [],
        },
      }),
    );

    expect(detailHtml).toContain('Continue to official offer');
    expect(detailHtml).toContain('Available in India');
    expect(detailHtml).toContain('Credit benefit');
    expect(detailHtml).toContain('Providers handle student verification and redemption directly. Studo does not issue offers or guarantee approval.');
    expect(detailHtml).not.toContain('LabhSetu');
  });

  it('validates historical student-offer migrations 0006 and 0007 preserve unpublished candidate invariant and real SQL view counts', () => {
    const schemaSql = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/20261212134240_0006_labhsetu_schema_and_categories.sql'),
      'utf8',
    );
    const seedSql = [
      'supabase/migrations/20261212134805_0007a_brands_and_proc.sql',
      'supabase/migrations/20261212140228_0007b_seed_candidate_offers.sql',
    ]
      .map((rel) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8'))
      .join('\n')
      .replace(/\r\n/g, '\n');

    for (const cat of STUDO_CATEGORIES) {
      expect(schemaSql).toContain(`'${cat.slug}'`);
    }
    expect(schemaSql).toContain('CREATE OR REPLACE VIEW public.public_categories_view');
    expect(schemaSql).toContain("WHERE o.review_status = 'ACTIVE'");
    expect(schemaSql).toContain('AND o.is_published = true');

    // Ensure seeded candidates never publish themselves directly
    expect(seedSql).toContain("'draft',\n      false,");
    expect(seedSql).not.toContain("'ACTIVE'");
    expect(seedSql).toContain('github-copilot-student');
    expect(seedSql).toContain('apple-music-tv-student-india');
    expect(seedSql).toContain('indigo-student-fare-india');

    const remediationSql = [
      'supabase/migrations/20261212140305_0008a_brands_and_remediation.sql',
      'supabase/migrations/20261212140445_0008b_proc_import_v2.sql',
      'supabase/migrations/20261212140604_0008c_seed_v2_and_countries.sql',
    ]
      .map((rel) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8'))
      .join('\n');
    expect(remediationSql).not.toContain("'ACTIVE'");
    expect(remediationSql).toContain("review_status = 'EXPIRED'");
    expect(remediationSql).toContain('spotify-student-india');
    expect(remediationSql).toContain('youtube-premium-student-india');
    expect(remediationSql).toContain('adobe-creative-cloud-india');
    expect(remediationSql).toContain('clerk-student-pack');
    expect(remediationSql).toContain('craft-education');
    expect(remediationSql).toContain('altair-student-edition');
    expect(remediationSql).toContain('solidworks-design-standard-student');
    expect(remediationSql).toContain('nvidia-open-course-materials');
    expect(remediationSql).toContain('tinkercad-free');
    expect(remediationSql).toContain('2026-12-31T23:59:59Z');
    expect(remediationSql).toContain('399.00');
    expect(remediationSql).toContain('180');
    expect(remediationSql).toContain('INSERT INTO public.offer_countries');

    const slugs7 = [...seedSql.matchAll(/CALL import_candidate\('([^']+)'/g)].map((m) => m[1]);
    const slugs8 = [...remediationSql.matchAll(/CALL import_candidate_v2\(\s*'([^']+)'/g)].map(
      (m) => m[1],
    );
    const overlap = slugs7.filter((slug) => slugs8.includes(slug));
    expect(slugs7.length).toBe(99);
    expect(slugs8.length).toBe(55);
    expect(new Set([...slugs7, ...slugs8]).size).toBe(slugs7.length + slugs8.length);
    expect(overlap).toEqual([]);
  });
});
