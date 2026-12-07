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
    description:
      'Browser-first PDF utilities and a guided Smart Assignment workspace that run locally.',
    category: 'Document productivity',
    logo: '/logo.png',
    image: '/images/products/tools-directory.png',
    imageAlt: 'ParisarLekhan browser-first PDF tools directory',
    secondaryImage: '/images/products/smart-assignment.png',
    secondaryImageAlt: 'ParisarLekhan Smart Assignment workflow',
    url: 'https://parisarlekhan.vercel.app/',
    status: 'live',
    statusLabel: 'LIVE',
    ctaLabel: 'Explore ParisarLekhan',
  },
]);
