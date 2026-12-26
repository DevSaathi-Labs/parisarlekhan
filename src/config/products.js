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
      'Browser-first PDF utilities and a guided Smart Assignment workspace that help students manage everyday document tasks.',
    description:
      'Browser-first PDF utilities and a guided Smart Assignment workspace that help students manage everyday document tasks.',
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
      'Discover student offers, understand eligibility and conditions, and continue directly to official provider websites.',
    description:
      'Discover student offers, understand eligibility and conditions, and continue directly to official provider websites.',
    providerNote: 'Providers handle student verification and redemption directly.',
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
      'Compress videos in your browser with simple quality presets, compare results, and download locally with zero uploads.',
    description:
      'Compress videos in your browser with simple quality presets, compare results, and download locally with zero uploads.',
    providerNote: 'Beta · Runs locally in desktop Chromium (8-bit SDR up to 250 MiB).',
    websiteUrl: '/vidcompressor',
    url: '/vidcompressor',
    status: 'live',
    buttonLabel: 'Try VidCompressor',
    ctaLabel: 'Try VidCompressor',
  },
]);
