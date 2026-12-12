import { SITE_CONFIG } from '@/config/site.js';

export const dynamic = 'force-static';

export default function robots() {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin/'],
    },
    sitemap: `${SITE_CONFIG.canonicalUrl}/sitemap.xml`,
  };
}
