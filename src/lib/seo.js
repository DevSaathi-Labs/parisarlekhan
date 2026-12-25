/**
 * @fileoverview Single source of truth for DevSaathi Labs SEO, brand facts,
 * product facts, canonical URLs, metadata builders, and JSON-LD entity graphs.
 * No hard-coded hostnames or descriptions should live outside this module.
 */

const rawSiteUrl =
  (typeof process !== 'undefined' && process.env && process.env.NEXT_PUBLIC_SITE_URL) ||
  'https://www.devsaathilabs.com';

export const SITE_URL = rawSiteUrl.replace(/\/+$/, '');

export const IS_PREVIEW_DEPLOYMENT = Boolean(
  typeof process !== 'undefined' &&
    process.env &&
    (process.env.NEXT_PUBLIC_NOINDEX === '1' ||
      process.env.VERCEL_ENV === 'preview' ||
      process.env.VERCEL_ENV === 'development'),
);

export const COMPANY_FACTS = Object.freeze({
  name: 'DevSaathi Labs',
  legalName: 'DevSaathi Labs',
  alternateNames: Object.freeze([
    'DevSaathi Labs',
    'Dev Saathi Labs',
    'DevSaathiLabs',
    'devsaathilabs',
    'devsaathi labs',
    'devsathi labs',
    'devsaathlabs',
  ]),
  officialDescription:
    'At DevSaathi Labs, we build digital tools that make everyday tasks easier, save you time, and help you focus on what matters most.',
  shortDescription:
    'DevSaathi Labs is a technology company that builds digital tools for students and professionals, so everyday tasks take less time.',
  tagline: 'With you, with your dreams.',
  contactEmail:
    (typeof process !== 'undefined' && process.env && process.env.NEXT_PUBLIC_SUPPORT_EMAIL) ||
    'feedback.devsaathilabs@gmail.com',
  market: 'India first, usable globally',
  ogImage: '/og-image.jpg',
  logo512: '/logo-512.png',
});

export const PRODUCT_FACTS = Object.freeze({
  parisarlekhan: Object.freeze({
    id: 'parisarlekhan',
    name: 'ParisarLekhan',
    route: '/tools',
    shortDescription:
      'Edit, merge, split, compress, rotate, crop, and convert PDF files directly in your browser with zero file uploads.',
    applicationCategory: 'ProductivityApplication',
    operatingSystem: 'Web',
  }),
  studo: Object.freeze({
    id: 'studo',
    name: 'Studo',
    route: '/offers',
    shortDescription:
      'A directory where students find discounts offered by companies using their student or college ID, with India as the default.',
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Web',
  }),
  vidcompressor: Object.freeze({
    id: 'vidcompressor',
    name: 'VidCompressor',
    route: '/vidcompressor',
    shortDescription:
      'Compress 8-bit SDR videos locally in desktop Chromium browsers using WebCodecs and Mediabunny with zero file uploads.',
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Web',
  }),
});

export const AI_CRAWLERS = Object.freeze([
  'OAI-SearchBot',
  'GPTBot',
  'ClaudeBot',
  'PerplexityBot',
  'Google-Extended',
  'Applebot-Extended',
]);

export const ROUTE_LAST_MODIFIED = Object.freeze({
  '': '2026-12-15',
  '/about': '2026-12-15',
  '/contact': '2026-12-15',
  '/privacy': '2026-12-14',
  '/terms': '2026-12-14',
  '/tools': '2026-12-15',
  '/smart-assignment': '2026-12-10',
  '/tools/contact': '2026-12-10',
  '/tools/privacy': '2026-12-14',
  '/tools/terms': '2026-12-14',
  '/offers': '2026-12-15',
  '/offers/all': '2026-12-15',
  '/offers/category': '2026-12-15',
  '/offers/how-we-verify': '2026-12-15',
  '/offers/contact': '2026-12-10',
  '/offers/privacy': '2026-12-14',
  '/offers/terms': '2026-12-14',
  '/vidcompressor': '2026-12-24',
  '/vidcompressor/privacy': '2026-12-24',
});

