'use client';

import { useState, useEffect, useRef } from 'react';
import { getPdfjs } from '@/utils/pdf-loader.js';
import { inspectPdfStructure } from '@/utils/file-validator.js';
import { Icon } from '@/components/common/icon.jsx';
import styles from './pdf-preview.module.css';

/**
 * Thumbnail canvas sub-component that renders a single PDF page lazily and cleans up upon unmount.
 */
function PageThumbnail({ doc, pageNumber, isSelected, onClick }) {
  const canvasRef = useRef(null);
  const [renderStatus, setRenderStatus] = useState('idle'); // 'idle' | 'rendering' | 'done' | 'error'

  useEffect(() => {
    let isCancelled = false;
    let renderTask = null;

    async function renderPage() {
      if (!doc || !canvasRef.current) return;
      setRenderStatus('rendering');

      try {
        const page = await doc.getPage(pageNumber);
        if (isCancelled) return;

        // Render thumbnail with restricted scale (fit within ~140px width)
        const unscaledViewport = page.getViewport({ scale: 1 });
        const scale = 140 / unscaledViewport.width;
        const viewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext('2d');
        canvas.width = viewport.width;
        canvas.height = viewport.height;

        renderTask = page.render({
          canvasContext: context,
          viewport,
        });

        await renderTask.promise;
        if (!isCancelled) {
          setRenderStatus('done');
        }
      } catch (err) {
        if (!isCancelled && err?.name !== 'RenderingCancelledException') {
          setRenderStatus('error');
        }
      }
    }

    renderPage();

    return () => {
      isCancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // Safe ignore cancellation
        }
      }
      // Release canvas pixel memory
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
    };
  }, [doc, pageNumber]);

  return (
    <button
      type="button"
      className={`${styles.thumbnailCard} ${isSelected ? styles.selectedCard : ''}`}
      onClick={onClick}
      aria-label={`Page ${pageNumber}${isSelected ? ', selected' : ''}`}
    >
      <div className={styles.canvasWrapper}>
        <canvas ref={canvasRef} className={styles.thumbnailCanvas} />
        {renderStatus === 'rendering' && (
          <div className={styles.thumbnailLoading}>Loading...</div>
        )}
        {renderStatus === 'error' && (
          <div className={styles.thumbnailError}>Failed to render</div>
        )}
      </div>
      <span className={styles.thumbnailLabel}>Page {pageNumber}</span>
    </button>
  );
}

/**
 * Reusable PDF Preview component.
 * Parses document metadata, handles password/corruption errors, and renders page thumbnails.
 *
 * @param {Object} props
 * @param {File} props.file - Valid PDF File object.
 * @param {number} [props.selectedPage=1] - Currently active page index.
 * @param {(pageNum: number) => void} [props.onPageSelect] - Page selection callback.
 */
export function PdfPreview({ file, selectedPage = 1, onPageSelect }) {
  const [loadingState, setLoadingState] = useState('loading'); // 'loading' | 'success' | 'error'
  const [errorMessage, setErrorMessage] = useState(null);
  const [docInstance, setDocInstance] = useState(null);
  const [pageCount, setPageCount] = useState(0);

  useEffect(() => {
    let isCancelled = false;
    let currentDoc = null;

    async function loadPdf() {
      if (!file) return;

      setLoadingState('loading');
      setErrorMessage(null);
      setDocInstance(null);
      setPageCount(0);

      try {
        const buffer = await file.arrayBuffer();
        if (isCancelled) return;

        const pdfjs = await getPdfjs();
        if (isCancelled) return;

        const inspection = await inspectPdfStructure(buffer, pdfjs);
        if (isCancelled) {
          if (inspection.doc) await inspection.doc.destroy();
          return;
        }

        if (!inspection.isValid) {
          setLoadingState('error');
          setErrorMessage(inspection.error || 'Failed to inspect PDF structure.');
          return;
        }

        currentDoc = inspection.doc;
        setDocInstance(inspection.doc);
        setPageCount(inspection.pageCount);
        setLoadingState('success');
      } catch (err) {
        if (!isCancelled) {
          setLoadingState('error');
          setErrorMessage('An unexpected error occurred while loading the PDF.');
        }
      }
    }

    loadPdf();

    return () => {
      isCancelled = true;
      if (currentDoc) {
        try {
          currentDoc.destroy();
        } catch {
          // Cleanup
        }
      }
    };
  }, [file]);

  if (loadingState === 'loading') {
    return (
      <div className={styles.loadingContainer} role="status">
        <div className={styles.spinner} />
        <p className={styles.loadingText}>Inspecting PDF and generating preview...</p>
      </div>
    );
  }

  if (loadingState === 'error') {
    return (
      <div className={styles.errorContainer} role="alert">
        <Icon name="alert-circle" size={28} className={styles.errorIcon} />
        <h4 className={styles.errorTitle}>Unable to Preview PDF</h4>
        <p className={styles.errorText}>{errorMessage}</p>
      </div>
    );
  }

  const pageNumbers = Array.from({ length: pageCount }, (_, i) => i + 1);

  return (
    <div className={styles.previewContainer}>
      <div className={styles.previewHeader}>
        <div className={styles.docStats}>
          <span className={styles.docName}>{file.name}</span>
          <span className={styles.docPages}>
            {pageCount} {pageCount === 1 ? 'Page' : 'Pages'}
          </span>
        </div>
        <span className={styles.previewHint}>
          Click a page thumbnail to inspect or select
        </span>
      </div>

      <div className={styles.thumbnailsGrid} role="region" aria-label="PDF Page Thumbnails">
        {pageNumbers.map((pageNum) => (
          <PageThumbnail
            key={pageNum}
            doc={docInstance}
            pageNumber={pageNum}
            isSelected={pageNum === selectedPage}
            onClick={() => onPageSelect?.(pageNum)}
          />
        ))}
      </div>
    </div>
  );
}
