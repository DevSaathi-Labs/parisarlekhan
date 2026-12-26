'use client';

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { preWarmWorkerOnIdle } from '@/workers/pool-registry.js';
import { getEngineKindForSlug } from '@/utils/prefetch-engine.js';
import { retryImport } from '@/utils/chunk-error.js';

const LoadingFallback = () => (
  <div
    role="status"
    aria-live="polite"
    aria-label="Loading tool workspace"
    style={{
      width: '100%',
      minHeight: '280px',
      borderRadius: '16px',
      border: '1px solid var(--ds-border-subtle)',
      background: 'var(--ds-surface)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '0.5rem',
      padding: '2rem',
      color: 'var(--ds-text-secondary)',
      fontSize: '0.875rem',
    }}
  >
    <span>Preparing workspace...</span>
  </div>
);

const MergeWorkspace = dynamic(() => retryImport(() => import('./merge-workspace.jsx').then((m) => m.MergeWorkspace), 3), { loading: LoadingFallback });
const SplitWorkspace = dynamic(() => retryImport(() => import('./split-workspace.jsx').then((m) => m.SplitWorkspace), 3), { loading: LoadingFallback });
const OrganizeWorkspace = dynamic(() => retryImport(() => import('./organize-workspace.jsx').then((m) => m.OrganizeWorkspace), 3), { loading: LoadingFallback });
const RotateWorkspace = dynamic(() => retryImport(() => import('./rotate-workspace.jsx').then((m) => m.RotateWorkspace), 3), { loading: LoadingFallback });
const ImagesToPdfWorkspace = dynamic(() => retryImport(() => import('./images-to-pdf-workspace.jsx').then((m) => m.ImagesToPdfWorkspace), 3), { loading: LoadingFallback });
const PdfToImagesWorkspace = dynamic(() => retryImport(() => import('./pdf-to-images-workspace.jsx').then((m) => m.PdfToImagesWorkspace), 3), { loading: LoadingFallback });
const OverlayWorkspace = dynamic(() => retryImport(() => import('./overlay-workspace.jsx').then((m) => m.OverlayWorkspace), 3), { loading: LoadingFallback });
const PageNumbersWorkspace = dynamic(() => retryImport(() => import('./page-numbers-workspace.jsx').then((m) => m.PageNumbersWorkspace), 3), { loading: LoadingFallback });
const WatermarkWorkspace = dynamic(() => retryImport(() => import('./watermark-workspace.jsx').then((m) => m.WatermarkWorkspace), 3), { loading: LoadingFallback });
const ResizeWorkspace = dynamic(() => retryImport(() => import('./resize-workspace.jsx').then((m) => m.ResizeWorkspace), 3), { loading: LoadingFallback });
const CompressWorkspace = dynamic(() => retryImport(() => import('./compress-workspace.jsx').then((m) => m.CompressWorkspace), 3), { loading: LoadingFallback });
const ProtectPdfNotice = dynamic(() => retryImport(() => import('./protect-pdf-notice.jsx').then((m) => m.ProtectPdfNotice), 3), { loading: LoadingFallback });
const CropWorkspace = dynamic(() => retryImport(() => import('./crop-workspace.jsx').then((m) => m.CropWorkspace), 3), { loading: LoadingFallback });
const EditWorkspace = dynamic(() => retryImport(() => import('./edit-workspace.jsx').then((m) => m.EditWorkspace), 3), { loading: LoadingFallback });
const ScanWorkspace = dynamic(() => retryImport(() => import('./scan-workspace.jsx').then((m) => m.ScanWorkspace), 3), { loading: LoadingFallback });
const HtmlToPdfWorkspace = dynamic(() => retryImport(() => import('./html-to-pdf-workspace.jsx').then((m) => m.HtmlToPdfWorkspace), 3), { loading: LoadingFallback });
const PdfToOfficeWorkspace = dynamic(() => retryImport(() => import('./pdf-to-office-workspace.jsx').then((m) => m.PdfToOfficeWorkspace), 3), { loading: LoadingFallback });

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
