import { notFound } from 'next/navigation';
import { getToolBySlug, TOOLS_REGISTRY } from '@/config/tools.js';
import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import { ToolShell } from '@/components/common/tool-shell.jsx';
import { ToolWorkspaceLoader } from '@/components/operations/tool-workspace-loader.jsx';

/**
 * Generate static params for all registered tools.
 */
export function generateStaticParams() {
  return TOOLS_REGISTRY.map((tool) => ({
    tool: tool.slug,
  }));
}

function buildToolMetaDescription(tool) {
  const base = tool.description.trim().replace(/\.$/, '');
  const suffix = ' Runs 100% locally in your browser with zero file uploads on DevSaathi Labs.';
  const combined = `${base}.${suffix}`;
  if (combined.length <= 160) return combined;
  return `${base}. Runs locally in your browser with zero uploads.`;
}

/**
 * Generate metadata for the specific tool.
 */
export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  const tool = getToolBySlug(resolvedParams.tool);

  if (!tool) {
    return {
      title: 'Tool Not Found',
      robots: { index: false, follow: true },
    };
  }

  return buildPageMetadata({
    title: tool.name,
    description: buildToolMetaDescription(tool),
    path: `/tools/${tool.slug}`,
    ogImage: '/og-image.jpg',
    robots: tool.status !== 'available' ? { index: false, follow: true } : undefined,
  });
}

export default async function ToolPage({ params }) {
  const resolvedParams = await params;
  const tool = getToolBySlug(resolvedParams.tool);

  if (!tool) {
    notFound();
  }

  const toolUrl = `${SITE_CONFIG.canonicalUrl}/tools/${tool.slug}`;
  const isLive = tool.status === 'available';

  const jsonLd = isLive
    ? [
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_CONFIG.canonicalUrl },
            { '@type': 'ListItem', position: 2, name: 'Tools', item: `${SITE_CONFIG.canonicalUrl}/tools` },
            { '@type': 'ListItem', position: 3, name: tool.name, item: toolUrl },
          ],
        },
        {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: tool.name,
          description: tool.description,
          url: toolUrl,
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'Any',
          browserRequirements: 'Requires JavaScript and WebAssembly',
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
        },
      ]
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <ToolShell tool={tool}>
        <ToolWorkspaceLoader slug={tool.slug} />
      </ToolShell>
    </>
  );
}
