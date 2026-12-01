import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';

// Provide React global for Vitest's classic JSX transform in Node environment
globalThis.React = React;

import { SITE_CONFIG } from '@/config/site.js';
import FeedbackPage from '@/app/feedback/page.jsx';
import ContactPage from '@/app/contact/page.jsx';
import { FeedbackForm } from '@/components/common/feedback-form.jsx';
import {
  FEEDBACK_TEXT_LIMITS,
  ISSUE_CATEGORIES,
  ISSUE_SEVERITIES,
  ISSUE_FREQUENCIES,
  resolvePilotFeedbackUrl,
  sanitizeFeedbackText,
  isValidOptionalEmail,
  buildSupportMailtoHref,
  detectBrowserFromUA,
  detectOsCategoryFromUA,
  detectDeviceCategoryFromUA,
  collectTechnicalContext,
  validateBetaForm,
  formatBetaReport,
  buildBetaSubmissionPayload,
  executeBetaSubmission,
} from '@/utils/feedback-helpers.js';

describe('Beta Feedback Configuration & URL Resolution', () => {
  it('configures owner-supplied Google Form URL, app version, and support email in SITE_CONFIG', () => {
    expect(SITE_CONFIG.version).toBe('0.1.0');
    expect(SITE_CONFIG.betaFeedbackUrl).toBe('https://forms.gle/YDdbKAoACJeVnjWbA');
    expect(SITE_CONFIG.pilotFeedbackUrl).toBe('https://forms.gle/YDdbKAoACJeVnjWbA');
    expect(SITE_CONFIG.supportEmail).toBe('feedback.devsaathilabs@gmail.com');
    expect(SITE_CONFIG.supportEmail).not.toContain('.local');
  });

  it('distinguishes Google Form external links from HTTPS JSON API endpoints', () => {
    expect(resolvePilotFeedbackUrl('https://forms.gle/YDdbKAoACJeVnjWbA')).toEqual({
      isConfigured: true,
      mode: 'external-form',
      url: 'https://forms.gle/YDdbKAoACJeVnjWbA',
      reason: 'configured',
    });

    expect(resolvePilotFeedbackUrl('https://docs.google.com/forms/d/e/1FAIpQLScExample/viewform')).toEqual({
      isConfigured: true,
      mode: 'external-form',
      url: 'https://docs.google.com/forms/d/e/1FAIpQLScExample/viewform',
      reason: 'configured',
    });

    expect(resolvePilotFeedbackUrl('https://api.parisarlekhan.org/beta-feedback')).toEqual({
      isConfigured: true,
      mode: 'endpoint',
      url: 'https://api.parisarlekhan.org/beta-feedback',
      reason: 'configured',
    });
  });

  it('rejects missing, non-HTTPS, and javascript URLs cleanly', () => {
    expect(resolvePilotFeedbackUrl('')).toEqual({
      isConfigured: false,
      mode: 'unconfigured',
      url: null,
      reason: 'missing',
    });
    expect(resolvePilotFeedbackUrl(null)).toEqual({
      isConfigured: false,
      mode: 'unconfigured',
      url: null,
      reason: 'missing',
    });
    expect(resolvePilotFeedbackUrl('http://forms.gle/insecure')).toEqual({
      isConfigured: false,
      mode: 'unconfigured',
      url: null,
      reason: 'malformed',
    });
    expect(resolvePilotFeedbackUrl('javascript:alert(1)')).toEqual({
      isConfigured: false,
      mode: 'unconfigured',
      url: null,
      reason: 'malformed',
    });
  });

  it('constructs properly encoded non-anonymous mailto URLs', () => {
    const href = buildSupportMailtoHref('feedback.devsaathilabs@gmail.com', '[Beta Issue] Merge PDF', 'Details here');
    expect(href).toContain('mailto:feedback.devsaathilabs@gmail.com');
    expect(href).toContain('subject=%5BBeta+Issue%5D+Merge+PDF');
    expect(href).toContain('body=Details+here');
    expect(buildSupportMailtoHref('')).toBeNull();
  });
});

