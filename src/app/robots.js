import { AI_CRAWLERS, SITE_URL } from '@/lib/seo.js';

export const dynamic = 'force-static';

export default function robots() {
  const commonDisallow = ['/admin/', '/api/', '/*?*q='];

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: commonDisallow,
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: commonDisallow,
      },
      {
        userAgent: 'Bingbot',
        allow: '/',
        disallow: commonDisallow,
      },
      ...AI_CRAWLERS.map((userAgent) => ({
        userAgent,
        allow: '/',
        disallow: commonDisallow,
      })),
    ],
    sitemap: [
      `${SITE_URL}/sitemap.xml`,
      `${SITE_URL}/convertonlinething/sitemap.xml`,
    ],
  };
}
