/**
 * @fileoverview Central product portfolio registry for DevSaathi Labs.
 * Stores verified independent products shown in the parent company catalog.
 * Adding another verified product with status 'live' renders it automatically
 * in the responsive ProductCard grid without modifying page layout code.
 */

export const COMPANY_PRODUCTS = Object.freeze([
  {
    id: 'parisarlekhan',
    number: '01',
    name: 'ParisarLekhan',
    category: 'Document Productivity',
    shortDescription:
      'Browser-first PDF utilities and a guided Smart Assignment workspace that help students manage everyday document tasks.',
    description:
      'Browser-first PDF utilities and a guided Smart Assignment workspace that help students manage everyday document tasks.',
    websiteUrl: '/tools',
    url: '/tools',
    status: 'live',
    statusLabel: 'LIVE',
    logo: '/logo.png',
    buttonLabel: 'Explore ParisarLekhan',
    ctaLabel: 'Explore ParisarLekhan',
  },
]);
