import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';

// Provide React global for Vitest Node execution of JSX components
globalThis.React = React;

import { TOOLS_REGISTRY, ICON_THEMES, getToolBySlug } from '@/config/tools.js';
import { Icon, SUPPORTED_ICON_NAMES } from '@/components/common/icon.jsx';
import { ToolIcon } from '@/components/common/tool-icon.jsx';
import { ToolCard } from '@/components/common/tool-card.jsx';
import { ToolShell } from '@/components/common/tool-shell.jsx';
import HomePage from '@/app/page.jsx';
import ToolsDirectoryPage from '@/app/tools/page.jsx';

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
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('Research-Informed Tool Icon Design System', () => {
  it('assigns valid semantic icons and theme tokens to all 24 tools without success/error colours', () => {
    expect(TOOLS_REGISTRY).toHaveLength(24);

    TOOLS_REGISTRY.forEach((tool) => {
      expect(SUPPORTED_ICON_NAMES).toContain(tool.icon);
      expect(ICON_THEMES[tool.iconCategory]).toBeDefined();
      expect(tool.iconFg).toBe(ICON_THEMES[tool.iconCategory].fg);
      expect(tool.iconBg).toBe(ICON_THEMES[tool.iconCategory].bg);

      // Forbidden system status colors for tool icons
      expect(tool.iconFg.toUpperCase()).not.toBe('#10B981');
      expect(tool.iconBg.toUpperCase()).not.toBe('#10B981');
      expect(tool.iconFg.toUpperCase()).not.toBe('#EF4444');
      expect(tool.iconBg.toUpperCase()).not.toBe('#EF4444');
    });
  });

  it('enforces exact colour token assignments across every category and bidirectional format pair', () => {
    const expectedMappings = [
      ['merge-pdf', 'files', '#1D4ED8', '#EFF6FF'],
      ['split-pdf', 'split', '#1D4ED8', '#EFF6FF'],
      ['organize-pdf', 'layers', '#1D4ED8', '#EFF6FF'],
      ['rotate-pdf', 'rotate-cw', '#1D4ED8', '#EFF6FF'],
      ['extract-pages', 'file-output', '#1D4ED8', '#EFF6FF'],
      ['remove-pages', 'file-minus', '#1D4ED8', '#EFF6FF'],
      ['compress-pdf', 'file-archive', '#0E7490', '#ECFEFF'],
      ['resize-pdf', 'scaling', '#0E7490', '#ECFEFF'],
      ['crop-pdf', 'crop', '#6D28D9', '#F5F3FF'],
      ['edit-pdf', 'file-pen-line', '#6D28D9', '#F5F3FF'],
      ['add-page-numbers', 'list-ordered', '#6D28D9', '#F5F3FF'],
      ['add-watermark', 'stamp', '#6D28D9', '#F5F3FF'],
      ['protect-pdf', 'shield-check', '#475569', '#F1F5F9'],
      ['jpg-to-pdf', 'image', '#A16207', '#FFFBEB'],
      ['scan-to-pdf', 'scan-text', '#A16207', '#FFFBEB'],
      ['pdf-to-jpg', 'file-image', '#A16207', '#FFFBEB'],
      ['pdf-to-png', 'image', '#A16207', '#FFFBEB'],
      ['html-to-pdf', 'code', '#4338CA', '#EEF2FF'],
      ['word-to-pdf', 'file-word-to-pdf', '#2563EB', '#EFF6FF'],
      ['pdf-to-word', 'file-word-from-pdf', '#2563EB', '#EFF6FF'],
      ['powerpoint-to-pdf', 'file-powerpoint-to-pdf', '#C2410C', '#FFF7ED'],
      ['pdf-to-powerpoint', 'file-powerpoint-from-pdf', '#C2410C', '#FFF7ED'],
      ['excel-to-pdf', 'file-excel-to-pdf', '#0F766E', '#F0FDFA'],
      ['pdf-to-excel', 'file-excel-from-pdf', '#0F766E', '#F0FDFA'],
    ];

    expectedMappings.forEach(([slug, icon, fg, bg]) => {
      const tool = getToolBySlug(slug);
      expect(tool).toBeDefined();
      expect(tool.icon).toBe(icon);
      expect(tool.iconFg).toBe(fg);
      expect(tool.iconBg).toBe(bg);
    });

    // Bidirectional parity verification
    expect(getToolBySlug('word-to-pdf').iconFg).toBe(getToolBySlug('pdf-to-word').iconFg);
    expect(getToolBySlug('powerpoint-to-pdf').iconFg).toBe(getToolBySlug('pdf-to-powerpoint').iconFg);
    expect(getToolBySlug('excel-to-pdf').iconFg).toBe(getToolBySlug('pdf-to-excel').iconFg);
  });

  it('guarantees WCAG contrast >= 4.5:1 for every icon theme palette pair', () => {
    Object.values(ICON_THEMES).forEach((theme) => {
      const ratio = contrastRatio(theme.fg, theme.bg);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });
  });

  it('renders crisp SVG output for every supported icon name including Text/Image sub-tools and Office badges', () => {
    SUPPORTED_ICON_NAMES.forEach((name) => {
      const svg = renderToStaticMarkup(React.createElement(Icon, { name, size: 22 }));
      expect(svg).toContain('<svg');
      expect(svg).toContain('viewBox="0 0 24 24"');
      expect(svg).toContain('aria-hidden="true"');
    });

    // Bidirectional Office SVGs contain distinct directional arrows while sharing format cues
    const wordToPdf = renderToStaticMarkup(React.createElement(Icon, { name: 'file-word-to-pdf' }));
    const pdfToWord = renderToStaticMarkup(React.createElement(Icon, { name: 'file-word-from-pdf' }));
    expect(wordToPdf).not.toBe(pdfToWord);
  });

  it('renders identical format-tinted icons across ToolCard, ToolShell header, HomePage, and ToolsDirectoryPage', () => {
    const homeHtml = renderToStaticMarkup(React.createElement(HomePage));
    const toolsHtml = renderToStaticMarkup(React.createElement(ToolsDirectoryPage));

    expect(homeHtml).toContain('data-icon-category="word"');
    expect(homeHtml).toContain('data-icon-category="excel"');
    expect(homeHtml).toContain('data-icon-category="powerpoint"');
    expect(toolsHtml).toContain('data-icon-category="security"');

    // Verify all 24 cards & detail shells render cleanly with status independence
    TOOLS_REGISTRY.forEach((tool) => {
      const cardHtml = renderToStaticMarkup(React.createElement(ToolCard, { tool }));
      const shellHtml = renderToStaticMarkup(React.createElement(ToolShell, { tool }));
      const headerIconHtml = renderToStaticMarkup(React.createElement(ToolIcon, { tool, variant: 'header' }));

      expect(cardHtml).toContain(`data-icon-category="${tool.iconCategory}"`);
      expect(shellHtml).toContain(`data-icon-category="${tool.iconCategory}"`);
      expect(headerIconHtml).toContain('width="24"');
      expect(cardHtml).toContain('width="22"');

      if (tool.status === 'in-development') {
        expect(cardHtml).toContain('Under development');
      }
    });
  });

  it('enforces exact icon proportions, focus rings, and responsive breakpoints in CSS modules', () => {
    const iconCss = fs.readFileSync(path.resolve(process.cwd(), 'src/components/common/tool-icon.module.css'), 'utf8');
    expect(iconCss).toContain('width: 40px');
    expect(iconCss).toContain('height: 40px');
    expect(iconCss).toContain('border-radius: 11px');
    expect(iconCss).toContain('width: 44px');
    expect(iconCss).toContain('height: 44px');
    expect(iconCss).toContain('@media (max-width: 640px)');
    expect(iconCss).toContain('width: 36px');
    expect(iconCss).toContain('height: 20px');

    const cardCss = fs.readFileSync(path.resolve(process.cwd(), 'src/components/common/tool-card.module.css'), 'utf8');
    expect(cardCss).toContain(':focus-visible');
    expect(cardCss).toContain('var(--tool-accent');

    const toolsCss = fs.readFileSync(path.resolve(process.cwd(), 'src/app/tools/tools.module.css'), 'utf8');
    expect(toolsCss).toContain('grid-template-columns: 1fr');
  });
});
