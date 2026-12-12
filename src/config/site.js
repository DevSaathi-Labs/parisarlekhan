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
  canonicalUrl: 'https://devsaathilabs.com',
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

/**
 * Builds per-page SEO metadata with unique canonical, og:url, title, description, and og:image.
 *
 * @param {Object} params
 * @param {string} params.title
 * @param {string} params.description
 * @param {string} [params.path='/']
 * @param {string} [params.ogImage='/previews/tools-directory.png']
 */
export function buildPageMetadata({
  title,
  description,
  path = '/',
  ogImage = '/og-image.jpg',
  robots,
}) {
  const normalizedPath = path === '/' ? '' : path.startsWith('/') ? path : `/${path}`;
  const fullUrl = `${SITE_CONFIG.canonicalUrl}${normalizedPath}`;
  const imageUrl = ogImage.startsWith('http') ? ogImage : `${SITE_CONFIG.canonicalUrl}${ogImage}`;
  const fullOgTitle = normalizedPath === '' ? title : `${title} | DevSaathi Labs`;

  return {
    title,
    description,
    ...(robots ? { robots } : {}),
    alternates: {
      canonical: fullUrl,
    },
    openGraph: {
      title: fullOgTitle,
      description,
      url: fullUrl,
      siteName: 'DevSaathi Labs',
      locale: 'en_US',
      type: 'website',
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: fullOgTitle,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullOgTitle,
      description,
      images: [imageUrl],
    },
  };
}

/**
 * Serializes JSON-LD payloads safely for inline <script type="application/ld+json">
 * by escaping HTML-significant characters so strings cannot break out of the script tag.
 *
 * @param {unknown} payload
 * @returns {string}
 */
export function serializeJsonLd(payload) {
  return JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