describe('Input Sanitization, Email Validation & Technical Context', () => {
  it('strips angle brackets and control characters and enforces max lengths', () => {
    const dirty = 'Hello <script>alert(1)</script>\x07 world';
    expect(sanitizeFeedbackText(dirty)).toBe('Hello scriptalert(1)/script world');
    expect(sanitizeFeedbackText('a'.repeat(2000), FEEDBACK_TEXT_LIMITS.longTextMax).length).toBe(
      FEEDBACK_TEXT_LIMITS.longTextMax,
    );
  });

  it('validates optional contact email accurately while allowing blank anonymous mode', () => {
    expect(isValidOptionalEmail('')).toBe(true);
    expect(isValidOptionalEmail('   ')).toBe(true);
    expect(isValidOptionalEmail('student@college.edu')).toBe(true);
    expect(isValidOptionalEmail('not-an-email')).toBe(false);
    expect(isValidOptionalEmail('bad@domain')).toBe(false);
  });

  it('detects browser + version, OS category, and device category accurately from user agents', () => {
    const androidUa =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.122 Mobile Safari/537.36';
    expect(detectBrowserFromUA(androidUa)).toBe('Chrome 126.0');
    expect(detectOsCategoryFromUA(androidUa)).toBe('Android');
    expect(detectDeviceCategoryFromUA(androidUa, 390)).toBe('Android phone');

    const macSafariUa =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
    expect(detectBrowserFromUA(macSafariUa)).toBe('Safari 17.5');
    expect(detectOsCategoryFromUA(macSafariUa)).toBe('macOS');
    expect(detectDeviceCategoryFromUA(macSafariUa, 1440)).toBe('Laptop / Desktop');
  });

  it('collects automatic diagnostic context with zero document filenames, PDF text, passwords, or cookies', () => {
    const ctx = collectTechnicalContext({
      appVersion: '0.1.0',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0 Safari/537.36',
      viewportWidth: 360,
      viewportHeight: 800,
      toolRoute: '/tools/merge-pdf',
      timestamp: '2026-12-01T10:00:00.000Z',
    });

    expect(ctx).toEqual({
      appVersion: '0.1.0',
      browser: 'Chrome 126.0',
      osCategory: 'Windows',
      deviceCategory: 'Mobile phone',
      viewport: '360x800px',
      toolRoute: '/tools/merge-pdf',
      timestamp: '2026-12-01T10:00:00.000Z',
    });
    const keys = Object.keys(ctx);
    expect(keys).not.toContain('filename');
    expect(keys).not.toContain('fileContent');
    expect(keys).not.toContain('cookies');
    expect(keys).not.toContain('password');
  });
});

