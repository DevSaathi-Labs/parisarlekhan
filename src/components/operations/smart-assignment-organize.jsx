'use client';

import { useState, useRef, useEffect } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import { Button } from '@/components/common/button.jsx';
import { getPdfjs } from '@/utils/pdf-loader.js';
import {
  reorderManifestPage,
  rotateManifestPage,
  toggleExcludeManifestPage,
  updatePageImageAdjustments,
  resetPageImageAdjustments,
} from '@/operations/smart-assignment.js';
import styles from './smart-assignment-organize.module.css';

/**
 * Lazy Thumbnail Component for a single page in the Smart Assignment manifest.
 * Renders either a PDF page via PDF.js or an image preview with active CSS filters/rotations.
 */
function ManifestPageThumbnail({ page, pdfDocCache }) {
  const canvasRef = useRef(null);
  const [status, setStatus] = useState('loading');
  const [imageSrc, setImageSrc] = useState(null);

  useEffect(() => {
    let isCancelled = false;
    let renderTask = null;
    let objectUrl = null;

    if (page.sourceType === 'image') {
      objectUrl = URL.createObjectURL(page.sourceFile);
      setImageSrc(objectUrl);
      setStatus('done');
    } else if (page.sourceType === 'pdf') {
      async function renderPdfThumbnail() {
        try {
          let doc = pdfDocCache.get(page.sourceFile);
          if (!doc) {
            const pdfjs = await getPdfjs();
            const buffer = await page.sourceFile.arrayBuffer();
            const loadingTask = pdfjs.getDocument({
              data: new Uint8Array(buffer),
              disableRange: true,
              disableStream: true,
            });
            doc = await loadingTask.promise;
            pdfDocCache.set(page.sourceFile, doc);
          }

          if (isCancelled) return;

          const pdfPage = await doc.getPage(page.sourcePageIndex);
          if (isCancelled || !canvasRef.current) return;

          const unscaledViewport = pdfPage.getViewport({ scale: 1 });
          const scale = 140 / unscaledViewport.width;
          const viewport = pdfPage.getViewport({ scale });

          const canvas = canvasRef.current;
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const context = canvas.getContext('2d');

          renderTask = pdfPage.render({ canvasContext: context, viewport });
          await renderTask.promise;

          if (!isCancelled) {
            setStatus('done');
          }
        } catch {
          if (!isCancelled) setStatus('error');
        }
      }

      renderPdfThumbnail();
    }

    return () => {
      isCancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {}
      }
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
    };
  }, [page.sourceFile, page.sourcePageIndex, page.sourceType, pdfDocCache]);

  const rotation = page.rotationAngle || 0;
  const adj = page.imageAdjustments || {};
  const brightness = adj.brightness ?? 100;
  const contrast = adj.contrast ?? 100;
  const crop = adj.cropPercent || {};

  return (
    <div
      className={styles.thumbnailBox}
      style={{
        transform: `rotate(${rotation}deg)`,
      }}
    >
      {page.sourceType === 'pdf' ? (
        <canvas ref={canvasRef} className={styles.canvas} />
      ) : (
        imageSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageSrc}
            alt={`Page from ${page.sourceFile.name}`}
            className={styles.imageThumb}
            style={{
              filter: `brightness(${brightness}%) contrast(${contrast}%)`,
              clipPath: `inset(${crop.top || 0}% ${crop.right || 0}% ${crop.bottom || 0}% ${crop.left || 0}%)`,
            }}
          />
        )
      )}

      {status === 'loading' && <div className={styles.thumbLoading}>Loading...</div>}
      {status === 'error' && <div className={styles.thumbError}>Preview error</div>}
    </div>
  );
}

/**
 * Image Adjustment Drawer/Modal for fine-tuning brightness, contrast, and crops.
 */
