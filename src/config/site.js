/**
 * @fileoverview Central site and navigation configuration for ParisarLekhan.
 * Contains product metadata, canonical placeholders, navigation links, and pilot feedback destinations.
 */

import {
  COMPANY_FACTS,
  IS_PREVIEW_DEPLOYMENT,
  SITE_URL,
  buildCanonicalUrl,
  serializeJsonLd,
} from '@/lib/seo.js';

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

const rawSupportEmail = COMPANY_FACTS.contactEmail;

export const SITE_CONFIG = Object.freeze({
  name: 'ParisarLekhan',
  companyName: COMPANY_FACTS.name,
  slug: 'parisar-lekhan',
  version: '0.1.0',
  tagline: COMPANY_FACTS.tagline,
  description: COMPANY_FACTS.officialDescription,
  canonicalUrl: SITE_URL,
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
  ogImage = COMPANY_FACTS.ogImage,
  robots,
}) {
  const normalizedPath = path === '/' ? '' : path.startsWith('/') ? path : `/${path}`;
  const fullUrl = buildCanonicalUrl(path);
  const imageUrl = ogImage.startsWith('http') ? ogImage : buildCanonicalUrl(ogImage);
  const hasBrandSuffix = title.includes(COMPANY_FACTS.name);
  const fullOgTitle =
    normalizedPath === '' || hasBrandSuffix ? title : `${title} | ${COMPANY_FACTS.name}`;
  const effectiveRobots = IS_PREVIEW_DEPLOYMENT
    ? { index: false, follow: false }
    : robots;

  return {
    title,
    description,
    ...(effectiveRobots ? { robots: effectiveRobots } : {}),
    alternates: {
      canonical: fullUrl,
    },
    openGraph: {
      title: fullOgTitle,
      description,
      url: fullUrl,
      siteName: COMPANY_FACTS.name,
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

export { serializeJsonLd };
