import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockUsePathname } = vi.hoisted(() => ({
  mockUsePathname: vi.fn(() => '/'),
}));

vi.mock('next/navigation', () => ({
  usePathname: mockUsePathname,
}));

// Provide React global for Vitest Node execution
globalThis.React = React;

import HomePage from '@/app/page.jsx';
import ToolsDirectoryPage from '@/app/tools/page.jsx';
import SmartAssignmentPage from '@/app/smart-assignment/page.jsx';
import AboutPage from '@/app/about/page.jsx';
import ContactPage from '@/app/contact/page.jsx';
import PrivacyPage from '@/app/privacy/page.jsx';
import TermsPage from '@/app/terms/page.jsx';
import { COMPANY_PRODUCTS } from '@/config/products.js';
import { Navbar } from '@/components/common/navbar.jsx';
import { Button } from '@/components/common/button.jsx';
import { ToolShell } from '@/components/common/tool-shell.jsx';
import { ResponsiveHeroBanner } from '@/components/ui/responsive-hero-banner.jsx';
import { ProductCard } from '@/components/home/product-card.jsx';
import { SiteFooter, FOOTER_THEME_PALETTES } from '@/components/common/site-footer.jsx';
import {
  HalftoneWordmarkFooter,
  hwfHex,
  hwfRadius,
  hwfStep,
  hwfWarmth,
  hwfFitSize,
} from '@/components/ui/halftone-wordmark-footer.jsx';
import { getToolBySlug } from '@/config/tools.js';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex) {
  const channels = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('DevSaathi Labs Official Brand Token System (Website-Wide)', () => {
  it('defines exact official --ds-* brand tokens as the single source of truth in globals.css', () => {
    const globalsCss = fs.readFileSync(path.resolve(process.cwd(), 'src/app/globals.css'), 'utf8');

    const requiredVars = [
      '--ds-cobalt-blue: #0042FF',
      '--ds-white: #FFFFFF',
      '--ds-black: #000000',
      '--ds-momentum-orange: #FA500F',
      '--ds-saathi-terracotta: #DE7356',
      '--ds-light-surface: #F5F7FA',
      '--ds-brand-blue: #0042FF',
      '--ds-brand-white: #FFFFFF',
      '--ds-brand-black: #000000',
      '--ds-brand-orange: #FA500F',
      '--ds-brand-terracotta: #DE7356',
      '--ds-bg: var(--ds-white)',
      '--ds-surface: var(--ds-white)',
      '--ds-surface-soft: var(--ds-light-surface)',
      '--ds-surface-blue: #EEF3FF',
      '--ds-dark-surface: var(--ds-black)',
      '--ds-text-primary: var(--ds-black)',
      '--ds-text-secondary: #667085',
      '--ds-text-inverse: var(--ds-white)',
      '--ds-border: #D0D5DD',
      '--ds-control-outline: #7A8699',
      '--ds-primary: var(--ds-cobalt-blue)',
      '--ds-primary-hover: #0036D6',
      '--ds-primary-active: #002DB8',
      '--ds-primary-text: var(--ds-white)',
      '--ds-accent-energy: var(--ds-momentum-orange)',
      '--ds-accent-human: var(--ds-saathi-terracotta)',
      '--ds-link: var(--ds-cobalt-blue)',
      '--ds-focus-ring: var(--ds-cobalt-blue)',
      '--ds-dark-bg: #0B1020',
      '--ds-dark-text: #F8FAFC',
      '--ds-dark-muted: #AAB4C8',
      '--ds-dark-primary: #315EFF',
    ];

    requiredVars.forEach((entry) => {
      expect(globalsCss).toContain(entry);
    });
  });

  it('meets WCAG 2.2 AA contrast across all official DevSaathi Labs pairings', () => {
    expect(contrastRatio('#FFFFFF', '#0042FF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#000000', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#000000', '#EEF3FF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#0042FF', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#0042FF', '#EEF3FF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#667085', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#667085', '#F5F7FA')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#FFFFFF', '#000000')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#DE7356', '#000000')).toBeGreaterThanOrEqual(4.5);
  });

  it('enforces official Cobalt Blue hero glow and removes bronze/off-brand UI blues', () => {
    const heroJsx = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ui/responsive-hero-banner.jsx'),
      'utf8',
    );
    expect(heroJsx).toContain('#0042FF');
    expect(heroJsx).not.toContain('#1B0A04');
    expect(heroJsx).not.toContain('#080403');

    const heroCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ui/responsive-hero-banner.module.css'),
      'utf8',
    );
    expect(heroCss).toContain('var(--ds-cobalt-blue)');
    expect(heroCss).toContain('var(--ds-white)');
    expect(heroCss).not.toContain('rgba(10, 12, 18');

    const auditedCss = [
      'src/components/common/button.module.css',
      'src/components/common/pdf-preview.module.css',
      'src/components/operations/split-workspace.module.css',
      'src/components/operations/smart-assignment-organize.module.css',
      'src/components/operations/smart-assignment-import.module.css',
      'src/components/operations/smart-assignment-profiles.module.css',
      'src/components/operations/smart-assignment-shell.module.css',
    ];
    auditedCss.forEach((rel) => {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(content).not.toContain('rgba(29, 78, 216');
      expect(content).not.toContain('rgba(2, 132, 199');
      expect(content).not.toContain('rgba(6, 182, 212');
    });
  });

  it('supports unified primary, secondary, outline, accent, and subtle button variants cleanly', () => {
    ['primary', 'secondary', 'outline', 'accent', 'subtle'].forEach((variant) => {
      const html = renderToStaticMarkup(
        React.createElement(Button, { variant }, 'Action Label'),
      );
      expect(html).toContain('Action Label');
      expect(html).toContain('<button');
    });
  });
});

describe('DevSaathi Labs Parent Company Homepage & Strict Product Separation', () => {
  beforeEach(() => {
    mockUsePathname.mockReturnValue('/');
  });

  it('defines COMPANY_PRODUCTS centrally in src/config/products.js and renders reusable ProductCard', () => {
    expect(COMPANY_PRODUCTS).toHaveLength(5);
    const [parisar, studo, vidcompressor] = COMPANY_PRODUCTS;
    expect(parisar.id).toBe('parisarlekhan');
    expect(parisar.number).toBe('01');
    expect(parisar.name).toBe('ParisarLekhan');
    expect(parisar.category).toBe('Document Productivity');
    expect(parisar.websiteUrl).toBe('/tools');
    expect(parisar.status).toBe('live');
    expect(parisar.buttonLabel).toBe('Explore ParisarLekhan');

    expect(studo.id).toBe('studo');
    expect(studo.number).toBe('02');
    expect(studo.name).toBe('Studo');
    expect(studo.category).toBe('Student Benefits');
    expect(studo.websiteUrl).toBe('/offers/all');
    expect(studo.status).toBe('live');
    expect(studo.buttonLabel).toBe('Explore Studo');

    expect(vidcompressor.id).toBe('vidcompressor');
    expect(vidcompressor.number).toBe('03');
    expect(vidcompressor.name).toBe('VidCompressor');
    expect(vidcompressor.category).toBe('Video Compression');
    expect(vidcompressor.websiteUrl).toBe('/vidcompressor');
    expect(vidcompressor.status).toBe('live');
    expect(vidcompressor.buttonLabel).toBe('Try VidCompressor');

    // Featured card mode: ChaiCode Card styling, single CTA anchor, no screenshots, logo, or LIVE badge
    const featuredHtml = renderToStaticMarkup(
      React.createElement(ProductCard, { product: parisar, variant: 'featured' }),
    );
    expect(featuredHtml).toContain('card-chai');
    expect(featuredHtml).toContain('sm:opacity-90');
    expect(featuredHtml).toContain('sm:hover:opacity-100');
    expect(featuredHtml).toContain('sm:has-focus-visible:opacity-100');
    expect(featuredHtml).toContain('Explore ParisarLekhan');
    expect(featuredHtml).not.toContain('LIVE');
    expect(featuredHtml).not.toContain('/logo.png');
    expect(featuredHtml).not.toContain('<img');
    expect(featuredHtml).not.toContain('<figure');
    expect(featuredHtml).not.toContain('/images/products/');
    expect(featuredHtml).not.toContain('PARISARLEKHAN');
    expect(featuredHtml).not.toContain('<figure');
    expect(featuredHtml).not.toContain('/images/products/');
    expect(featuredHtml.match(/<a /g)).toHaveLength(1);

    // Multi-product grid mode for ParisarLekhan and Studo
    const gridHtml = renderToStaticMarkup(
      React.createElement(ProductCard, { product: studo, variant: 'grid' }),
    );
    expect(gridHtml).toContain('Studo');
    expect(gridHtml).toContain('card-chai');
    expect(gridHtml).toContain('href="/offers/all"');
    expect(gridHtml).not.toContain('LIVE');
    expect(gridHtml).not.toContain('/logo.png');
    expect(gridHtml).not.toContain('<img');
    expect(gridHtml).not.toContain('<figure');
    expect(gridHtml.match(/<a /g)).toHaveLength(1);
  });

  it('renders ResponsiveHeroBanner with DevSaathi Labs header, theme switcher (dark default), and matching hero CTAs', () => {
    const heroHtml = renderToStaticMarkup(React.createElement(ResponsiveHeroBanner));

    // Header links & theme toggle (Explore products CTA removed from navbar)
    expect(heroHtml).toContain('DevSaathi Labs');
    expect(heroHtml).toContain('/logo.png');
    expect(heroHtml).toContain('Home');
    expect(heroHtml).toContain('Products');
    expect(heroHtml).toContain('Who we build for');
    expect(heroHtml).toContain('About');
    expect(heroHtml).toContain('Contact');
    expect(heroHtml).not.toContain('Explore products');
    expect(heroHtml).toContain('role="radiogroup"');
    expect(heroHtml).toContain('Switch to system theme');
    expect(heroHtml).toContain('Switch to light theme');
    expect(heroHtml).toContain('Switch to dark theme');

    // Hero copy & CTA buttons (bottom signature caption removed)
    expect(heroHtml).toContain('with you, with your dreams.');
    expect(heroHtml).toContain(
      'At DevSaathi Labs, we build digital tools that make everyday tasks easier, save you time, and help you focus on what matters most.',
    );
    expect(heroHtml).not.toContain('Less time on routine tasks.');
    expect(heroHtml).not.toContain('More time for what matters.');
    expect(heroHtml).not.toContain('DevSaathi Labs builds practical digital tools that make everyday work simpler');
    expect(heroHtml).not.toContain('DevSaathi Labs —');
    expect(heroHtml).not.toContain('DevSaathi Labs &mdash;');
    expect(heroHtml).toContain('Explore our products');
    expect(heroHtml).toContain('href="#products"');
    expect(heroHtml).toContain('Meet ParisarLekhan');
    expect(heroHtml).toContain('href="/tools"');

    expect(heroHtml).toContain('<svg');
    expect(heroHtml).not.toContain('Tool 01');
    expect(heroHtml).not.toContain('DIGITAL TOOLS FOR STUDENTS');
    expect(heroHtml).not.toContain('PDF Tools');
    expect(heroHtml).not.toContain('target="_blank"');
    expect(heroHtml).not.toContain('cdn.21st.dev');
  });

  it('defaults to Dark theme in layout/globals while supporting Dark, Light, and System persistence', () => {
    const globalsCss = fs.readFileSync(path.resolve(process.cwd(), 'src/app/globals.css'), 'utf8');
    const layoutJsx = fs.readFileSync(path.resolve(process.cwd(), 'src/app/layout.jsx'), 'utf8');
    const heroCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ui/responsive-hero-banner.module.css'),
      'utf8',
    );
    expect(globalsCss).toContain("html[data-theme='dark']");
    expect(heroCss).toContain(":global(html[data-theme='light'])");
    expect(layoutJsx).toContain('data-theme="dark"');
    expect(layoutJsx).toContain("localStorage.getItem(k)||'dark'");
  });

  it('renders complete homepage sections 5-9 with strict zero subtool links and same-tab ParisarLekhan links', () => {
    const html = renderToStaticMarkup(React.createElement(HomePage));

    // Section 5 — Product Discovery (#products) ChaiCode cards without screenshots, logo, or LIVE badge
    expect(html).toContain('id="products"');
    expect(html).toContain('OUR PRODUCTS');
    expect(html).toContain('Tools that make everyday work simpler.');
    expect(html).toContain('card-chai');
    expect(html).toContain('ParisarLekhan');
    expect(html).not.toContain('LIVE');
    expect(html).not.toContain('PARISARLEKHAN');
    expect(html).toContain('guided Smart Assignment workspace');
    expect(html).not.toContain('<figure');
    expect(html).not.toContain('/images/products/tools-directory.png');
    expect(html).not.toContain('/images/products/smart-assignment.png');
    expect(html).toContain('Explore ParisarLekhan');
    expect(html).toContain('Studo');
    expect(html).toContain('Explore Studo');
    expect(html).toContain('href="/offers/all"');
    expect(html).not.toContain('/images/products/studo-discovery.png');
    expect(html).not.toContain('ParisarLekhan is just the first.');

    // Section 7 — Audience (#audience)
    expect(html).toContain('id="audience"');
    expect(html).toContain('WHO WE BUILD FOR');
    expect(html).toContain('Our aim is to save your time.');
    expect(html).toContain(
      'Practical tools for students and professionals, built around the tasks they do every day.',
    );
    expect(html).toContain('FOR STUDENTS');
    expect(html).toContain('More room to learn.');
    expect(html).toContain(
      'Spend less time preparing documents and assignments, and more time learning.',
    );
    expect(html).toContain('FOR PROFESSIONALS');
    expect(html).toContain('Simpler everyday work.');
    expect(html).toContain(
      'Handle routine document tasks with less effort and keep your focus on the work ahead.',
    );
    expect(html).not.toContain('graduation-cap');
    expect(html).not.toContain('briefcase-business');
    expect(html).not.toContain('/images/products/pdf-to-word-tool.png');
    expect(html).not.toContain('/images/products/compress-pdf-tool.png');

    // Section 8 — About & Company Philosophy (#about)
    expect(html).toContain('id="about"');
    expect(html).toContain('ABOUT DEVSAATHI LABS');
    expect(html).toContain('Technology should serve people.');
    expect(html).toContain(
      'We build practical digital tools for students and professionals. Each product starts with an everyday task worth making easier.',
    );
    expect(html).toContain('with you, with your dreams.');

    // Section 9 — Contact (#contact)
    expect(html).toContain('id="contact"');
    expect(html).toContain('Questions or feedback?');
    expect(html).toContain('href="mailto:feedback.devsaathilabs@gmail.com?subject=Hello%20DevSaathi%20Labs"');
    expect(html).toContain('https://mail.google.com/mail/?view=cm');
    expect(html).toContain('feedback.devsaathilabs@gmail.com');
    const pageCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/app/page.module.css'),
      'utf8',
    );
    expect(pageCss).toContain('prefers-reduced-motion: reduce');
    expect(pageCss).not.toContain('.contactBar');

    // Strict same-tab navigation to /tools & zero individual subtool links dumped on "/"
    expect(html).toContain('href="/tools"');
    expect(html).not.toMatch(/href="\/(?!\/)[^"]*"[^>]*target="_blank"/);
    expect(html).not.toContain('href="/tools/');
    expect(html).not.toContain('href="/smart-assignment');
    expect(html).not.toContain('<canvas');

    // Product screenshots are removed from disk and omitted from product cards; navbar still renders brand logo
    expect(html).toContain('src="/logo.png"');
    const heroMatch = html.match(/<section[^>]*id="products"[\s\S]*?<\/section>/);
    expect(heroMatch?.[0]).not.toContain('/logo.png');
    expect(heroMatch?.[0]).not.toContain('<img');
    expect(html).not.toContain('loading="lazy"');
    expect(
      fs.existsSync(path.resolve(process.cwd(), 'public/images/products')),
    ).toBe(false);
    const globalsCss = fs.readFileSync(path.resolve(process.cwd(), 'src/app/globals.css'), 'utf8');
    expect(globalsCss).toContain('.card-chai');
    expect(globalsCss).toContain('backdrop-filter: blur(');
    expect(globalsCss).toContain('box-shadow: none;');
  });

  it('returns null from Navbar on / and preserves ParisarLekhan product nav on sub-routes', () => {
    mockUsePathname.mockReturnValue('/');
    expect(renderToStaticMarkup(React.createElement(Navbar))).toBe('');

    for (const companyRoute of ['/privacy', '/terms', '/contact', '/about']) {
      mockUsePathname.mockReturnValue(companyRoute);
      const companyNavbarHtml = renderToStaticMarkup(React.createElement(Navbar));
      expect(companyNavbarHtml).toContain('DevSaathi Labs');
      expect(companyNavbarHtml).toContain('Who we build for');
      expect(companyNavbarHtml).toContain('Products');
      expect(companyNavbarHtml).toContain('href="/"');
      expect(companyNavbarHtml).not.toContain('aria-current="page"');
      expect(companyNavbarHtml).not.toContain('ParisarLekhan');
    }

    mockUsePathname.mockReturnValue('/tools');
    const toolsNavbarHtml = renderToStaticMarkup(React.createElement(Navbar));
    expect(toolsNavbarHtml).toContain('ParisarLekhan');
    expect(toolsNavbarHtml).toContain('Home');
    expect(toolsNavbarHtml).toContain('Smart Assignment');
    expect(toolsNavbarHtml).toContain('Tools');
    expect(toolsNavbarHtml).toContain('navPrimaryCta');
    expect(toolsNavbarHtml).not.toContain('Beta Feedback');
    expect(toolsNavbarHtml).not.toContain('/feedback');

    mockUsePathname.mockReturnValue('/smart-assignment');
    const smartAssignmentNavbarHtml = renderToStaticMarkup(React.createElement(Navbar));
    expect(smartAssignmentNavbarHtml).toContain('navPrimaryCtaActive');
    expect(smartAssignmentNavbarHtml).toContain('aria-current="page"');

    const toolsPageHtml = renderToStaticMarkup(React.createElement(ToolsDirectoryPage));
    expect(toolsPageHtml).toContain('Smart Assignment');
    expect(toolsPageHtml).toContain('href="/smart-assignment"');
    expect(toolsPageHtml).not.toContain('FEATURED WORKFLOW');
    expect(toolsPageHtml).not.toContain('Working on an assignment?');

    const heroCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ui/responsive-hero-banner.module.css'),
      'utf8',
    );
    const navCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/common/navbar.module.css'),
      'utf8',
    );
    expect(heroCss).toContain('position: fixed;');
    expect(navCss).toContain('position: sticky;');
  });

  it('integrates theme-aware SiteFooter and HalftoneWordmarkFooter in layout.jsx with Dark & Light palettes', () => {
    const layoutJsx = fs.readFileSync(path.resolve(process.cwd(), 'src/app/layout.jsx'), 'utf8');
    expect(layoutJsx).toContain('SiteFooter');
    expect(layoutJsx).not.toContain('href="#"');
    expect(layoutJsx).not.toContain('halden');
    expect(layoutJsx).not.toContain('Oslo');
    expect(layoutJsx).not.toContain('next/font/google');

    expect(FOOTER_THEME_PALETTES.dark.palette.background).toBe('#000000');
    expect(FOOTER_THEME_PALETTES.dark.palette.ink).toBe('#FFFFFF');
    expect(FOOTER_THEME_PALETTES.dark.palette.warm).toBe('#0042FF');
    expect(FOOTER_THEME_PALETTES.light.palette.background).toBe('#F5F7FA');
    expect(FOOTER_THEME_PALETTES.light.palette.ink).toBe('#000000');
    expect(FOOTER_THEME_PALETTES.light.palette.warm).toBe('#0042FF');

    const siteFooterHtml = renderToStaticMarkup(React.createElement(SiteFooter));
    expect(siteFooterHtml).toContain('hwf-root hwf-theme-sync');
    expect(siteFooterHtml).toContain('devsaathi');
    expect(siteFooterHtml).toContain('DevSaathi Labs');
    expect(siteFooterHtml).toContain('With you, with your dreams.');
    expect(siteFooterHtml).toContain('/#products');
    expect(siteFooterHtml).toContain('/#audience');
    expect(siteFooterHtml).toContain('/#about');
    expect(siteFooterHtml).toContain('/about');
    expect(siteFooterHtml).toContain('/#contact');
    expect(siteFooterHtml).toContain('Studo');
    expect(siteFooterHtml).toContain('href="/offers"');
    expect(siteFooterHtml).toContain('href="/tools"');
    expect(siteFooterHtml).not.toContain('Beta Feedback');
    expect(siteFooterHtml).not.toContain('href="/feedback"');
    expect(siteFooterHtml).toContain('/privacy');
    expect(siteFooterHtml).toContain('/terms');
    expect(siteFooterHtml).not.toContain('href="#"');
    expect(siteFooterHtml).not.toContain('href="/tools/');
    expect(siteFooterHtml).not.toContain('target="_blank"');

    // Pure halftone physics & helper invariants
    expect(hwfHex('#0042FF')).toEqual([0, 66, 255]);
    expect(hwfHex('#F5F7FA')).toEqual([245, 247, 250]);
    expect(hwfRadius(1, 6)).toBeCloseTo(3.36, 2);
    expect(hwfRadius(0, 6)).toBe(0);
    expect(hwfWarmth(28, 0, 0, 0, 28)).toBe(1);
    expect(hwfFitSize(500, 1000)).toBe(200);
    const [nx, ny] = hwfStep(10, 0, 0, 0, 0, 0, 10, 0, 80);
    expect(nx).toBeLessThan(10);
    expect(ny).toBe(0);

    const footerHtml = renderToStaticMarkup(
      React.createElement(HalftoneWordmarkFooter, {
        wordmark: 'devsaathi',
        label: 'DevSaathi Labs',
        meta: '© 2026 DevSaathi Labs · with you, with your dreams.',
        preset: 'paper',
        palette: { background: '#F5F7FA', ink: '#000000', warm: '#0042FF' },
      }),
    );
    expect(footerHtml).toContain('hwf-root');
    expect(footerHtml).toContain('devsaathi');
    expect(footerHtml).toContain('DevSaathi Labs');
    expect(footerHtml).toContain('All Products');
    expect(footerHtml).toContain('Who We Build For');
    expect(footerHtml).toContain('Our Approach');
    expect(footerHtml).toContain('Back to top');
  });

  it('preserves all ParisarLekhan routes cleanly, removes superseded showcase, and respects reduced motion', () => {
    expect(
      fs.existsSync(path.resolve(process.cwd(), 'src/components/home/product-showcase.jsx')),
    ).toBe(false);

    const pages = [
      ToolsDirectoryPage,
      SmartAssignmentPage,
      AboutPage,
      ContactPage,
      PrivacyPage,
      TermsPage,
    ];

    pages.forEach((PageComponent) => {
      const html = renderToStaticMarkup(React.createElement(PageComponent));
      expect(html.length).toBeGreaterThan(200);
    });

    const privacyHtml = renderToStaticMarkup(React.createElement(PrivacyPage));
    expect(privacyHtml).toContain('DevSaathi Labs · Privacy');
    expect(privacyHtml).toContain('Last updated: 2026-12-14');
    expect(privacyHtml).toContain('/tools/privacy');
    expect(privacyHtml).toContain('/offers/privacy');
    expect(privacyHtml).toContain('href="mailto:feedback.devsaathilabs@gmail.com?subject=%5BDevSaathi%20Labs%5D%20"');

    const mergeShell = renderToStaticMarkup(
      React.createElement(ToolShell, { tool: getToolBySlug('merge-pdf') }),
    );
    expect(mergeShell).toContain('Merge PDF');

    const protectShell = renderToStaticMarkup(
      React.createElement(ToolShell, { tool: getToolBySlug('protect-pdf') }),
    );
    expect(protectShell).toContain('Under development');

    const landingCssFiles = [
      'src/app/page.module.css',
      'src/components/ui/card.module.css',
      'src/components/home/product-card.module.css',
      'src/components/home/audience-section.module.css',
      'src/components/ui/responsive-hero-banner.module.css',
      'src/components/common/navbar.module.css',
      'src/components/ui/theme-switcher.module.css',
    ];
    landingCssFiles.forEach((rel) => {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(content).toContain('@media (prefers-reduced-motion: reduce)');
      expect(content).not.toContain('Georgia');
      expect(content).not.toContain('--font-serif');
    });

    const layoutJsx = fs.readFileSync(path.resolve(process.cwd(), 'src/app/layout.jsx'), 'utf8');
    expect(layoutJsx).toContain('title: COMPANY_FACTS.name');
    expect(layoutJsx).not.toContain("template: '%s | DevSaathi Labs'");

    const pageJsx = fs.readFileSync(path.resolve(process.cwd(), 'src/app/page.jsx'), 'utf8');
    expect(pageJsx).toContain('title: PAGE_SEO.home.title');
    expect(pageJsx).not.toContain('Private, Browser-Based PDF Tools —');
    expect(pageJsx).not.toContain('DevSaathi Labs — Private, Browser-Based PDF Tools');
  });
});
