import { TOOLS_REGISTRY } from '@/config/tools.js';
import { SITE_CONFIG } from '@/config/site.js';

export const dynamic = 'force-static';

const LAST_MODIFIED = '2026-12-10';

export default function sitemap() {
  const baseUrl = SITE_CONFIG.canonicalUrl;

  const staticRoutes = [
    '',
    '/smart-assignment',
    '/tools',
    '/offers',
    '/offers/all',
    '/offers/category',
    '/offers/detail',
    '/offers/how-we-verify',
    '/offers/report',
    '/about',
    '/privacy',
    '/terms',
    '/contact',
    '/tools/privacy',
    '/tools/terms',
    '/tools/contact',
    '/offers/privacy',
    '/offers/terms',
    '/offers/contact',
    '/feedback',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: LAST_MODIFIED,
    changeFrequency: 'weekly',
    priority: route === '' ? 1.0 : 0.8,
  }));

  // Only list canonical, indexable, live tool pages (exclude under-development noindex pages)
  const toolRoutes = TOOLS_REGISTRY.filter((tool) => tool.status === 'available').map((tool) => ({
    url: `${baseUrl}/tools/${tool.slug}`,
    lastModified: LAST_MODIFIED,
    changeFrequency: 'monthly',
    priority: 0.9,
  }));

  return [...staticRoutes, ...toolRoutes];
}
