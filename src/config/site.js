/**
 * @fileoverview Central site and navigation configuration for ParisarLekhan.
 * Contains product metadata, canonical placeholders, navigation links, and pilot feedback destinations.
 */

const envBetaFeedbackUrl =
  typeof process !== 'undefined' && process.env && process.env.NEXT_PUBLIC_BETA_FEEDBACK_URL !== undefined
    ? process.env.NEXT_PUBLIC_BETA_FEEDBACK_URL
    : undefined;

const envPilotFeedbackUrl =
  typeof process !== 'undefined' && process.env && process.env.NEXT_PUBLIC_PILOT_FEEDBACK_URL !== undefined
    ? process.env.NEXT_PUBLIC_PILOT_FEEDBACK_URL
    : undefined;

const rawPilotFeedbackUrl =
  envBetaFeedbackUrl !== undefined
    ? envBetaFeedbackUrl
    : envPilotFeedbackUrl !== undefined
    ? envPilotFeedbackUrl
    : 'https://forms.gle/YDdbKAoACJeVnjWbA';

const rawSupportEmail =
  typeof process !== 'undefined' && process.env && process.env.NEXT_PUBLIC_SUPPORT_EMAIL !== undefined
    ? process.env.NEXT_PUBLIC_SUPPORT_EMAIL
    : 'feedback.devsaathilabs@gmail.com';

export const SITE_CONFIG = Object.freeze({
  name: 'ParisarLekhan',
  slug: 'parisar-lekhan',
  version: '0.1.0',
  tagline: 'Browser-first, private PDF utilities',
  description: 'Fast, trustworthy, browser-first PDF and document utility platform. All operations execute directly in your browser.',
  canonicalUrl: 'https://example.com/parisar-lekhan',
  feedbackUrl: '/feedback',
  pilotFeedbackUrl: rawPilotFeedbackUrl,
  betaFeedbackUrl: rawPilotFeedbackUrl,
  supportEmail: rawSupportEmail,
  githubIssuesUrl: 'https://github.com/parisarlekhan/parisarlekhan/issues',
  navigation: Object.freeze([
    { label: 'Home', href: '/' },
    { label: 'Tools', href: '/tools' },
    { label: 'FAQ', href: '/#faq' },
    { label: 'Feedback', href: '/feedback' },
    { label: 'Privacy', href: '/privacy' },
  ]),
});
