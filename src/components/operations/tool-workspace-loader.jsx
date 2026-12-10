'use client';

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { preWarmWorkerOnIdle } from '@/workers/pool-registry.js';
import { getEngineKindForSlug } from '@/utils/prefetch-engine.js';

const LoadingFallback = () => (
  <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
    Loading tool workspace...
  </div>
);

const MergeWorkspace = dynamic(() => import('./merge-workspace.jsx').then((m) => m.MergeWorkspace), { loading: LoadingFallback });
const SplitWorkspace = dynamic(() => import('./split-workspace.jsx').then((m) => m.SplitWorkspace), { loading: LoadingFallback });
const OrganizeWorkspace = dynamic(() => import('./organize-workspace.jsx').then((m) => m.OrganizeWorkspace), { loading: LoadingFallback });
const RotateWorkspace = dynamic(() => import('./rotate-workspace.jsx').then((m) => m.RotateWorkspace), { loading: LoadingFallback });
const ImagesToPdfWorkspace = dynamic(() => import('./images-to-pdf-workspace.jsx').then((m) => m.ImagesToPdfWorkspace), { loading: LoadingFallback });
const PdfToImagesWorkspace = dynamic(() => import('./pdf-to-images-workspace.jsx').then((m) => m.PdfToImagesWorkspace), { loading: LoadingFallback });
const OverlayWorkspace = dynamic(() => import('./overlay-workspace.jsx').then((m) => m.OverlayWorkspace), { loading: LoadingFallback });
const PageNumbersWorkspace = dynamic(() => import('./page-numbers-workspace.jsx').then((m) => m.PageNumbersWorkspace), { loading: LoadingFallback });
const WatermarkWorkspace = dynamic(() => import('./watermark-workspace.jsx').then((m) => m.WatermarkWorkspace), { loading: LoadingFallback });
const ResizeWorkspace = dynamic(() => import('./resize-workspace.jsx').then((m) => m.ResizeWorkspace), { loading: LoadingFallback });
const CompressWorkspace = dynamic(() => import('./compress-workspace.jsx').then((m) => m.CompressWorkspace), { loading: LoadingFallback });
const ProtectPdfNotice = dynamic(() => import('./protect-pdf-notice.jsx').then((m) => m.ProtectPdfNotice), { loading: LoadingFallback });
const CropWorkspace = dynamic(() => import('./crop-workspace.jsx').then((m) => m.CropWorkspace), { loading: LoadingFallback });
const EditWorkspace = dynamic(() => import('./edit-workspace.jsx').then((m) => m.EditWorkspace), { loading: LoadingFallback });
const ScanWorkspace = dynamic(() => import('./scan-workspace.jsx').then((m) => m.ScanWorkspace), { loading: LoadingFallback });
const HtmlToPdfWorkspace = dynamic(() => import('./html-to-pdf-workspace.jsx').then((m) => m.HtmlToPdfWorkspace), { loading: LoadingFallback });
const PdfToOfficeWorkspace = dynamic(() => import('./pdf-to-office-workspace.jsx').then((m) => m.PdfToOfficeWorkspace), { loading: LoadingFallback });

/**
 * Lazy-loads only the workspace chunk required for `slug` and pre-warms its worker pool on idle.
 * @param {{ slug: string }} props
 */
export function ToolWorkspaceLoader({ slug }) {
  useEffect(() => {
    const kind = getEngineKindForSlug(slug);
    if (kind) {
      preWarmWorkerOnIdle(kind);
    }
  }, [slug]);

  switch (slug) {
    case 'merge-pdf':
      return <MergeWorkspace />;
    case 'split-pdf':
    case 'extract-pages':
      return <SplitWorkspace />;
    case 'organize-pdf':
    case 'remove-pages':
      return <OrganizeWorkspace />;
    case 'rotate-pdf':
      return <RotateWorkspace />;
    case 'images-to-pdf':
    case 'jpg-to-pdf':
      return <ImagesToPdfWorkspace />;
    case 'pdf-to-images':
      return <PdfToImagesWorkspace />;
    case 'pdf-to-jpg':
      return <PdfToImagesWorkspace defaultFormat="jpeg" />;
    case 'pdf-to-png':
      return <PdfToImagesWorkspace defaultFormat="png" />;
    case 'add-overlay':
      return <OverlayWorkspace />;
    case 'add-page-numbers':
      return <PageNumbersWorkspace />;
    case 'add-watermark':
      return <WatermarkWorkspace />;
    case 'resize-pdf':
      return <ResizeWorkspace />;
    case 'compress-pdf':
      return <CompressWorkspace />;
    case 'protect-pdf':
      return <ProtectPdfNotice />;
    case 'crop-pdf':
      return <CropWorkspace />;
    case 'edit-pdf':
      return <EditWorkspace />;
    case 'scan-to-pdf':
      return <ScanWorkspace />;
    case 'html-to-pdf':
      return <HtmlToPdfWorkspace />;
    case 'pdf-to-word':
      return <PdfToOfficeWorkspace targetFormat="word" />;
    case 'pdf-to-powerpoint':
      return <PdfToOfficeWorkspace targetFormat="powerpoint" />;
    case 'pdf-to-excel':
      return <PdfToOfficeWorkspace targetFormat="excel" />;
    default:
      return null;
  }
}
