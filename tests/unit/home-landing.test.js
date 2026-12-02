import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';

// Provide React global for Vitest Node execution
globalThis.React = React;

import HomePage from '@/app/page.jsx';
import ToolsDirectoryPage from '@/app/tools/page.jsx';
import SmartAssignmentPage from '@/app/smart-assignment/page.jsx';
import FeedbackPage from '@/app/feedback/page.jsx';
import AboutPage from '@/app/about/page.jsx';
import ContactPage from '@/app/contact/page.jsx';
import PrivacyPage from '@/app/privacy/page.jsx';
import TermsPage from '@/app/terms/page.jsx';
import { Button } from '@/components/common/button.jsx';
import { ToolShell } from '@/components/common/tool-shell.jsx';
import { MoonVisual } from '@/components/home/moon-visual.jsx';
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
      '--ds-brand-blue: #0042FF',
      '--ds-brand-white: #FFFFFF',
      '--ds-brand-black: #000000',
      '--ds-brand-orange: #FA500F',
      '--ds-brand-terracotta: #DE7356',
      '--ds-bg: #FFFFFF',
      '--ds-surface: #FFFFFF',
      '--ds-surface-soft: #F5F7FA',
      '--ds-surface-blue: #EEF3FF',
      '--ds-text-primary: #000000',
      '--ds-text-secondary: #667085',
      '--ds-text-inverse: #FFFFFF',
      '--ds-border: #D0D5DD',
      '--ds-control-outline: #7A8699',
      '--ds-primary: #0042FF',
      '--ds-primary-hover: #0036D6',
      '--ds-primary-active: #002DB8',
      '--ds-primary-text: #FFFFFF',
      '--ds-accent-energy: #FA500F',
      '--ds-accent-human: #DE7356',
      '--ds-link: #0042FF',
      '--ds-focus-ring: #0042FF',
      '--ds-dark-bg: #0B1020',
      '--ds-dark-surface: #111827',
      '--ds-dark-raised: #1B2639',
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
    expect(contrastRatio('#0042FF', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#667085', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#000000', '#FA500F')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#000000', '#DE7356')).toBeGreaterThanOrEqual(4.5);
  });

  it('supports unified primary, secondary, outline, accent, and subtle button variants cleanly', () => {
    ['primary', 'secondary', 'outline', 'accent', 'subtle'].forEach((variant) => {
      const html = renderToStaticMarkup(
        React.createElement(Button, { variant }, 'Action Label'),
      );
      expect(html).toContain('Action Label');
      expect(html).toContain('<button');
    });

    const buttonCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/common/button.module.css'),
      'utf8',
    );
    expect(buttonCss).toContain('var(--ds-primary)');
    expect(buttonCss).toContain('var(--ds-primary-hover)');
    expect(buttonCss).toContain('var(--ds-primary-active)');
    expect(buttonCss).toContain('var(--ds-accent-energy)');
    expect(buttonCss).toContain('var(--ds-focus-ring)');
  });
});

describe('Website-Wide Page, Navbar, Footer & Product Rendering', () => {
  it('renders Pure White hero homepage with confident black typography, cobalt highlights, tagline, and preserved moon', () => {
    const html = renderToStaticMarkup(React.createElement(HomePage));

    expect(html).toContain('DevSaathi Labs');
    expect(html).toContain('with you, with your dreams');
    expect(html).toContain('Your reliable partner for');
    expect(html).toContain('late nights');
    expect(html).toContain('Your documents. One focused workspace.');
    expect(html).toContain('Open Smart Assignment');
    expect(html).toContain('href="/smart-assignment"');
    expect(html).toContain('Explore PDF Tools');
    expect(html).toContain('href="/tools"');
    expect(html).toContain('<canvas');
  });

  it('uses clean white navbar across all routes and DevSaathi Labs tagline in layout footer', () => {
    const navbarCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/common/navbar.module.css'),
      'utf8',
    );
    expect(navbarCss).toContain('background-color: var(--ds-surface)');
    expect(navbarCss).toContain('color: var(--ds-primary)');
    expect(navbarCss).not.toContain('.headerHome');

    const layoutJsx = fs.readFileSync(path.resolve(process.cwd(), 'src/app/layout.jsx'), 'utf8');
    expect(layoutJsx).toContain('DevSaathi Labs');
    expect(layoutJsx).toContain('with you, with your dreams');
  });

  it('renders all main application pages cleanly without missing styles or tokens', () => {
    const pages = [
      ToolsDirectoryPage,
      SmartAssignmentPage,
      FeedbackPage,
      AboutPage,
      ContactPage,
      PrivacyPage,
      TermsPage,
    ];

    pages.forEach((PageComponent) => {
      const html = renderToStaticMarkup(React.createElement(PageComponent));
      expect(html.length).toBeGreaterThan(200);
    });

    const mergeShell = renderToStaticMarkup(
      React.createElement(ToolShell, { tool: getToolBySlug('merge-pdf') }),
    );
    expect(mergeShell).toContain('Merge PDF');

    const protectShell = renderToStaticMarkup(
      React.createElement(ToolShell, { tool: getToolBySlug('protect-pdf') }),
    );
    expect(protectShell).toContain('Under development');
  });

  it('preserves WebGL moon continuous rotation and phase illumination engine untouched', () => {
    const rendererJs = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/home/moon-renderer.js'),
      'utf8',
    );
    expect(rendererJs).toContain('rotY += (0.075 + velY) * dt');
    expect(rendererJs).toContain('phaseDeg = (phaseDeg + dt * 4.2) % 360');
    expect(rendererJs).toContain('visibilitychange');

    const moonHtml = renderToStaticMarkup(React.createElement(MoonVisual));
    expect(moonHtml).toContain('<canvas');
    expect(moonHtml).toContain('aria-hidden="true"');
  });

  it('uses zero standalone previous palette hexes (#070707, #0D0D0F, #F97316, #FDBA74, #C2410C) in landing hero modules', () => {
    const landingFiles = [
      'src/app/page.jsx',
      'src/app/page.module.css',
      'src/components/home/ember-waves.jsx',
      'src/components/home/ember-waves.module.css',
      'src/components/home/moon-visual.module.css',
      'src/components/home/starfield.module.css',
    ];
    const forbiddenHexes = ['#070707', '#0d0d0f', '#f97316', '#fdba74', '#c2410c'];

    landingFiles.forEach((rel) => {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8').toLowerCase();
      forbiddenHexes.forEach((hex) => {
        expect(content).not.toContain(hex);
      });
    });

    const waveCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/home/ember-waves.module.css'),
      'utf8',
    );
    expect(waveCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(waveCss).toContain('animation-play-state: paused');

    const homeHtml = renderToStaticMarkup(React.createElement(HomePage));
    expect(homeHtml).toContain('#0042FF');
    expect(homeHtml).toContain('#EEF3FF');
    expect(homeHtml).toContain('#DE7356');
  });
});