describe('Dual-Path Validation & Formatting (Feedback & Issue)', () => {
  it('validates Share Feedback required fields, ease rating range, character caps, and optional email', () => {
    const emptyRes = validateBetaForm('feedback', {});
    expect(emptyRes.isValid).toBe(false);
    expect(Object.keys(emptyRes.errors)).toEqual(
      expect.arrayContaining(['toolUsed', 'easeRating', 'wouldUseAgain', 'workedWell']),
    );

    const invalidRating = validateBetaForm('feedback', {
      toolUsed: 'Merge PDF',
      easeRating: '9',
      workedWell: 'Fast',
      couldImprove: 'Nothing',
      wouldUseAgain: 'yes',
      contactEmail: 'invalid-email',
    });
    expect(invalidRating.isValid).toBe(false);
    expect(invalidRating.errors.easeRating).toBeDefined();
    expect(invalidRating.errors.contactEmail).toBeDefined();

    const validRes = validateBetaForm('feedback', {
      toolUsed: 'Merge PDF',
      easeRating: '5',
      workedWell: 'Worked offline immediately.',
      couldImprove: '',
      wouldUseAgain: 'yes',
      suggestions: 'Keep keyboard focus rings visible.',
      contactEmail: '',
    });
    expect(validRes.isValid).toBe(true);
    expect(validRes.errors).toEqual({});
  });

  it('validates Report an Issue required fields, categories, frequencies, severities, and length caps', () => {
    expect(ISSUE_CATEGORIES).toContain('PDF processing');
    expect(ISSUE_FREQUENCIES).toContain('Every time');
    expect(ISSUE_SEVERITIES.map((s) => s.value)).toEqual(['Minor', 'Moderate', 'Major', 'Critical']);

    const emptyIssue = validateBetaForm('issue', {});
    expect(emptyIssue.isValid).toBe(false);
    expect(Object.keys(emptyIssue.errors)).toEqual(
      expect.arrayContaining(['toolAffected', 'issueCategory', 'severity', 'whatHappened']),
    );

    const tooLong = validateBetaForm('issue', {
      toolAffected: 'Compress PDF',
      issueCategory: 'Download',
      frequency: 'Every time',
      severity: 'Major',
      whatHappened: 'x'.repeat(FEEDBACK_TEXT_LIMITS.longTextMax + 1),
    });
    expect(tooLong.isValid).toBe(false);
    expect(tooLong.errors.whatHappened).toContain(String(FEEDBACK_TEXT_LIMITS.longTextMax));
  });

  it('formats feedback & issue reports cleanly highlighting anonymous vs non-anonymous status', () => {
    const ctx = collectTechnicalContext({
      appVersion: '0.1.0',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0) Firefox/128.0',
      viewportWidth: 1280,
      viewportHeight: 720,
      toolRoute: '/tools/split-pdf',
      timestamp: '2026-12-01T10:15:00.000Z',
    });

    const anonReport = formatBetaReport(
      'issue',
      {
        toolAffected: 'Split PDF',
        issueCategory: 'Download',
        frequency: 'Every time',
        severity: 'Major',
        whatHappened: 'ZIP download did not start on tap.',
        expectedBehaviour: 'ZIP downloads.',
        actualBehaviour: 'Nothing downloaded.',
        stepsToReproduce: '1. Select range 2. Tap download',
      },
      ctx,
    );
    expect(anonReport).toContain('ParisarLekhan Issue Report');
    expect(anonReport).toContain('Contact: Not provided (default anonymous mode)');
    expect(anonReport).toContain('Route: /tools/split-pdf');
    expect(anonReport).toContain('Browser: Firefox 128');

    const namedFeedback = formatBetaReport(
      'feedback',
      {
        toolUsed: 'Smart Assignment',
        easeRating: '4',
        workedWell: 'Very clear',
        couldImprove: 'Larger mobile font',
        wouldUseAgain: 'yes',
        contactEmail: 'student@example.edu',
      },
      ctx,
    );
    expect(namedFeedback).toContain('ParisarLekhan Beta Feedback');
    expect(namedFeedback).toContain('non-anonymous): student@example.edu');
  });
});

