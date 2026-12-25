import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';

globalThis.React = React;

const mockUsePathname = vi.fn(() => '/offers');
const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  usePathname: () => mockUsePathname(),
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => new URLSearchParams(''),
}));

import { Navbar } from '@/components/common/navbar.jsx';
import { SiteFooter } from '@/components/common/site-footer.jsx';
import { OfferStatusBadge } from '@/components/offers/offer-status-badge.jsx';
import { OfferCard } from '@/components/offers/offer-card.jsx';
import { resolveOfferLogoCandidates } from '@/components/offers/offer-brand-logo.jsx';
import {
  formatBenefitType,
  formatCountryList,
  getVerificationDisplay,
} from '@/lib/offers/formatters.js';
import { listPublicOffers } from '@/lib/offers/repository.js';
import StudentOffersHomePage from '@/app/offers/page.jsx';
import AllOffersPage from '@/app/offers/all/page.jsx';
import CategoryOffersPage from '@/app/offers/category/page.jsx';
import OfferDetailPage from '@/app/offers/detail/page.jsx';
import HowWeVerifyPage from '@/app/offers/how-we-verify/page.jsx';
import OfferReportPage from '@/app/offers/report/page.jsx';

describe('Phase 2 — Public Student Offers Discovery UI', () => {
  beforeEach(() => {
    mockUsePathname.mockReturnValue('/offers');
  });

  it('never displays expired or unconfirmed offers as verified', () => {
    const now = new Date('2026-12-12T12:00:00Z');

    expect(
      getVerificationDisplay(
        { verification_status: 'verified', expires_at: null },
        now,
      ).label,
    ).toBe('Verified');

    expect(
      getVerificationDisplay(
        { verification_status: 'verified', expires_at: '2026-12-01T00:00:00Z' },
        now,
      ).label,
    ).toBe('Expired');

    expect(
      getVerificationDisplay({ verification_status: 'pending', expires_at: null }, now).label,
    ).toBe('Unconfirmed');

    expect(
      getVerificationDisplay(
        { verification_status: 'official_source_checked', expires_at: null },
        now,
      ).label,
    ).toBe('Official source checked');

    expect(
      getVerificationDisplay(
        { verification_status: 'eligibility_checked', expires_at: null },
        now,
      ).label,
    ).toBe('Eligibility checked');

    expect(
      getVerificationDisplay(
        { verification_status: 'recently_rechecked', expires_at: null },
        now,
      ).label,
    ).toBe('Recently rechecked');

    expect(
      getVerificationDisplay({ verification_status: 'needs_review', expires_at: null }, now).label,
    ).toBe('Needs review');

    const expiredHtml = renderToStaticMarkup(
      React.createElement(OfferStatusBadge, {
        offer: { verification_status: 'verified', expires_at: '2020-01-01T00:00:00Z' },
      }),
    );
    expect(expiredHtml).toContain('Expired');
    expect(expiredHtml).not.toContain('Verified');
  });

  it('renders OfferCard with brand logo, benefit, category, country scope, status, and detail link', () => {
    const cardHtml = renderToStaticMarkup(
      React.createElement(OfferCard, {
        offer: {
          id: '11111111-1111-4111-8111-000000000001',
          slug: 'provider-student-plan',
          name: 'Provider Pro Student Plan',
          brand_name: 'Provider Labs',
          brand_logo_url: 'https://cdn.example.org/logo.png',
          category_name: 'Developer Tools',
          benefit_type: 'free_plan',
          benefit_details: 'Pro workspace free for verified university students',
          eligibility_conditions: 'Valid academic email or student ID required.',
          country_availability: ['IN', 'US'],
          is_global: false,
          verification_status: 'verified',
          expires_at: null,
        },
      }),
    );

    expect(cardHtml).toContain('Provider Labs');
    expect(cardHtml).toContain('https://cdn.example.org/logo.png');
    expect(cardHtml).toContain('Provider Pro Student Plan');
    expect(cardHtml).toContain('Pro workspace free for verified university students');
    expect(cardHtml).toContain('href="/offers/detail?slug=provider-student-plan"');
    expect(cardHtml).toContain('View offer');

    // Drops unsafe non-HTTPS brand logo URLs cleanly to initial fallback
    const unsafeLogoHtml = renderToStaticMarkup(
      React.createElement(OfferCard, {
        offer: {
          id: '11111111-1111-4111-8111-000000000002',
          slug: 'safe-fallback',
          name: 'Academic Benefit',
          brand_name: 'Acme',
          brand_logo_url: 'javascript:alert(1)',
          category_name: 'Cloud',
          benefit_type: 'credits',
          benefit_details: '$100 learning credit',
          eligibility_conditions: 'Active enrollment proof.',
          country_availability: ['GLOBAL'],
          is_global: true,
          verification_status: 'pending',
        },
      }),
    );
    expect(unsafeLogoHtml).not.toContain('javascript:');
    expect(unsafeLogoHtml).toContain('>A</span>');

    // Derives official provider logo candidates from brand_website_url and skips portal-only claim URLs
    const apifyCandidates = resolveOfferLogoCandidates({
      brand_website_url: 'https://apify.com',
      brand_logo_url: null,
    });
    expect(apifyCandidates[0]).toBe('https://www.google.com/s2/favicons?domain=apify.com&sz=128');
    expect(apifyCandidates[1]).toBe('https://icons.duckduckgo.com/ip3/apify.com.ico');

    const portalOnlyCandidates = resolveOfferLogoCandidates({
      brand_logo_url: null,
      brand_website_url: null,
      official_claim_url: 'https://www.myunidays.com/IN/en-IN/partners/myntra/view',
    });
    expect(portalOnlyCandidates).toEqual([]);
  });

  it('matches both country-specific and GLOBAL offers and searches brand + offer names', async () => {
    const fakeRows = [
      {
        id: '1',
        slug: 'india-global-tool',
        name: 'Student Workspace',
        brand_name: 'Atlas Soft',
        benefit_details: 'Free annual subscription',
        benefit_type: 'free_plan',
        category_slug: 'productivity-notes',
        country_availability: ['GLOBAL'],
      },
      {
        id: '2',
        slug: 'us-only-tool',
        name: 'Campus Design Pack',
        brand_name: 'Studio North',
        benefit_details: '50% student discount',
        benefit_type: 'discount',
        category_slug: 'design-creative',
        country_availability: ['US'],
      },
    ];

    let capturedFilters = [];
    const mockClient = {
      from() {
        const filters = [];
        capturedFilters = filters;
        const b = {
          select: () => b,
          order: () => b,
          range: () => b,
          eq: (col, val) => {
            filters.push({ op: 'eq', col, val });
            return b;
          },
          overlaps: (col, val) => {
            filters.push({ op: 'overlaps', col, val });
            return b;
          },
          or: (expr) => {
            filters.push({ op: 'or', expr });
            return b;
          },
          then: (resolve) => {
            const matched = fakeRows.filter((row) =>
              filters.every((f) => {
                if (f.op === 'eq') return row[f.col] === f.val;
                if (f.op === 'overlaps') {
                  return f.val.some((code) => row[f.col].includes(code));
                }
                if (f.op === 'or') {
                  return f.expr.includes('Atlas');
                }
                return true;
              }),
            );
            return Promise.resolve({ data: matched, count: matched.length, error: null }).then(
              resolve,
            );
          },
        };
        return b;
      },
    };

    const res = await listPublicOffers(
      { countryCode: 'IN', searchQuery: 'Atlas' },
      mockClient,
    );
    expect(res.items).toHaveLength(1);
    expect(res.items[0].slug).toBe('india-global-tool');
    expect(capturedFilters).toContainEqual({
      op: 'overlaps',
      col: 'country_availability',
      val: ['IN', 'GLOBAL'],
    });
    expect(capturedFilters).toContainEqual({
      op: 'or',
      expr: 'name.ilike.%Atlas%,provider_name.ilike.%Atlas%,brand_name.ilike.%Atlas%,category_name.ilike.%Atlas%,benefit_details.ilike.%Atlas%,description.ilike.%Atlas%',
    });
  });

  it('switches Navbar context cleanly for /offers* while keeping ParisarLekhan intact on /tools', () => {
    mockUsePathname.mockReturnValue('/offers/all');
    const offersNavHtml = renderToStaticMarkup(React.createElement(Navbar));
    expect(offersNavHtml).toContain('Studo');
    expect(offersNavHtml).not.toContain('LabhSetu');
    expect(offersNavHtml).toContain('Home');
    expect(offersNavHtml).toContain('href="/"');
    expect(offersNavHtml).toContain('Explore offers');
    expect(offersNavHtml).toContain('Categories');
    expect(offersNavHtml).toContain('How we verify');
    expect(offersNavHtml).not.toContain('DevSaathi Labs');
    expect(offersNavHtml).toContain('role="radiogroup"');
    expect(offersNavHtml).toContain('Switch to dark theme');

    const studoFooterHtml = renderToStaticMarkup(React.createElement(SiteFooter));
    expect(studoFooterHtml).toContain('hwf-root hwf-theme-sync');
    expect(studoFooterHtml).toContain('devsaathi');
    expect(studoFooterHtml).toContain('DevSaathi Labs');
    expect(studoFooterHtml).toContain('Studo');
    expect(studoFooterHtml).toContain('ParisarLekhan');
    expect(studoFooterHtml).toContain('VidCompressor');
    expect(studoFooterHtml).toContain('/privacy');
    expect(studoFooterHtml).toContain('/terms');
    expect(studoFooterHtml).toContain('/#contact');

    mockUsePathname.mockReturnValue('/tools');
    const toolsFooterHtml = renderToStaticMarkup(React.createElement(SiteFooter));
    expect(toolsFooterHtml).toBe(studoFooterHtml);
    const toolsNavHtml = renderToStaticMarkup(React.createElement(Navbar));
    expect(toolsNavHtml).toContain('ParisarLekhan');
    expect(toolsNavHtml).toContain('Smart Assignment');
  });

  it('renders all 6 public Student Offers pages cleanly and maintains reduced-motion CSS support', () => {
    expect(formatBenefitType('credits')).toBe('Credits');
    expect(formatCountryList(['GLOBAL'], true)).toBe('Global availability');

    const pages = [
      StudentOffersHomePage,
      AllOffersPage,
      CategoryOffersPage,
      OfferDetailPage,
      HowWeVerifyPage,
      OfferReportPage,
    ];

    for (const PageComponent of pages) {
      const html = renderToStaticMarkup(React.createElement(PageComponent));
      expect((html.match(/<h1\b/gi) || []).length).toBe(1);
    }

    const homeHtml = renderToStaticMarkup(React.createElement(StudentOffersHomePage));
    expect(homeHtml).toContain('Studo where students find offers worth claiming.');
    expect(homeHtml).not.toContain('Explore student plans, useful credits and discounts from official providers.');
    expect(homeHtml).toContain('aria-label="Search offers"');
    expect(homeHtml).toContain('aria-expanded="false"');
    expect(homeHtml).toContain('id="offers-eligibility"');
    expect(homeHtml).toContain('Filters');

    const verifyHtml = renderToStaticMarkup(React.createElement(HowWeVerifyPage));
    expect(verifyHtml).toContain('How we verify student offers');
    expect(verifyHtml).toContain('DevSaathi Labs does not issue software licenses');

    for (const cssRel of [
      'src/components/offers/offers-pages.module.css',
      'src/components/offers/offer-card.module.css',
      'src/components/common/site-footer-studo.module.css',
    ]) {
      const css = fs.readFileSync(path.resolve(process.cwd(), cssRel), 'utf8');
      expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    }
  });
});
