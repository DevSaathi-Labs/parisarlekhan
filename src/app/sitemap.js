import { TOOLS_REGISTRY } from '@/config/tools.js';
import { SITE_CONFIG } from '@/config/site.js';

export const dynamic = 'force-static';

export default function sitemap() {
  const baseUrl = SITE_CONFIG.canonicalUrl;

  const staticRoutes = [
    '',
    '/smart-assignment',
    '/tools',
    '/about',
    '/privacy',
    '/terms',
    '/contact',
    '/feedback',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date().toISOString().split('T')[0],
    changeFrequency: 'weekly',
    priority: route === '' ? 1.0 : 0.8,
  }));

  const toolRoutes = TOOLS_REGISTRY.map((tool) => ({
    url: `${baseUrl}/tools/${tool.slug}`,
    lastModified: new Date().toISOString().split('T')[0],
    changeFrequency: 'monthly',
    priority: tool.status === 'available' ? 0.9 : 0.4,
  }));

  return [...staticRoutes, ...toolRoutes];
}
