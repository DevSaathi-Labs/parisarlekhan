import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { TOOLS_REGISTRY, getToolBySlug } from '@/config/tools.js';
import { ToolCard } from '@/components/common/tool-card.jsx';
import { StatusBadge } from '@/components/common/status-badge.jsx';
import ToolPage, { generateStaticParams } from '@/app/tools/[tool]/page.jsx';

globalThis.React = React;

const DISABLED_PILOT_SLUGS = ['word-to-pdf', 'powerpoint-to-pdf', 'excel-to-pdf', 'protect-pdf'];
const OFFICE_TO_PDF_ADVISORY =
  'This tool is under development. For now, export your document to PDF using the Save As or Export option in your desktop Office application.';
const PROTECT_PDF_ADVISORY = 'This tool is under development and is not available in the pilot.';

describe('Pilot Phase 1 Disabled Tools (Office-to-PDF & Protect PDF)', () => {
  it('preserves static route params for all 24 tools including the 4 disabled pilot tools', () => {
    const params = generateStaticParams();
    const slugs = params.map((p) => p.tool);
    expect(params.length).toBe(24);
    for (const slug of DISABLED_PILOT_SLUGS) {
      expect(slugs).toContain(slug);
    }
  });

  it('uses exact "Under development" status wording and never emits disallowed badge labels', () => {
    const devBadgeHtml = renderToStaticMarkup(React.createElement(StatusBadge, { status: 'in-development' }));
    expect(devBadgeHtml).toContain('Under development');
    expect(devBadgeHtml).not.toContain('Unavailable');
    expect(devBadgeHtml.toLowerCase()).not.toContain('underdevelopment');

    const availableBadgeHtml = renderToStaticMarkup(React.createElement(StatusBadge, { status: 'available' }));
    expect(availableBadgeHtml).toBe('');
    expect(availableBadgeHtml).not.toContain('Ready');
  });

  it.each(DISABLED_PILOT_SLUGS)(
    'marks "%s" card as "Under development" with accessible screen-reader label',
    (slug) => {
      const tool = getToolBySlug(slug);
      expect(tool).toBeDefined();
      expect(tool.status).toBe('in-development');

      const cardHtml = renderToStaticMarkup(React.createElement(ToolCard, { tool }));
      expect(cardHtml).toContain('Under development');
      expect(cardHtml).toContain(`href="/tools/${slug}"`);
      expect(cardHtml).toContain('aria-label="');
      expect(cardHtml).not.toContain('Unavailable');
      expect(cardHtml.toLowerCase()).not.toContain('underdevelopment');
    }
  );

  it.each(['word-to-pdf', 'powerpoint-to-pdf', 'excel-to-pdf'])(
    'renders safe disabled route for "%s" with exact Office-to-PDF advisory and zero processing controls',
    async (slug) => {
      const element = await ToolPage({ params: Promise.resolve({ tool: slug }) });
      const html = renderToStaticMarkup(element);

      expect(html).toContain('Under development');
      expect(html).toContain(OFFICE_TO_PDF_ADVISORY);
      expect(html).toContain('Explore Available Tools');
      expect(html).not.toContain('Tool currently unavailable');
      expect(html).not.toContain('Unavailable');
      expect(html).not.toContain('type="file"');
      expect(html).not.toContain('Success');
    }
  );

  it('renders safe disabled route for "protect-pdf" with exact advisory and zero encryption workaround', async () => {
    const element = await ToolPage({ params: Promise.resolve({ tool: 'protect-pdf' }) });
    const html = renderToStaticMarkup(element);

    expect(html).toContain('Under development');
    expect(html).toContain(PROTECT_PDF_ADVISORY);
    expect(html).toContain('Explore Available Tools');
    expect(html).not.toContain('Tool currently unavailable');
    expect(html).not.toContain('Unavailable');
    expect(html).not.toContain('type="file"');
    expect(html).not.toContain('type="password"');
  });

  it('keeps all 20 other functional tools accessible with active workspaces and no status badges', async () => {
    const activeTools = TOOLS_REGISTRY.filter((t) => !DISABLED_PILOT_SLUGS.includes(t.slug));
    expect(activeTools.length).toBe(20);

    for (const tool of activeTools) {
      expect(tool.status).toBe('available');
      const cardHtml = renderToStaticMarkup(React.createElement(ToolCard, { tool }));
      expect(cardHtml).not.toContain('Under development');
      expect(cardHtml).not.toContain('Ready');

      const pageEl = await ToolPage({ params: Promise.resolve({ tool: tool.slug }) });
      const pageHtml = renderToStaticMarkup(pageEl);
      expect(pageHtml).not.toContain('Under development');
      expect(pageHtml).not.toContain('Tool currently unavailable');
    }
  });
});
