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

const convertOnlineThingExternalUrl = resolveVerifiedExternalUrl(
  process.env.NEXT_PUBLIC_CONVERTONLINETHING_URL,
);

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
  {
    id: 'audio-enhancer',
    number: '04',
    name: 'Audio Enhancer',
    category: 'Audio Enhancement',
    shortDescription:
      'Improve voice recordings with audio noise reduction and speech enhancement.',
    description:
      'Improve voice recordings with audio noise reduction and speech enhancement.',
    providerNote:
      'In development — uses a dedicated private backend (DeepFilterNet3); not yet live.',
    websiteUrl: '/audio-enhancer',
    url: '/audio-enhancer',
    status: 'in_development',
    buttonLabel: 'Open Audio Enhancer',
    ctaLabel: 'Open Audio Enhancer',
  },
  {
    id: 'convertonlinething',
    number: '05',
    name: 'convertonlinething',
    category: 'Media Conversion & Editing',
    shortDescription:
      'Convert and transform audio, video and images with practical tools designed for everyday creators.',
    description:
      'Create music videos, extract audio, convert formats and customize your media through simple workflows.',
    providerNote: convertOnlineThingExternalUrl
      ? undefined
      : 'Deployment pending — set NEXT_PUBLIC_CONVERTONLINETHING_URL to activate the live link.',
    websiteUrl: convertOnlineThingExternalUrl,
    url: convertOnlineThingExternalUrl,
    status: convertOnlineThingExternalUrl ? 'live' : 'in_development',
    buttonLabel: 'Explore convertonlinething',
    ctaLabel: 'Explore convertonlinething',
  },
]);