describe('Submission Transport, Duplicate Prevention & Error Recovery', () => {
  const validFeedback = {
    toolUsed: 'Merge PDF',
    easeRating: '5',
    workedWell: 'Instant merge.',
    couldImprove: 'Show page count earlier.',
    wouldUseAgain: 'yes',
    suggestions: '',
    contactEmail: '',
  };

  const sampleContext = collectTechnicalContext({
    appVersion: '0.1.0',
    userAgent: 'Mozilla/5.0 Chrome/126.0',
    viewportWidth: 1024,
    viewportHeight: 768,
    toolRoute: '/tools/merge-pdf',
    timestamp: '2026-12-01T10:30:00.000Z',
  });

  it('builds sanitized structured JSON payload without file data', () => {
    const payload = buildBetaSubmissionPayload('feedback', validFeedback, sampleContext);
    expect(payload).toEqual({
      type: 'feedback',
      contactEmail: null,
      isAnonymous: true,
      toolUsed: 'Merge PDF',
      easeRating: 5,
      workedWell: 'Instant merge.',
      couldImprove: 'Show page count earlier.',
      wouldUseAgain: 'yes',
      suggestions: '',
      technicalContext: sampleContext,
    });
  });

  it('submits cleanly to verified HTTPS JSON endpoint and confirms only after HTTP 2xx', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const destination = resolvePilotFeedbackUrl('https://feedback.parisarlekhan.org/api/v1/submit');
    const inFlightRef = { current: false };

    const result = await executeBetaSubmission({
      mode: 'feedback',
      values: validFeedback,
      destination,
      context: sampleContext,
      fetchImpl: fetchMock,
      inFlightRef,
    });

    expect(result.status).toBe('submitted');
    expect(inFlightRef.current).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('https://feedback.parisarlekhan.org/api/v1/submit');
  });

  it('prevents duplicate submissions while a request is already in flight', async () => {
    const fetchMock = vi.fn();
    const inFlightRef = { current: true };

    const result = await executeBetaSubmission({
      mode: 'feedback',
      values: validFeedback,
      destination: resolvePilotFeedbackUrl('https://feedback.parisarlekhan.org/api/v1/submit'),
      context: sampleContext,
      fetchImpl: fetchMock,
      inFlightRef,
    });

    expect(result.status).toBe('duplicate-blocked');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns friendly error message and resets flight lock on failure so retry can succeed', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    const inFlightRef = { current: false };

    const failed = await executeBetaSubmission({
      mode: 'feedback',
      values: validFeedback,
      destination: resolvePilotFeedbackUrl('https://feedback.parisarlekhan.org/api/v1/submit'),
      context: sampleContext,
      fetchImpl: fetchMock,
      inFlightRef,
    });

    expect(failed.status).toBe('error');
    expect(failed.errorMessage).toBe("We couldn't submit your feedback. Please try again.");
    expect(inFlightRef.current).toBe(false);
  });

  it('opens Google Form honestly without faking completed submission, and handles blocked popups', async () => {
    const copyMock = vi.fn().mockResolvedValue(true);
    const openOk = vi.fn().mockReturnValue(true);
    const destination = resolvePilotFeedbackUrl('https://forms.gle/YDdbKAoACJeVnjWbA');

    const openedResult = await executeBetaSubmission({
      mode: 'feedback',
      values: validFeedback,
      destination,
      context: sampleContext,
      copyToClipboard: copyMock,
      openExternalUrl: openOk,
    });

    expect(openedResult.status).toBe('external-opened');
    expect(openedResult.copied).toBe(true);
    expect(openOk).toHaveBeenCalledWith('https://forms.gle/YDdbKAoACJeVnjWbA');

    const openBlocked = vi.fn().mockReturnValue(false);
    const blockedResult = await executeBetaSubmission({
      mode: 'feedback',
      values: validFeedback,
      destination,
      context: sampleContext,
      copyToClipboard: copyMock,
      openExternalUrl: openBlocked,
    });
    expect(blockedResult.status).toBe('external-blocked');
  });

  it('never submits when validation fails or destination URL is unconfigured', async () => {
    const transport = vi.fn();
    const invalidRes = await executeBetaSubmission({
      mode: 'feedback',
      values: { toolUsed: '' },
      destination: resolvePilotFeedbackUrl('https://feedback.parisarlekhan.org/api/v1/submit'),
      context: sampleContext,
      onSubmitFeedback: transport,
    });
    expect(invalidRes.status).toBe('validation-error');
    expect(transport).not.toHaveBeenCalled();

    const unconfiguredRes = await executeBetaSubmission({
      mode: 'feedback',
      values: validFeedback,
      destination: resolvePilotFeedbackUrl(''),
      context: sampleContext,
    });
    expect(unconfiguredRes.status).toBe('unconfigured');
  });
});

