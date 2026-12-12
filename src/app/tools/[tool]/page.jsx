import { notFound } from 'next/navigation';
import { getToolBySlug, TOOLS_REGISTRY } from '@/config/tools.js';
import { SITE_CONFIG, buildPageMetadata, serializeJsonLd } from '@/config/site.js';
import { TOOL_SEO_CONTENT } from '@/config/tool-seo-content.js';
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

  const seo = TOOL_SEO_CONTENT[tool.slug];
  return buildPageMetadata({
    title: seo?.metaTitle || tool.name,
    description: seo?.metaDescription || tool.description,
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
  const seo = isLive ? TOOL_SEO_CONTENT[tool.slug] : null;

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
          description: seo?.metaDescription || tool.description,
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
        ...(seo?.faqs?.length
          ? [
              {
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: seo.faqs.map((faq) => ({
                  '@type': 'Question',
                  name: faq.q,
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: faq.a,
                  },
                })),
              },
            ]
          : []),
      ]
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
      )}
      <ToolShell tool={tool}>
        <ToolWorkspaceLoader slug={tool.slug} />
      </ToolShell>
    </>
  );
}