function ImageAdjustmentModal({ page, onUpdate, onClose, onReset }) {
  const adj = page.imageAdjustments || { brightness: 100, contrast: 100, cropPercent: {} };
  const [brightness, setBrightness] = useState(adj.brightness ?? 100);
  const [contrast, setContrast] = useState(adj.contrast ?? 100);
  const [cropTop, setCropTop] = useState(adj.cropPercent?.top || 0);
  const [cropBottom, setCropBottom] = useState(adj.cropPercent?.bottom || 0);
  const [cropLeft, setCropLeft] = useState(adj.cropPercent?.left || 0);
  const [cropRight, setCropRight] = useState(adj.cropPercent?.right || 0);

  const handleApply = () => {
    onUpdate({
      brightness: Number(brightness),
      contrast: Number(contrast),
      cropPercent: {
        top: Number(cropTop),
        bottom: Number(cropBottom),
        left: Number(cropLeft),
        right: Number(cropRight),
      },
    });
    onClose();
  };

  return (
    <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-labelledby="adjust-title">
      <div className={styles.modalCard}>
        <div className={styles.modalHeader}>
          <h3 id="adjust-title" className={styles.modalTitle}>
            Prepare Image: {page.sourceFile.name}
          </h3>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close dialog">
            &times;
          </button>
        </div>

        <div className={styles.adjustControls}>
          <div className={styles.controlGroup}>
            <label className={styles.controlLabel}>
              Brightness: <strong>{brightness}%</strong>
            </label>
            <input
              type="range"
              min="50"
              max="150"
              value={brightness}
              onChange={(e) => setBrightness(e.target.value)}
              className={styles.rangeInput}
            />
          </div>

          <div className={styles.controlGroup}>
            <label className={styles.controlLabel}>
              Contrast: <strong>{contrast}%</strong>
            </label>
            <input
              type="range"
              min="50"
              max="150"
              value={contrast}
              onChange={(e) => setContrast(e.target.value)}
              className={styles.rangeInput}
            />
          </div>

          <div className={styles.cropSection}>
            <span className={styles.controlLabel}>Edge Crop Margins (%)</span>
            <div className={styles.cropGrid}>
              <div>
                <span className={styles.cropMiniLabel}>Top</span>
                <input
                  type="number"
                  min="0"
                  max="40"
                  value={cropTop}
                  onChange={(e) => setCropTop(Math.max(0, Math.min(40, Number(e.target.value))))}
                  className={styles.numInput}
                />
              </div>
              <div>
                <span className={styles.cropMiniLabel}>Bottom</span>
                <input
                  type="number"
                  min="0"
                  max="40"
                  value={cropBottom}
                  onChange={(e) => setCropBottom(Math.max(0, Math.min(40, Number(e.target.value))))}
                  className={styles.numInput}
                />
              </div>
              <div>
                <span className={styles.cropMiniLabel}>Left</span>
                <input
                  type="number"
                  min="0"
                  max="40"
                  value={cropLeft}
                  onChange={(e) => setCropLeft(Math.max(0, Math.min(40, Number(e.target.value))))}
                  className={styles.numInput}
                />
              </div>
              <div>
                <span className={styles.cropMiniLabel}>Right</span>
                <input
                  type="number"
                  min="0"
                  max="40"
                  value={cropRight}
                  onChange={(e) => setCropRight(Math.max(0, Math.min(40, Number(e.target.value))))}
                  className={styles.numInput}
                />
              </div>
            </div>
          </div>
        </div>

        <div className={styles.modalFooter}>
          <Button variant="secondary" onClick={onReset} size="sm">
            Reset to Original
          </Button>
          <div className={styles.footerRight}>
            <Button variant="outline" onClick={onClose} size="sm">
              Cancel
            </Button>
            <Button variant="primary" onClick={handleApply} size="sm">
              Apply Changes
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Main Smart Assignment Page Organiser Workspace.
 */
export function SmartAssignmentOrganize({ pages, onPagesChange }) {
  const [activeAdjustPage, setActiveAdjustPage] = useState(null);
  const [recentlyRemoved, setRecentlyRemoved] = useState(null);
  const pdfDocCacheRef = useRef(new Map());

  // Cleanup PDF doc cache on unmount
  useEffect(() => {
    const cache = pdfDocCacheRef.current;
    return () => {
      for (const doc of cache.values()) {
        try {
          doc.destroy();
        } catch {}
      }
      cache.clear();
    };
  }, []);

  const activePages = pages.filter((p) => !p.isExcluded);
  const excludedPages = pages.filter((p) => p.isExcluded);

  const handleMoveUp = (index) => {
    if (index > 0) {
      onPagesChange(reorderManifestPage(pages, index, index - 1));
    }
  };

  const handleMoveDown = (index) => {
    if (index < pages.length - 1) {
      onPagesChange(reorderManifestPage(pages, index, index + 1));
    }
  };

  const handleRotate = (pageId, direction) => {
    onPagesChange(rotateManifestPage(pages, pageId, direction));
  };

  const handleRemove = (pageId) => {
    const pageToRemove = pages.find((p) => p.id === pageId);
    if (pageToRemove) {
      setRecentlyRemoved(pageToRemove);
      onPagesChange(toggleExcludeManifestPage(pages, pageId, true));
    }
  };

  const handleUndoRemove = () => {
    if (recentlyRemoved) {
      onPagesChange(toggleExcludeManifestPage(pages, recentlyRemoved.id, false));
      setRecentlyRemoved(null);
    }
  };

  const handleRestorePage = (pageId) => {
    onPagesChange(toggleExcludeManifestPage(pages, pageId, false));
  };

  return (
    <div className={styles.container}>
      {/* Workspace Summary Bar */}
      <div className={styles.summaryBar}>
        <div className={styles.statsCol}>
          <span className={styles.statHeading}>Output Selection:</span>
          <span className={styles.statCount}>
            <strong>{activePages.length}</strong> {activePages.length === 1 ? 'page' : 'pages'} selected for compilation
          </span>
        </div>

        {activePages.length === 0 && (
          <div className={styles.emptyWarning} role="alert">
            <Icon name="alert-circle" size={16} />
            <span>Warning: All pages are currently excluded. At least one page is required to compile your assignment.</span>
          </div>
        )}

        {recentlyRemoved && (
          <div className={styles.undoBar} role="status">
            <span>Page from &quot;{recentlyRemoved.sourceFile.name}&quot; removed.</span>
            <button type="button" className={styles.undoBtn} onClick={handleUndoRemove}>
              Undo
            </button>
          </div>
        )}
      </div>

      {/* Page Cards Grid */}
      <div className={styles.gridContainer} role="region" aria-label="Assignment page sequence">
        {pages.map((page, index) => {
          const isFirst = index === 0;
          const isLast = index === pages.length - 1;

          return (
            <div
              key={page.id}
              className={`${styles.pageCard} ${page.isExcluded ? styles.cardExcluded : ''}`}
              aria-label={`Page ${index + 1} from ${page.sourceFile.name}${
                page.isExcluded ? ' (Excluded)' : ''
              }`}
            >
              {/* Card Header & Page Index Badge */}
              <div className={styles.cardHeader}>
                <div className={styles.badgeGroup}>
                  <span className={styles.indexBadge}>#{index + 1}</span>
                  <span className={styles.sourceTypeBadge}>{page.sourceType.toUpperCase()}</span>
                </div>
                <div className={styles.sourceInfo} title={page.sourceFile.name}>
                  {page.sourceFile.name}
                  {page.sourceType === 'pdf' ? ` (p.${page.sourcePageIndex})` : ''}
                </div>
              </div>

              {/* Thumbnail Display */}
              <div className={styles.thumbnailArea}>
                <ManifestPageThumbnail page={page} pdfDocCache={pdfDocCacheRef.current} />
                {page.isExcluded && <div className={styles.excludedOverlay}>Excluded from PDF</div>}
              </div>

              {/* Action Toolbar */}
              <div className={styles.toolbar}>
                {/* Accessible Reorder Controls */}
                <div className={styles.btnGroup} role="group" aria-label="Reorder page">
                  <button
                    type="button"
                    className={styles.toolBtn}
                    onClick={() => handleMoveUp(index)}
                    disabled={isFirst}
                    title="Move page up/earlier in sequence"
                    aria-label={`Move page ${index + 1} up`}
                  >
                    &uarr; Up
                  </button>
                  <button
                    type="button"
                    className={styles.toolBtn}
                    onClick={() => handleMoveDown(index)}
                    disabled={isLast}
                    title="Move page down/later in sequence"
                    aria-label={`Move page ${index + 1} down`}
                  >
                    &darr; Down
                  </button>
                </div>

                {/* Individual Rotation Controls */}
                <div className={styles.btnGroup} role="group" aria-label="Rotate page">
                  <button
                    type="button"
                    className={styles.toolBtn}
                    onClick={() => handleRotate(page.id, 'ccw')}
                    title="Rotate 90 degrees counter-clockwise"
                    aria-label={`Rotate page ${index + 1} counter-clockwise`}
                  >
                    &#8634; -90&deg;
                  </button>
                  <button
                    type="button"
                    className={styles.toolBtn}
                    onClick={() => handleRotate(page.id, 'cw')}
                    title="Rotate 90 degrees clockwise"
                    aria-label={`Rotate page ${index + 1} clockwise`}
                  >
                    &#8635; +90&deg;
                  </button>
                </div>

                {/* Image Fine-Tuning or Removal */}
                <div className={styles.actionGroup}>
                  {page.sourceType === 'image' && (
                    <button
                      type="button"
                      className={styles.adjustBtn}
                      onClick={() => setActiveAdjustPage(page)}
                      title="Adjust image brightness, contrast, and crop"
                      aria-label={`Adjust image settings for page ${index + 1}`}
                    >
                      <Icon name="overlay" size={14} />
                      <span>Adjust</span>
                    </button>
                  )}

                  {!page.isExcluded ? (
                    <button
                      type="button"
                      className={styles.removeBtn}
                      onClick={() => handleRemove(page.id)}
                      title="Exclude page from output"
                      aria-label={`Exclude page ${index + 1} from output`}
                    >
                      <Icon name="alert-circle" size={14} />
                      <span>Remove</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={styles.restoreBtn}
                      onClick={() => handleRestorePage(page.id)}
                      title="Restore page to output"
                      aria-label={`Restore page ${index + 1} to output`}
                    >
                      <Icon name="check" size={14} />
                      <span>Restore</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Excluded Pages Tray if any */}
      {excludedPages.length > 0 && (
        <div className={styles.excludedSection}>
          <span className={styles.excludedHeading}>
            {excludedPages.length} {excludedPages.length === 1 ? 'page' : 'pages'} excluded from compilation.
          </span>
        </div>
      )}

      {/* Image Preparation Adjustment Modal */}
      {activeAdjustPage && (
        <ImageAdjustmentModal
          page={activeAdjustPage}
          onUpdate={(adjustments) => {
            onPagesChange(updatePageImageAdjustments(pages, activeAdjustPage.id, adjustments));
          }}
          onReset={() => {
            onPagesChange(resetPageImageAdjustments(pages, activeAdjustPage.id));
            setActiveAdjustPage(null);
          }}
          onClose={() => setActiveAdjustPage(null)}
        />
      )}
    </div>
  );
}
