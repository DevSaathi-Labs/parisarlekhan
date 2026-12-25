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
    category: 'Document Productivity',
    shortDescription:
      'Edit, merge, split, and convert PDFs right in your browser, plus a guided Smart Assignment workspace.',
    description:
      'Edit, merge, split, and convert PDFs right in your browser, plus a guided Smart Assignment workspace.',
    websiteUrl: '/tools',
    url: '/tools',
    status: 'live',
    buttonLabel: 'Explore ParisarLekhan',
    ctaLabel: 'Explore ParisarLekhan',
  },
  {
    id: 'studo',
    number: '02',
    name: 'Studo',
    category: 'Student Benefits',
    shortDescription:
      'Find student discounts, free plans, and credits from official providers, all in one place.',
    description:
      'Find student discounts, free plans, and credits from official providers, all in one place.',
    websiteUrl: studoDestinationUrl,
    url: studoDestinationUrl,
    status: 'live',
    buttonLabel: 'Explore Studo',
    ctaLabel: 'Explore Studo',
  },
  {
    id: 'vidcompressor',
    number: '03',
    name: 'VidCompressor',
    category: 'Video Compression',
    shortDescription:
      'Shrink video files right in your browser with simple presets and no uploads.',
    description:
      'Shrink video files right in your browser with simple presets and no uploads.',
    websiteUrl: '/vidcompressor',
    url: '/vidcompressor',
    status: 'live',
    buttonLabel: 'Try VidCompressor',
    ctaLabel: 'Try VidCompressor',
  },
]);
