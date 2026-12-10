import { notFound } from 'next/navigation';
import { getToolBySlug, TOOLS_REGISTRY } from '@/config/tools.js';
import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import { ToolShell } from '@/components/common/tool-shell.jsx';
import { ToolWorkspaceLoader } from '@/components/operations/tool-workspace-loader.jsx';

const TOOL_OG_IMAGES = {
  'merge-pdf': '/images/products/merge-pdf-tool.png',
  'compress-pdf': '/images/products/compress-pdf-tool.png',
  'pdf-to-word': '/images/products/pdf-to-word-tool.png',
};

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
    };
  }

  return buildPageMetadata({
    title: `${tool.name} — ${SITE_CONFIG.name}`,
    description: tool.description,
    path: `/tools/${tool.slug}`,
    ogImage: TOOL_OG_IMAGES[tool.slug] || '/og-image.jpg',
  });
}

export default async function ToolPage({ params }) {
  const resolvedParams = await params;
  const tool = getToolBySlug(resolvedParams.tool);

  if (!tool) {
    notFound();
  }

  return (
    <ToolShell tool={tool}>
      <ToolWorkspaceLoader slug={tool.slug} />
    </ToolShell>
  );
}
