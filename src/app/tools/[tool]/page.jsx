import { notFound } from 'next/navigation';
import { getToolBySlug, TOOLS_REGISTRY } from '@/config/tools.js';
import { SITE_CONFIG } from '@/config/site.js';
import { ToolShell } from '@/components/common/tool-shell.jsx';
import { MergeWorkspace } from '@/components/operations/merge-workspace.jsx';
import { SplitWorkspace } from '@/components/operations/split-workspace.jsx';
import { OrganizeWorkspace } from '@/components/operations/organize-workspace.jsx';
import { RotateWorkspace } from '@/components/operations/rotate-workspace.jsx';
import { ImagesToPdfWorkspace } from '@/components/operations/images-to-pdf-workspace.jsx';
import { PdfToImagesWorkspace } from '@/components/operations/pdf-to-images-workspace.jsx';
import { OverlayWorkspace } from '@/components/operations/overlay-workspace.jsx';
import { PageNumbersWorkspace } from '@/components/operations/page-numbers-workspace.jsx';
import { WatermarkWorkspace } from '@/components/operations/watermark-workspace.jsx';
import { ResizeWorkspace } from '@/components/operations/resize-workspace.jsx';
import { CompressWorkspace } from '@/components/operations/compress-workspace.jsx';
import { ProtectPdfNotice } from '@/components/operations/protect-pdf-notice.jsx';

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

  return {
    title: `${tool.name} — ${SITE_CONFIG.name}`,
    description: tool.description,
  };
}

export default async function ToolPage({ params }) {
  const resolvedParams = await params;
  const tool = getToolBySlug(resolvedParams.tool);

  if (!tool) {
    notFound();
  }

  return (
    <ToolShell tool={tool}>
      {tool.slug === 'merge-pdf' && <MergeWorkspace />}
      {tool.slug === 'split-pdf' && <SplitWorkspace />}
      {tool.slug === 'organize-pdf' && <OrganizeWorkspace />}
      {tool.slug === 'rotate-pdf' && <RotateWorkspace />}
      {tool.slug === 'images-to-pdf' && <ImagesToPdfWorkspace />}
      {tool.slug === 'pdf-to-images' && <PdfToImagesWorkspace />}
      {tool.slug === 'add-overlay' && <OverlayWorkspace />}
      {tool.slug === 'add-page-numbers' && <PageNumbersWorkspace />}
      {tool.slug === 'add-watermark' && <WatermarkWorkspace />}
      {tool.slug === 'resize-pdf' && <ResizeWorkspace />}
      {tool.slug === 'compress-pdf' && <CompressWorkspace />}
      {tool.slug === 'protect-pdf' && <ProtectPdfNotice />}
    </ToolShell>
  );
}
