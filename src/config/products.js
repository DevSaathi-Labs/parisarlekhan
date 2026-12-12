/**
 * @fileoverview Central product portfolio registry for DevSaathi Labs.
 * Stores verified independent products shown in the parent company catalog.
 * Adding another verified product with status 'live' renders it automatically
 * in the responsive ProductCard grid without modifying page layout code.
 */

function resolveVerifiedExternalUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

const studoExternalUrl = resolveVerifiedExternalUrl(
  process.env.NEXT_PUBLIC_STUDO_URL || process.env.NEXT_PUBLIC_LABHSETU_URL,
);
const studoDestinationUrl = studoExternalUrl || '/offers/all';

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
    url: '/tools',
    status: 'live',
    statusLabel: 'LIVE',
    ctaLabel: 'Explore ParisarLekhan',
  },
  {
    id: 'studo',
    number: '02',
    name: 'Studo',
    description:
      'Discover student offers, understand eligibility and conditions, and claim benefits directly from official provider websites.',
    category: 'Student benefits',
    logo: '/logo.png',
    image: '/images/products/studo-discovery.png',
    imageAlt: 'Studo student benefits discovery catalogue',
    secondaryImage: '/images/products/studo-filters.png',
    secondaryImageAlt: 'Studo country and eligibility filters view',
    url: studoDestinationUrl,
    status: 'live',
    statusLabel: 'LIVE',
    ctaLabel: 'Explore Studo',
  },
]);