export const PAGE_SEO = Object.freeze({
  home: Object.freeze({
    title: 'DevSaathi Labs',
    description: COMPANY_FACTS.officialDescription,
    path: '/',
  }),
  parisarlekhan: Object.freeze({
    title: 'ParisarLekhan | Edit PDFs online | DevSaathi Labs',
    description:
      'Edit, merge, split, compress, rotate, crop, and convert PDF files in your browser with zero uploads. Built by DevSaathi Labs.',
    path: '/tools',
  }),
  studo: Object.freeze({
    title: 'Studo | Student discounts in one place | DevSaathi Labs',
    description:
      'Find student discounts and offers from official companies using your student or college ID, with India first and global listings.',
    path: '/offers',
  }),
  about: Object.freeze({
    title: 'About | DevSaathi Labs',
    description:
      'DevSaathi Labs is a technology company building ParisarLekhan, Studo, and VidCompressor for students and professionals.',
    path: '/about',
  }),
  vidcompressor: Object.freeze({
    title: 'VidCompressor | Browser Video Compressor | DevSaathi Labs',
    description:
      'Compress 8-bit SDR videos locally in desktop Chromium using WebCodecs and Mediabunny. Your video files never leave your device.',
    path: '/vidcompressor',
  }),
  vidcompressorPrivacy: Object.freeze({
    title: 'VidCompressor Privacy | DevSaathi Labs',
    description:
      'Verified local-first privacy behavior of VidCompressor: browser-only WebCodecs processing in a Web Worker with zero uploads.',
    path: '/vidcompressor/privacy',
  }),
  contact: Object.freeze({
    title: 'Contact | DevSaathi Labs',
    description:
      'Contact DevSaathi Labs by email at feedback.devsaathilabs@gmail.com for questions or feedback about ParisarLekhan and Studo.',
    path: '/contact',
  }),
  privacy: Object.freeze({
    title: 'Privacy Policy | DevSaathi Labs',
    description:
      'Read the Privacy Policy for DevSaathi Labs, ParisarLekhan browser-local PDF tools, and the Studo student discount directory.',
    path: '/privacy',
  }),
  terms: Object.freeze({
    title: 'Terms of Service | DevSaathi Labs',
    description:
      'Read the Terms of Service governing DevSaathi Labs websites, ParisarLekhan PDF utilities, and Studo student offer listings.',
    path: '/terms',
  }),
});

export const ORG_ENTITY_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ENTITY_ID = `${SITE_URL}/#website`;

export function buildCanonicalUrl(path = '/') {
  const normalized = path === '/' ? '' : path.startsWith('/') ? path : `/${path}`;
  return `${SITE_URL}${normalized}`;
}

export function buildOrganizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORG_ENTITY_ID,
    name: COMPANY_FACTS.name,
    alternateName: [...COMPANY_FACTS.alternateNames],
    url: `${SITE_URL}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}${COMPANY_FACTS.logo512}`,
      width: 512,
      height: 512,
    },
    description: COMPANY_FACTS.shortDescription,
    slogan: COMPANY_FACTS.tagline,
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: COMPANY_FACTS.contactEmail,
      },
    ],
  };
}

export function buildWebSiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': WEBSITE_ENTITY_ID,
    name: COMPANY_FACTS.name,
    alternateName: [...COMPANY_FACTS.alternateNames],
    url: `${SITE_URL}/`,
    publisher: { '@id': ORG_ENTITY_ID },
    inLanguage: 'en',
  };
}

export function buildSoftwareAppJsonLd(productKey) {
  const product = PRODUCT_FACTS[productKey];
  if (!product) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: product.name,
    description: product.shortDescription,
    url: buildCanonicalUrl(product.route),
    applicationCategory: product.applicationCategory,
    operatingSystem: product.operatingSystem,
    publisher: { '@id': ORG_ENTITY_ID },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'INR',
    },
  };
}

export function buildBreadcrumbJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : buildCanonicalUrl(item.url),
    })),
  };
}

export function buildFaqJsonLd(faqs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };
}

export function serializeJsonLd(payload) {
  return JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
