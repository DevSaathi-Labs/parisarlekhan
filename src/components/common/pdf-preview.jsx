'use client';

import { useState, useEffect, useRef } from 'react';
import { getPdfjs } from '@/utils/pdf-loader.js';
import { inspectPdfStructure } from '@/utils/file-validator.js';
import { Icon } from '@/components/common/icon.jsx';
import { measureAsync } from '@/utils/perf.js';
import styles from './pdf-preview.module.css';

// Serialize thumbnail renders across macrotasks so multiple visible pages never block >50ms
let thumbQueue = Promise.resolve();
function enqueueThumbRender(fn) {
  const run = thumbQueue.then(
    () => new Promise((resolve) => setTimeout(() => fn().finally(resolve), 0)),
    () => new Promise((resolve) => setTimeout(() => fn().finally(resolve), 0))
  );
  thumbQueue = run;
  return run;
}

/**
 * Thumbnail canvas sub-component that renders lazily via IntersectionObserver
 * and cleans up page & canvas resources upon unmount.
 */
function PageThumbnail({
  doc,
  pageNumber,
  isSelected,
  rotation = 0,
  badgeText,
  renderCardFooter,
  onClick,
}) {
  const cardRef = useRef(null);
  const canvasRef = useRef(null);
  const [isVisible, setIsVisible] = useState(pageNumber <= 2);
  const [renderStatus, setRenderStatus] = useState('idle'); // 'idle' | 'rendering' | 'done' | 'error'

  useEffect(() => {
    if (isVisible || !cardRef.current || typeof IntersectionObserver === 'undefined') {
      if (typeof IntersectionObserver === 'undefined') setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible) return;
    let isCancelled = false;
    let renderTask = null;
    let pageRef = null;

    async function renderPage() {
      if (!doc || !canvasRef.current) return;
      setRenderStatus('rendering');

      try {
        pageRef = await doc.getPage(pageNumber);
        if (isCancelled) return;

        // Render thumbnail with restricted scale (fit within ~140px width)
        const unscaledViewport = pageRef.getViewport({ scale: 1 });
        const scale = 140 / unscaledViewport.width;
        const viewport = pageRef.getViewport({ scale });

        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext('2d');
        canvas.width = viewport.width;
        canvas.height = viewport.height;

        renderTask = pageRef.render({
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
      } finally {
        if (pageRef?.cleanup) {
          try {
            pageRef.cleanup();
          } catch {
            // Safe ignore
          }
        }
      }
    }

    enqueueThumbRender(renderPage);

    const canvas = canvasRef.current;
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
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }, [doc, pageNumber, isVisible]);

  return (
    <div
      ref={cardRef}
      className={`${styles.thumbnailCard} ${isSelected ? styles.selectedCard : ''}`}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.();
        }
      }}
      aria-label={`Page ${pageNumber}${isSelected ? ', selected' : ''}${rotation ? `, rotated ${rotation} degrees` : ''}`}
    >
      <div
        className={styles.canvasWrapper}
        style={{
          transform: rotation ? `rotate(${rotation}deg)` : undefined,
          transition: 'transform 0.2s ease',
        }}
      >
        <canvas ref={canvasRef} className={styles.thumbnailCanvas} />
        {renderStatus === 'rendering' && (
          <div className={styles.thumbnailLoading}>Loading...</div>
        )}
        {renderStatus === 'error' && (
          <div className={styles.thumbnailError}>Failed to render</div>
        )}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginTop: '0.25rem' }}>
        <span className={styles.thumbnailLabel}>Page {pageNumber}</span>
        {badgeText && (
          <span style={{ fontSize: '0.6875rem', fontWeight: 600, color: 'var(--color-primary)' }}>
            {badgeText}
          </span>
        )}
      </div>
      {renderCardFooter && (
        <div style={{ marginTop: '0.25rem', width: '100%' }} onClick={(e) => e.stopPropagation()}>
          {renderCardFooter(pageNumber)}
        </div>
      )}
    </div>
  );
}

/**
 * Reusable PDF Preview component.
 * Parses document metadata, handles password/corruption errors, and renders page thumbnails.
 *
 * @param {Object} props
 * @param {File} props.file - Valid PDF File object.
 * @param {number} [props.selectedPage=1] - Currently active page index.
 * @param {number[]} [props.selectedPages] - Multi-selection array.
 * @param {Record<number, number>} [props.pageRotations] - Delta angles per page.
 * @param {Record<number, string>} [props.pageBadges] - Custom badge text per page.
 * @param {(pageNum: number) => React.ReactNode} [props.renderCardFooter] - Custom footer controls.
 * @param {(pageNum: number) => void} [props.onPageSelect] - Page selection callback.
 * @param {(pageCount: number) => void} [props.onLoadSuccess] - Document loaded callback.
 */
export function PdfPreview({
  file,
  selectedPage = 1,
  selectedPages,
  pageRotations = {},
  pageBadges = {},
  renderCardFooter,
  onPageSelect,
  onLoadSuccess,
  onDocumentReady,
}) {
  const [loadingState, setLoadingState] = useState('loading'); // 'loading' | 'success' | 'error'
  const [errorMessage, setErrorMessage] = useState(null);
  const [docInstance, setDocInstance] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const onLoadSuccessRef = useRef(onLoadSuccess);
  const onDocumentReadyRef = useRef(onDocumentReady);

  useEffect(() => {
    onLoadSuccessRef.current = onLoadSuccess;
    onDocumentReadyRef.current = onDocumentReady;
  }, [onLoadSuccess, onDocumentReady]);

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
        const buffer = await measureAsync('pdf-preview', 'file_read', () => file.arrayBuffer(), { sizeBytes: file.size });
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
        onLoadSuccessRef.current?.(inspection.pageCount);
        onDocumentReadyRef.current?.(inspection.doc, inspection.pageCount);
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
        {pageNumbers.map((pageNum) => {
          const isSelected = Array.isArray(selectedPages)
            ? selectedPages.includes(pageNum)
            : pageNum === selectedPage;
          return (
            <PageThumbnail
              key={pageNum}
              doc={docInstance}
              pageNumber={pageNum}
              isSelected={isSelected}
              rotation={pageRotations[pageNum] || 0}
              badgeText={pageBadges[pageNum]}
              renderCardFooter={renderCardFooter}
              onClick={() => onPageSelect?.(pageNum)}
            />
          );
        })}
      </div>
    </div>
  );
}