describe('Rendered Feedback UI, Privacy, Accessibility & Responsive Design', () => {
  it('renders /feedback page copy ("Help us make it better.") and both landing paths without file inputs', () => {
    const html = renderToStaticMarkup(React.createElement(FeedbackPage));
    expect(html).toContain('Help us make it better.');
    expect(html).toContain("Tell us what worked, what didn&#x27;t, and what we should improve.");
    expect(html).toContain('Share Feedback');
    expect(html).toContain('Report an Issue');
    expect(html).toContain('How to share feedback');
    expect(html).toContain('How to report an issue');
    expect(html).toContain('Anonymous by default');
    expect(html).toContain('Please don&#x27;t include passwords, personal documents or sensitive information');
    expect(html).not.toMatch(/type="file"/i);
  });

  it('renders Share Feedback form cleanly with accessible labels, diagnostic context, and no file upload', () => {
    const html = renderToStaticMarkup(
      React.createElement(FeedbackForm, {
        initialPath: 'feedback',
        initialTool: 'Merge PDF',
        feedbackFormUrl: 'https://forms.gle/YDdbKAoACJeVnjWbA',
        supportEmail: 'feedback.devsaathilabs@gmail.com',
      }),
    );

    expect(html).toContain('for="feedback-tool-used"');
    expect(html).toContain('Ease-of-use rating');
    expect(html).toContain('Would you use this tool again?');
    expect(html).toContain('What worked well');
    expect(html).toContain('What could be improved');
    expect(html).toContain('Optional contact email (leave blank to stay anonymous)');
    expect(html).toContain('Automatic diagnostic context (visible, zero files)');
    expect(html).toContain('App Version');
    expect(html).toContain('Send feedback');
    expect(html).toContain('mailto:feedback.devsaathilabs@gmail.com');
    expect(html).toContain('not anonymous');
    expect(html).not.toMatch(/type="file"/i);
  });

  it('renders Report an Issue form cleanly with category, severity, frequency, and reproduction fields', () => {
    const html = renderToStaticMarkup(
      React.createElement(FeedbackForm, {
        initialPath: 'issue',
        initialTool: 'Compress PDF',
        feedbackFormUrl: 'https://feedback.parisarlekhan.org/submit',
        supportEmail: 'feedback.devsaathilabs@gmail.com',
      }),
    );

    expect(html).toContain('for="issue-tool-affected"');
    expect(html).toContain('for="issue-category"');
    expect(html).toContain('for="issue-frequency"');
    expect(html).toContain('Severity');
    expect(html).toContain('Description of what happened');
    expect(html).toContain('Expected behaviour');
    expect(html).toContain('Actual behaviour');
    expect(html).toContain('Steps to reproduce');
    expect(html).toContain('Send issue report');
    expect(html).not.toMatch(/type="file"/i);
  });

  it('renders honest unconfigured state and non-anonymous fallback when feedback URL is missing or invalid', () => {
    const htmlMissing = renderToStaticMarkup(
      React.createElement(FeedbackForm, {
        initialPath: 'feedback',
        feedbackFormUrl: '',
        supportEmail: 'feedback.devsaathilabs@gmail.com',
      }),
    );

    expect(htmlMissing).toContain('Feedback form destination not configured');
    expect(htmlMissing).toContain('NEXT_PUBLIC_BETA_FEEDBACK_URL is not configured');
    expect(htmlMissing).toContain('Email Beta Team (not anonymous)');
    expect(htmlMissing).not.toContain('Send feedback</button>');

    const htmlMalformed = renderToStaticMarkup(
      React.createElement(FeedbackForm, {
        initialPath: 'issue',
        feedbackFormUrl: 'http://insecure.example.com/form',
        supportEmail: 'feedback.devsaathilabs@gmail.com',
      }),
    );

    expect(htmlMalformed).toContain('is not a valid https URL');
  });

  it('ensures /contact page uses the honest support email and avoids deprecated .local addresses', () => {
    const contactHtml = renderToStaticMarkup(React.createElement(ContactPage));
    expect(contactHtml).toContain('feedback.devsaathilabs@gmail.com');
    expect(contactHtml).not.toContain('.local');
  });

  it('provides mobile-responsive breakpoints, touch target sizes, and focus styles in feedback.module.css', () => {
    const cssPath = path.resolve(process.cwd(), 'src/components/common/feedback.module.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    expect(css).toContain('@media (max-width: 720px)');
    expect(css).toContain('min-height: 44px');
    expect(css).toContain(':focus-visible');
    expect(css).toContain('box-sizing: border-box');
    expect(css).toContain('overflow-wrap: anywhere');
  });
});
