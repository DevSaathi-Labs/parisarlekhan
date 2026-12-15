import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';

globalThis.React = React;

vi.mock('next/navigation', () => ({
  usePathname: () => '/offers/detail',
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams('slug=acme-student-plan'),
}));

import {
  computeTextFingerprint,
  evaluateAutomatedRecheckSignals,
  validateOfficialSourceTrust,
  validateStructuredVerificationChecklist,
} from '@/lib/offers/trust.js';
import { getVerificationDisplay } from '@/lib/offers/formatters.js';
import {
  canPublishOffer,
  validateOfferPayload,
  validateVerificationLogPayload,
} from '@/lib/offers/validators.js';
import { OfferCard } from '@/components/offers/offer-card.jsx';
import { OfferStatusBadge } from '@/components/offers/offer-status-badge.jsx';

describe('Phase 4 — Offer Trust, Source Verification & Scheduled Recheck', () => {
  const validFindings = {
    source_page_exists: true,
    offer_described_on_source: true,
    claim_url_working: true,
    eligibility_changed: false,
    countries_changed: false,
    expiry_passed: false,
    offer_withdrawn: false,
  };

  it('rejects ordinary blogs, coupon aggregators, shorteners, and social reposts as official proof', () => {
    const untrustedUrls = [
      'https://www.retailmenot.com/view/acme.com',
      'https://reddit.com/r/students/comments/123/free-plan',
      'https://medium.com/@deals/best-student-software',
      'https://x.com/dealhunter/status/12345',
      'https://www.youtube.com/watch?v=abc123',
      'https://bit.ly/student-deal',
      'https://joinhoney.com/shop/acme',
    ];

    for (const url of untrustedUrls) {
      const trust = validateOfficialSourceTrust({
        sourceUrl: url,
        sourceType: 'official_offer_page',
        evidenceNote: 'Found online',
      });
      expect(trust.trusted).toBe(false);
      expect(trust.classification).toBe('untrusted_aggregator_or_social');
    }

    // Off-domain authorized_partner requires documentation notes
    const undocumentedPartner = validateOfficialSourceTrust({
      sourceUrl: 'https://partner.sheerid.example.org/acme',
      sourceType: 'authorized_partner',
      evidenceNote: 'link',
      brandWebsiteUrl: 'https://acme.example.org',
    });
    expect(undocumentedPartner.trusted).toBe(false);

    const documentedPartner = validateOfficialSourceTrust({
      sourceUrl: 'https://partner.sheerid.example.org/acme',
      sourceType: 'authorized_partner',
      evidenceNote: 'Official academic verification partner linked from acme.example.org/education.',
      brandWebsiteUrl: 'https://acme.example.org',
    });
    expect(documentedPartner.trusted).toBe(true);
    expect(documentedPartner.classification).toBe('authorized_partner');

    // Offer creation payload rejects aggregator official_source_url
    const badOffer = validateOfferPayload({
      slug: 'acme-student-tier',
      name: 'Acme Student Tier',
      description: 'Official student plan verified directly from provider documentation.',
      brand_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      category_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      benefit_type: 'free_plan',
      benefit_details: 'Pro tier',
      country_availability: ['GLOBAL'],
      eligibility_conditions: 'Valid university email required.',
      official_source_url: 'https://retailmenot.com/acme-student',
      official_claim_url: 'https://acme.example.org/claim',
    });
    expect(badOffer.valid).toBe(false);
  });

  it('blocks verification approval on broken claim URLs, missing sources, expiry, withdrawal, or unreviewed changes', () => {
    expect(
      validateStructuredVerificationChecklist(
        { ...validFindings, claim_url_working: false },
        'official_source_checked',
      ).valid,
    ).toBe(false);

    expect(
      validateStructuredVerificationChecklist(
        { ...validFindings, source_page_exists: false },
        'eligibility_checked',
      ).valid,
    ).toBe(false);

    expect(
      validateStructuredVerificationChecklist(
        { ...validFindings, offer_withdrawn: true },
        'official_source_checked',
      ).valid,
    ).toBe(false);

    expect(
      validateStructuredVerificationChecklist(
        { ...validFindings, expiry_passed: true },
        'recently_rechecked',
      ).valid,
    ).toBe(false);

    expect(
      validateStructuredVerificationChecklist(
        { ...validFindings, eligibility_changed: true },
        'recently_rechecked',
      ).valid,
    ).toBe(false);

    // Flagging needs_review or expired IS allowed when defects exist
    expect(
      validateStructuredVerificationChecklist(
        { ...validFindings, claim_url_working: false, offer_described_on_source: false },
        'needs_review',
      ).valid,
    ).toBe(true);

    expect(
      validateStructuredVerificationChecklist(
        { ...validFindings, expiry_passed: true },
        'expired',
      ).valid,
    ).toBe(true);

    // Manual approval after resolving flagged review -> verified transitions succeed
    const manualReapproval = validateVerificationLogPayload({
      offer_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      previous_status: 'needs_review',
      new_status: 'eligibility_checked',
      official_source_url: 'https://acme.example.org/students',
      source_type: 'official_offer_page',
      what_was_checked: 'Human re-verified updated eligibility and working claim portal.',
      eligibility_conditions: 'Enrolled university students aged 18+ with campus ID.',
      country_availability: ['IN', 'US'],
      check_findings: validFindings,
      notes: 'Manually verified restored official claim link and updated terms.',
    });
    expect(manualReapproval.valid).toBe(true);
  });

  it('flags expired, broken, changed, withdrawn, or gated offers conservatively without ever auto-verifying', () => {
    const now = new Date('2026-12-12T12:00:00Z');
    const baselineBody = '<html><body><h1>Student Plan</h1><p>Free Pro access for university students.</p></body></html>';
    const baselineHash = computeTextFingerprint(baselineBody);

    // 1. Healthy HTTP 200 unchanged response STILL never auto-verifies
    const healthyRes = evaluateAutomatedRecheckSignals({
      offer: { expires_at: null, source_content_hash: baselineHash },
      sourceProbe: { status: 200, bodyText: baselineBody },
      claimProbe: { status: 200, bodyText: 'Apply with .edu email' },
      now,
    });
    expect(healthyRes.nextVerificationStatus).toBeNull();
    expect(healthyRes.outcome).toBe('unchanged_signal');
    expect(healthyRes.requiresHumanReview).toBe(false);

    // 2. Passed expiry -> expired
    const expiredRes = evaluateAutomatedRecheckSignals({
      offer: { expires_at: '2026-12-01T00:00:00Z', source_content_hash: baselineHash },
      sourceProbe: { status: 200, bodyText: baselineBody },
      claimProbe: { status: 200, bodyText: 'OK' },
      now,
    });
    expect(expiredRes.nextVerificationStatus).toBe('expired');
    expect(expiredRes.outcome).toBe('flagged_expired');

    // 3. Broken claim URL (404) -> needs_review
    const brokenClaim = evaluateAutomatedRecheckSignals({
      offer: { expires_at: null, source_content_hash: baselineHash },
      sourceProbe: { status: 200, bodyText: baselineBody },
      claimProbe: { status: 404, bodyText: 'Not Found' },
      now,
    });
    expect(brokenClaim.nextVerificationStatus).toBe('needs_review');
    expect(brokenClaim.outcome).toBe('flagged_claim_broken');

    // 4. Changed source page content -> needs_review
    const driftedSource = evaluateAutomatedRecheckSignals({
      offer: { expires_at: null, source_content_hash: baselineHash },
      sourceProbe: {
        status: 200,
        bodyText: '<html><body><h1>Student Plan</h1><p>Updated pricing: 20% off only.</p></body></html>',
      },
      claimProbe: { status: 200, bodyText: 'OK' },
      now,
    });
    expect(driftedSource.nextVerificationStatus).toBe('needs_review');
    expect(driftedSource.outcome).toBe('flagged_content_changed');

    // 5. Withdrawn offer copy -> needs_review
    const withdrawnSource = evaluateAutomatedRecheckSignals({
      offer: { expires_at: null, source_content_hash: null },
      sourceProbe: {
        status: 200,
        bodyText: 'Notice: this student discount program has been discontinued and is no longer available.',
      },
      claimProbe: { status: 200, bodyText: 'OK' },
      now,
    });
    expect(withdrawnSource.nextVerificationStatus).toBe('needs_review');
    expect(withdrawnSource.outcome).toBe('flagged_offer_withdrawn');

    // 6. Access control / CAPTCHA / login gate -> stops & flags needs_review without bypassing
    const gatedProbe = evaluateAutomatedRecheckSignals({
      offer: { expires_at: null, source_content_hash: baselineHash },
      sourceProbe: { status: 403, bodyText: 'Please verify you are human via CAPTCHA to continue' },
      claimProbe: { status: 200, bodyText: 'OK' },
      now,
    });
    expect(gatedProbe.nextVerificationStatus).toBe('needs_review');
    expect(gatedProbe.outcome).toBe('flagged_access_control');
  });

  it('removes verified presentation publicly when overdue, changed, expired, or lacking check date, and renders required public trust info', () => {
    const now = new Date('2026-12-12T12:00:00Z');

    // Overdue via next_review_at
    expect(
      getVerificationDisplay(
        {
          verification_status: 'eligibility_checked',
          last_checked_at: '2026-09-01T00:00:00Z',
          next_review_at: '2026-12-01T00:00:00Z',
        },
        now,
      ).label,
    ).toBe('Needs review');

    // Overdue via SQL view boolean is_review_overdue
    expect(
      getVerificationDisplay(
        {
          verification_status: 'recently_rechecked',
          last_checked_at: '2026-09-01T00:00:00Z',
          is_review_overdue: true,
        },
        now,
      ).label,
    ).toBe('Needs review');

    // Cannot publish expired or overdue offer
    expect(
      canPublishOffer(
        {
          verification_status: 'official_source_checked',
          last_checked_at: '2026-12-01T00:00:00Z',
          next_review_at: '2026-12-05T00:00:00Z',
        },
        1,
        now,
      ).allowed,
    ).toBe(false);

    // Public OfferCard shows verification status, last checked, country eligibility, restrictions & report link
    const overdueCardHtml = renderToStaticMarkup(
      React.createElement(OfferCard, {
        offer: {
          id: '11111111-1111-4111-8111-000000000010',
          slug: 'overdue-student-offer',
          name: 'Overdue Tool Offer',
          brand_name: 'Atlas Tools',
          category_name: 'Developer Tools',
          benefit_type: 'free_plan',
          benefit_details: 'Pro student access',
          eligibility_conditions: 'Valid .edu email required.',
          country_availability: ['IN', 'US'],
          verification_status: 'eligibility_checked',
          last_checked_at: '2026-09-01T00:00:00Z',
          is_review_overdue: true,
        },
      }),
    );

    expect(overdueCardHtml).toContain('Needs review');
    expect(overdueCardHtml).not.toContain('Eligibility checked');
    expect(overdueCardHtml).toContain('Last checked:');
    expect(overdueCardHtml).toContain('India, United States');
    expect(overdueCardHtml).toContain('Valid .edu email required.');
    expect(overdueCardHtml).toContain('View offer');

    const missingCheckBadge = renderToStaticMarkup(
      React.createElement(OfferStatusBadge, {
        offer: { verification_status: 'official_source_checked', last_checked_at: null },
      }),
    );
    expect(missingCheckBadge).toContain('Unconfirmed');
    expect(missingCheckBadge).not.toContain('Official source checked');
  });

  it('enforces conservative pacing, timeouts, cron secret, and non-bypass in scheduled-recheck Edge Function', () => {
    const fnCode = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/scheduled-recheck/index.ts'),
      'utf8',
    );
    expect(fnCode).toContain('MIN_INTER_REQUEST_MS = 2000');
    expect(fnCode).toContain('REQUEST_TIMEOUT_MS = 8000');
    expect(fnCode).toContain('MAX_RETRIES = 1');
    expect(fnCode).toContain('RECHECK_CRON_SECRET');
    expect(fnCode).toContain('requireServerAdmin');
    expect(fnCode).toContain('response.status === 401 || response.status === 403 || response.status === 429');
    expect(fnCode).toContain('evaluateRecheckSignals');
  });

  it('passes Phase 5 production-readiness checks across headers, robots, config, and detail accessibility', () => {
    const headersText = fs.readFileSync(path.resolve(process.cwd(), 'public/_headers'), 'utf8');
    const vercelText = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8');
    const robotsText = fs.readFileSync(path.resolve(process.cwd(), 'src/app/robots.js'), 'utf8');
    const nextConfigText = fs.readFileSync(path.resolve(process.cwd(), 'next.config.js'), 'utf8');
    const dirClientText = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/offers/offers-directory-client.jsx'),
      'utf8',
    );
    const detailClientText = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/offers/offer-detail-client.jsx'),
      'utf8',
    );

    for (const policySource of [headersText, vercelText]) {
      expect(policySource).toContain('https://*.supabase.co');
      expect(policySource).toContain("img-src 'self' https: blob: data:");
      expect(policySource).toContain('X-Frame-Options');
      expect(policySource).toContain('X-Content-Type-Options');
    }

    expect(robotsText).toContain("const commonDisallow = ['/admin/'");
    expect(nextConfigText).toContain('productionBrowserSourceMaps: false');
    expect(nextConfigText).toContain('poweredByHeader: false');
    expect(dirClientText).toContain('DevSaathi Labs');
    expect(dirClientText).not.toContain('DEVSATHI LABS');
    expect(detailClientText).toContain('styles.srOnly');
  });
});
