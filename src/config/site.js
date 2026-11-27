/**
 * @fileoverview Central site and navigation configuration for ParisarLekhan.
 * Contains product metadata, canonical placeholders, navigation links, and support placeholders.
 */

export const SITE_CONFIG = Object.freeze({
  name: 'ParisarLekhan',
  slug: 'parisar-lekhan',
  tagline: 'Browser-first, private PDF utilities',
  description: 'Fast, trustworthy, browser-first PDF and document utility platform. All operations execute directly in your browser. Zero cloud uploads.',
  canonicalUrl: 'https://example.com/parisar-lekhan',
  feedbackUrl: '/feedback',
  supportEmail: 'feedback@parisarlekhan.local',
  githubIssuesUrl: 'https://github.com/parisarlekhan/parisarlekhan/issues',
  navigation: Object.freeze([
    { label: 'Home', href: '/' },
    { label: 'Tools', href: '/tools' },
    { label: 'FAQ', href: '/#faq' },
    { label: 'Feedback', href: '/feedback' },
    { label: 'Privacy', href: '/privacy' },
  ]),
});
