/**
 * @fileoverview Central site and navigation configuration for ParisarLekhan.
 * Contains product metadata, canonical placeholders, and navigation links.
 */

import {
  COMPANY_FACTS,
  IS_PREVIEW_DEPLOYMENT,
  SITE_URL,
  buildCanonicalUrl,
  serializeJsonLd,
} from '@/lib/seo.js';

const rawSupportEmail = COMPANY_FACTS.contactEmail;

export const SITE_CONFIG = Object.freeze({
  name: 'ParisarLekhan',
  companyName: COMPANY_FACTS.name,
  slug: 'parisar-lekhan',
  version: '0.1.0',
  tagline: COMPANY_FACTS.tagline,
  description: COMPANY_FACTS.officialDescription,
  canonicalUrl: SITE_URL,
  supportEmail: rawSupportEmail,
  githubIssuesUrl: 'https://github.com/parisarlekhan/parisarlekhan/issues',
  navigation: Object.freeze([
    { label: 'Home', href: '/' },
    { label: 'Tools', href: '/tools' },
    { label: 'FAQ', href: '/#faq' },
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
