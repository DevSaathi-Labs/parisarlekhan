import { TOOLS_REGISTRY } from '@/config/tools.js';
import { ROUTE_LAST_MODIFIED, SITE_URL } from '@/lib/seo.js';

export const dynamic = 'force-static';

const DEFAULT_LAST_MODIFIED = '2026-12-15';

export default function sitemap() {
  const staticRoutes = [
    '',
    '/smart-assignment',
    '/tools',
    '/offers',
    '/offers/all',
    '/offers/category',
    '/offers/how-we-verify',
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
    '/vidcompressor',
    '/vidcompressor/privacy',
    '/feedback',
  ].map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: ROUTE_LAST_MODIFIED[route] || DEFAULT_LAST_MODIFIED,
    changeFrequency: 'weekly',
    priority: route === '' ? 1.0 : 0.8,
  }));

  // Only list canonical, indexable, live tool pages (exclude under-development noindex pages)
  const toolRoutes = TOOLS_REGISTRY.filter((tool) => tool.status === 'available').map((tool) => ({
    url: `${SITE_URL}/tools/${tool.slug}`,
    lastModified: ROUTE_LAST_MODIFIED['/tools'] || DEFAULT_LAST_MODIFIED,
    changeFrequency: 'monthly',
    priority: 0.9,
  }));

  return [...staticRoutes, ...toolRoutes];
}
