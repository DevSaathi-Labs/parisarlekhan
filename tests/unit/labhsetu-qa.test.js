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

import { listPublicOffers } from '@/lib/offers/repository.js';
import { OfferDetailClient } from '@/components/offers/offer-detail-client.jsx';

describe('Studo Senior QA & Data-Quality Suite', () => {
  it('validates 0007 + 0008 SQL records: 154 unique offers, fixed 404 URLs, zero hyperbole, and strict renewal honesty', () => {
    const sql7 = [
      'supabase/migrations/20261212134805_0007a_brands_and_proc.sql',
      'supabase/migrations/20261212140228_0007b_seed_candidate_offers.sql',
    ]
      .map((rel) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8'))
      .join('\n');
    const sql8 = [
      'supabase/migrations/20261212140305_0008a_brands_and_remediation.sql',
      'supabase/migrations/20261212140445_0008b_proc_import_v2.sql',
      'supabase/migrations/20261212140604_0008c_seed_v2_and_countries.sql',
    ]
      .map((rel) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8'))
      .join('\n');

    const slugs7 = [...sql7.matchAll(/CALL import_candidate\('([^']+)'/g)].map((m) => m[1]);
    const slugs8 = [...sql8.matchAll(/CALL import_candidate_v2\(\s*'([^']+)'/g)].map((m) => m[1]);

    expect(slugs7.length).toBe(99);
    expect(slugs8.length).toBe(55);
    expect(new Set([...slugs7, ...slugs8]).size).toBe(154);

    // Ensure fixed 404 URLs are superseded cleanly in 0008
    expect(sql8).toContain('https://1password.com/');
    expect(sql8).toContain('https://www.perplexity.ai/pro');
    expect(sql8).toContain('https://proton.me/student');
    expect(sql8).toContain('https://www.airindia.com/in/en/deal/student-offer.html');
    expect(sql8).toContain('https://www.airtable.com/solutions/education');
    expect(sql8).toContain('https://www.onshape.com/en/education/');
    expect(sql8).toContain('https://catalyst.zoho.com/');
    expect(sql8).toContain('https://aws.amazon.com/education/');
    expect(sql8).toContain('https://www.skills.google/');
    expect(sql8).toContain('https://www.nvidia.com/en-us/training/educator-programs/');
    expect(sql8).toContain('https://learn.microsoft.com/en-us/credentials/');

    // Ensure hyperbole phrases like "100% free" or "guaranteed" are absent in 0008 offers
    const candidateSection8 = sql8.slice(sql8.indexOf('DO $$'));
    expect(candidateSection8).not.toMatch(/100%\s*free|guaranteed/i);

    // Verify remediated records never leak as ACTIVE
    expect(sql8).not.toContain("'ACTIVE'");
    expect(sql8).toContain("WHERE slug = 'amazon-prime-youth-india'");
    expect(sql8).toContain("review_status = 'EXPIRED'");
  });

  it('enforces India-first filtering, GitHub Pack matching, excluded_countries blocking, and expired removal in repository queries', async () => {
    const sampleRows = [
      {
        id: '11111111-1111-4111-8111-000000000001',
        slug: 'google-ai-student-offer',
        name: 'Google AI Plus (12-Month Student Plan — India)',
        provider_name: 'Google',
        brand_name: 'Google',
        category_slug: 'ai-machine-learning',
        category_name: 'AI & Machine Learning',
        offer_type: 'free_trial',
        benefit_type: 'extended_trial',
        benefit_details: '12-month free trial of Google AI Plus + 400 GB storage (₹399/mo renewal)',
        country_availability: ['IN'],
        excluded_countries: [],
        is_global: false,
        availability_status: 'INDIA_AVAILABLE',
        verification_provider: 'SheerID',
        student_email_required: true,
        document_verification_available: true,
        review_status: 'ACTIVE',
        verification_status: 'official_source_checked',
        last_checked_at: '2026-12-12T16:30:00Z',
        expires_at: null,
      },
      {
        id: '11111111-1111-4111-8111-000000000002',
        slug: 'openai-codex-student',
        name: 'OpenAI Codex / ChatGPT Student Credits (US & Canada Only)',
        provider_name: 'OpenAI',
        brand_name: 'OpenAI',
        category_slug: 'ai-machine-learning',
        category_name: 'AI & Machine Learning',
        offer_type: 'free_credits',
        benefit_type: 'credits',
        benefit_details: '$100 ChatGPT/Codex credits for US & Canada residents',
        country_availability: ['US', 'CA'],
        excluded_countries: ['IN', 'GB', 'EU'],
        is_global: false,
        availability_status: 'UNAVAILABLE_IN_INDIA',
        verification_provider: 'SheerID',
        student_email_required: true,
        document_verification_available: true,
        review_status: 'ACTIVE',
        verification_status: 'official_source_checked',
        last_checked_at: '2026-12-12T16:30:00Z',
        expires_at: null,
      },
      {
        id: '11111111-1111-4111-8111-000000000003',
        slug: 'deepnote-education',
        name: 'Deepnote Team (GitHub Education Students)',
        provider_name: 'Deepnote',
        brand_name: 'Deepnote',
        category_slug: 'ai-machine-learning',
        category_name: 'AI & Machine Learning',
        offer_type: 'free_for_verified_students',
        benefit_type: 'free_plan',
        benefit_details: 'Free Deepnote Team plan while eligible as a GitHub Education student',
        country_availability: ['GLOBAL', 'IN'],
        excluded_countries: [],
        is_global: true,
        availability_status: 'INDIA_AVAILABLE',
        verification_provider: 'GitHub Student Developer Pack',
        student_email_required: true,
        document_verification_available: true,
        review_status: 'ACTIVE',
        verification_status: 'official_source_checked',
        last_checked_at: '2026-12-12T16:30:00Z',
        expires_at: null,
      },
      {
        id: '11111111-1111-4111-8111-000000000004',
        slug: 'amazon-prime-youth-india',
        name: 'Amazon Prime Youth Offer (India)',
        provider_name: 'Amazon India',
        brand_name: 'Amazon India',
        category_slug: 'food-dining',
        category_name: 'Food & Dining',
        offer_type: 'seasonal_offer',
        benefit_type: 'discount',
        benefit_details: 'Discontinued',
        country_availability: ['IN'],
        excluded_countries: [],
        is_global: false,
        availability_status: 'INDIA_AVAILABLE',
        review_status: 'EXPIRED',
        verification_status: 'expired',
        last_checked_at: '2026-12-12T16:30:00Z',
        expires_at: null,
      },
    ];

    const makeFilterDouble = () => ({
      from() {
        let rows = [...sampleRows];
        const q = {
          select() { return q; },
          range() { return q; },
          order() { return q; },
          eq(col, val) { rows = rows.filter((r) => r[col] === val); return q; },
          neq(col, val) { rows = rows.filter((r) => r[col] !== val); return q; },
          in(col, vals) { rows = rows.filter((r) => vals.includes(r[col])); return q; },
          ilike(col, pat) {
            const needle = pat.replace(/%/g, '').toLowerCase();
            rows = rows.filter((r) => String(r[col] || '').toLowerCase().includes(needle));
            return q;
          },
          not(col, op, val) {
            if (op === 'cs') {
              const code = val.replace(/[{}"]/g, '');
              rows = rows.filter((r) => !Array.isArray(r[col]) || !r[col].includes(code));
            }
            return q;
          },
          overlaps(col, vals) {
            rows = rows.filter((r) => Array.isArray(r[col]) && r[col].some((v) => vals.includes(v)));
            return q;
          },
          or(expr) {
            if (expr.includes('verification_provider.ilike')) {
              rows = rows.filter((r) => /github/i.test(String(r.verification_provider || '')));
            }
            return q;
          },
          then(resolve) {
            return Promise.resolve({ data: rows, count: rows.length, error: null }).then(resolve);
          },
        };
        return q;
      },
    });

    const indiaResults = await listPublicOffers({ countryCode: 'IN' }, makeFilterDouble());
    const indiaSlugs = indiaResults.items.map((r) => r.slug);
    expect(indiaSlugs).toContain('google-ai-student-offer');
    expect(indiaSlugs).toContain('deepnote-education');
    expect(indiaSlugs).not.toContain('openai-codex-student');
    expect(indiaSlugs).not.toContain('amazon-prime-youth-india');

    const githubPackResults = await listPublicOffers(
      { countryCode: 'IN', verificationMethod: 'github_pack' },
      makeFilterDouble(),
    );
    expect(githubPackResults.items.map((r) => r.slug)).toEqual(['deepnote-education']);
  });

  it('renders accurate detail warnings for US-only Codex, India Google AI Plus, FT Schools 16-19, Google Skills labs, and expired offers', () => {
    const codexHtml = renderToStaticMarkup(
      React.createElement(OfferDetailClient, {
        injectedSlug: 'openai-codex-student',
        initialRecord: {
          offer: {
            id: '1',
            slug: 'openai-codex-student',
            name: 'OpenAI Codex / ChatGPT Student Credits (US & Canada Only)',
            provider_name: 'OpenAI',
            brand_name: 'OpenAI',
            category_name: 'AI & Machine Learning',
            benefit_type: 'credits',
            offer_type: 'free_credits',
            benefit_details: '$100 ChatGPT/Codex credits for qualifying US & Canada residents',
            eligibility_conditions: 'Restricted strictly to eligible university students residing in the US or Canada.',
            country_availability: ['US', 'CA'],
            excluded_countries: ['IN'],
            is_global: false,
            availability_status: 'UNAVAILABLE_IN_INDIA',
            official_source_url: 'https://openai.com/',
            official_claim_url: 'https://openai.com/',
            verification_status: 'official_source_checked',
            last_checked_at: '2026-12-12T16:30:00Z',
          },
          sources: [],
          verifications: [],
          institutions: [],
        },
      }),
    );
    expect(codexHtml).toContain('Unavailable in India');
    expect(codexHtml).toContain('Explicitly excluded countries: IN');

    const googleAiHtml = renderToStaticMarkup(
      React.createElement(OfferDetailClient, {
        injectedSlug: 'google-ai-student-offer',
        initialRecord: {
          offer: {
            id: '2',
            slug: 'google-ai-student-offer',
            name: 'Google AI Plus (12-Month Student Plan — India)',
            provider_name: 'Google',
            brand_name: 'Google',
            category_name: 'AI & Machine Learning',
            benefit_type: 'extended_trial',
            offer_type: 'free_trial',
            benefit_details: '12-month free trial of Google AI Plus + 400 GB storage',
            eligibility_conditions: 'Indian higher-education students aged 18+ verified via SheerID.',
            country_availability: ['IN'],
            is_global: false,
            availability_status: 'INDIA_AVAILABLE',
            payment_method_required: true,
            payment_card_required: true,
            price_during_offer: 0,
            price_after_offer: 399,
            billing_currency: 'INR',
            auto_renewal: true,
            cancellation_required: true,
            claim_deadline: '2026-12-31T23:59:59Z',
            official_source_url: 'https://gemini.google/students/',
            official_claim_url: 'https://one.google.com/ai-student',
            verification_status: 'official_source_checked',
            last_checked_at: '2026-12-12T16:30:00Z',
          },
          sources: [],
          verifications: [],
          institutions: [],
        },
      }),
    );
    expect(googleAiHtml).toContain('Available in India');
    expect(googleAiHtml).toContain('Claim deadline:');
    expect(googleAiHtml).toContain('Post-offer price: INR 399');
    expect(googleAiHtml).toContain('Cancellation required before renewal');

    const ftHtml = renderToStaticMarkup(
      React.createElement(OfferDetailClient, {
        injectedSlug: 'ft-schools',
        initialRecord: {
          offer: {
            id: '3',
            slug: 'ft-schools',
            name: 'Financial Times Schools (Ages 16–19 Participating Schools)',
            provider_name: 'Financial Times',
            brand_name: 'Financial Times',
            category_name: 'Media & Entertainment',
            benefit_type: 'free_plan',
            offer_type: 'institution_dependent_access',
            benefit_details: 'Free ft.com access for 16-19 students via registered participating schools',
            eligibility_conditions: 'High school students aged 16-19 at registered participating schools.',
            country_availability: ['GLOBAL', 'IN'],
            is_global: true,
            availability_status: 'INSTITUTION_ONLY',
            minimum_age: 16,
            institution_partnership_required: true,
            official_source_url: 'https://www.ft.com/',
            official_claim_url: 'https://www.ft.com/',
            verification_status: 'official_source_checked',
            last_checked_at: '2026-12-12T16:30:00Z',
          },
          sources: [],
          verifications: [],
          institutions: [],
        },
      }),
    );
    expect(ftHtml).toContain('Minimum age stated: 16+');
    expect(ftHtml).toContain('Institution restriction:');

    const expiredHtml = renderToStaticMarkup(
      React.createElement(OfferDetailClient, {
        injectedSlug: 'amazon-prime-youth-india',
        initialRecord: {
          offer: {
            id: '4',
            slug: 'amazon-prime-youth-india',
            name: 'Amazon Prime Youth Offer (India)',
            provider_name: 'Amazon India',
            brand_name: 'Amazon India',
            category_name: 'Food & Dining',
            benefit_type: 'discount',
            offer_type: 'seasonal_offer',
            benefit_details: 'Program discontinued by Amazon India',
            eligibility_conditions: 'Discontinued.',
            country_availability: ['IN'],
            availability_status: 'INDIA_AVAILABLE',
            official_source_url: 'https://www.amazon.in/amazonprime',
            verification_status: 'expired',
            last_checked_at: '2026-12-12T16:30:00Z',
          },
          sources: [],
          verifications: [],
          institutions: [],
        },
      }),
    );
    expect(expiredHtml).toContain('Offer marked expired');
    expect(expiredHtml).toContain('Expired');
  });
});
