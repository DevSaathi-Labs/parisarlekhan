'use client';

import { useState, useRef, useEffect } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import { Button } from '@/components/common/button.jsx';
import { getPdfjs } from '@/utils/pdf-loader.js';
import { LIMITS } from '@/config/limits.js';
import { validateAndBuildAssignmentFiles } from '@/components/operations/smart-assignment-import.jsx';
import {
  SUPPORTED_ASSIGNMENT_EXTENSIONS,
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
function ManifestPageThumbnail({ page, pdfDocCache, maxDim = 160 }) {
  const canvasRef = useRef(null);
  const [status, setStatus] = useState('loading');
  const [imageSrc, setImageSrc] = useState(null);

  useEffect(() => {
    let isCancelled = false;
    let renderTask = null;
    let objectUrl = null;
    const canvasEl = canvasRef.current;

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
          if (isCancelled || !canvasEl) return;

          const unscaledViewport = pdfPage.getViewport({ scale: 1 });
          const scale = maxDim / Math.max(1, unscaledViewport.width);
          const viewport = pdfPage.getViewport({ scale });

          canvasEl.width = viewport.width;
          canvasEl.height = viewport.height;
          const context = canvasEl.getContext('2d');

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
      if (canvasEl) {
        const ctx = canvasEl.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
        canvasEl.width = 0;
        canvasEl.height = 0;
      }
    };
  }, [page.sourceFile, page.sourcePageIndex, page.sourceType, pdfDocCache, maxDim]);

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
        <canvas ref={canvasRef} className={maxDim > 200 ? styles.previewCanvas : styles.canvas} />
      ) : (
        imageSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageSrc}
            alt={`Page from ${page.sourceFile.name}`}
            className={maxDim > 200 ? styles.previewImage : styles.imageThumb}
            style={{
              filter: `brightness(${brightness}%) contrast(${contrast}%)`,
              clipPath: `inset(${crop.top || 0}% ${crop.right || 0}% ${crop.bottom || 0}% ${crop.left || 0}%)`,
            }}
          />
        )
      )}

      {status === 'loading' && <div className={styles.thumbLoading}>Loading...</div>}
      {status === 'error' && <div className={styles.thumbError}>Preview unavailable</div>}
    </div>
  );
}

/**
 * Full-page inspection modal so students can read handwritten details or check orientation clearly.
 */
function PagePreviewModal({ page, outputPageNumber, pdfDocCache, onRotate, onClose }) {
  return (
    <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-labelledby="page-preview-title">
      <div className={styles.previewModalCard}>
        <div className={styles.modalHeader}>
          <div>
            <h3 id="page-preview-title" className={styles.modalTitle}>
              {outputPageNumber ? `Page ${outputPageNumber}` : 'Excluded page'} &mdash; {page.sourceFile.name}
            </h3>
            <span className={styles.previewSubmeta}>
              {page.sourceType === 'pdf' ? `PDF page ${page.sourcePageIndex}` : 'Image photo'} &bull; Rotation:{' '}
              {page.rotationAngle || 0}&deg;
            </span>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close preview">
            &times;
          </button>
        </div>

        <div className={styles.previewStage}>
          <ManifestPageThumbnail page={page} pdfDocCache={pdfDocCache} maxDim={520} />
        </div>

        <div className={styles.modalFooter}>
          <div className={styles.footerLeft}>
            <Button type="button" variant="outline" size="sm" onClick={() => onRotate(page.id, 'ccw')}>
              Rotate -90&deg;
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => onRotate(page.id, 'cw')}>
              Rotate +90&deg;
            </Button>
          </div>
          <Button type="button" variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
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
            Crop &amp; adjust: {page.sourceFile.name}
          </h3>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close dialog">
            &times;
          </button>
        </div>

        <div className={styles.adjustControls}>
          <div className={styles.controlGroup}>
            <label htmlFor="adjust-brightness" className={styles.controlLabel}>
              Brightness: <strong>{brightness}%</strong>
            </label>
            <input
              id="adjust-brightness"
              type="range"
              min="50"
              max="150"
              value={brightness}
              onChange={(e) => setBrightness(e.target.value)}
              className={styles.rangeInput}
            />
          </div>

          <div className={styles.controlGroup}>
            <label htmlFor="adjust-contrast" className={styles.controlLabel}>
              Contrast: <strong>{contrast}%</strong>
            </label>
            <input
              id="adjust-contrast"
              type="range"
              min="50"
              max="150"
              value={contrast}
              onChange={(e) => setContrast(e.target.value)}
              className={styles.rangeInput}
            />
          </div>

          <div className={styles.cropSection}>
            <span className={styles.controlLabel}>Edge crop trim (%)</span>
            <div className={styles.cropGrid}>
              <div>
                <label htmlFor="crop-top" className={styles.cropMiniLabel}>Top</label>
                <input
                  id="crop-top"
                  type="number"
                  min="0"
                  max="40"
                  value={cropTop}
                  onChange={(e) => setCropTop(Math.max(0, Math.min(40, Number(e.target.value))))}
                  className={styles.numInput}
                />
              </div>
              <div>
                <label htmlFor="crop-bottom" className={styles.cropMiniLabel}>Bottom</label>
                <input
                  id="crop-bottom"
                  type="number"
                  min="0"
                  max="40"
                  value={cropBottom}
                  onChange={(e) => setCropBottom(Math.max(0, Math.min(40, Number(e.target.value))))}
                  className={styles.numInput}
                />
              </div>
              <div>
                <label htmlFor="crop-left" className={styles.cropMiniLabel}>Left</label>
                <input
                  id="crop-left"
                  type="number"
                  min="0"
                  max="40"
                  value={cropLeft}
                  onChange={(e) => setCropLeft(Math.max(0, Math.min(40, Number(e.target.value))))}
                  className={styles.numInput}
                />
              </div>
              <div>
                <label htmlFor="crop-right" className={styles.cropMiniLabel}>Right</label>
                <input
                  id="crop-right"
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
          <Button type="button" variant="secondary" onClick={onReset} size="sm">
            Reset
          </Button>
          <div className={styles.footerRight}>
            <Button type="button" variant="outline" onClick={onClose} size="sm">
              Cancel
            </Button>
            <Button type="button" variant="primary" onClick={handleApply} size="sm">
              Apply
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Main Smart Assignment Page Organiser Workspace (Step 3).
 * Supports drag-and-drop reordering, keyboard-accessible move buttons, rotation,
 * individual page preview, image crop/brightness adjustments, undoable removal, and adding files.
 */
export function SmartAssignmentOrganize({
  pages,
  onPagesChange,
  files = [],
  onFilesChange = null,
}) {
  const [selectedPageId, setSelectedPageId] = useState(null);
  const [previewPageId, setPreviewPageId] = useState(null);
  const [activeAdjustPageId, setActiveAdjustPageId] = useState(null);
  const [recentlyRemoved, setRecentlyRemoved] = useState(null);
  const [confirmLastRemovePage, setConfirmLastRemovePage] = useState(null);
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [addFileRejections, setAddFileRejections] = useState([]);
  const addMoreInputRef = useRef(null);
  const pdfDocCacheRef = useRef(new Map());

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

  // Assign continuous 1-based output sequence numbers only to non-excluded pages
  const outputNumberById = new Map();
  let nextOutputNumber = 1;
  for (const page of pages) {
    if (!page.isExcluded) {
      outputNumberById.set(page.id, nextOutputNumber);
      nextOutputNumber += 1;
    }
  }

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

  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', String(index));
    } catch {}
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    if (draggedIndex !== null && draggedIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e, toIndex) => {
    e.preventDefault();
    if (draggedIndex !== null && draggedIndex !== toIndex) {
      onPagesChange(reorderManifestPage(pages, draggedIndex, toIndex));
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleRotate = (pageId, direction) => {
    onPagesChange(rotateManifestPage(pages, pageId, direction));
  };

  const executeExcludePage = (pageToRemove) => {
    setRecentlyRemoved(pageToRemove);
    onPagesChange(toggleExcludeManifestPage(pages, pageToRemove.id, true));
    setConfirmLastRemovePage(null);
  };

  const handleRemove = (pageId) => {
    const pageToRemove = pages.find((p) => p.id === pageId);
    if (!pageToRemove) return;

    // Require explicit confirmation before excluding the final active page
    if (activePages.length <= 1) {
      setConfirmLastRemovePage(pageToRemove);
      return;
    }

    executeExcludePage(pageToRemove);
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

  const handleAddMoreFiles = async (e) => {
    const fileList = e.target.files;
    if (addMoreInputRef.current) {
      addMoreInputRef.current.value = '';
    }
    if (!fileList || fileList.length === 0 || typeof onFilesChange !== 'function') return;

    const { validItems, rejections } = await validateAndBuildAssignmentFiles(fileList, files);
    setAddFileRejections(rejections);
    if (validItems.length > 0) {
      onFilesChange([...files, ...validItems]);
    }
  };

  const activeAdjustPage = pages.find((p) => p.id === activeAdjustPageId) || null;
  const previewPage = pages.find((p) => p.id === previewPageId) || null;

  return (
    <div className={styles.container}>
      {/* Workspace Summary & Quick Add Bar */}
      <div className={styles.summaryBar}>
        <div className={styles.statsCol}>
          <span className={styles.statCount}>
            <strong>{activePages.length}</strong> {activePages.length === 1 ? 'page' : 'pages'} in final document
          </span>
          <span className={styles.helperDrag}>
            Drag cards to reorder on desktop, or use the Move buttons.
          </span>
        </div>

        {typeof onFilesChange === 'function' && files.length < LIMITS.MAX_MERGE_FILE_COUNT && (
          <div>
            <input
              ref={addMoreInputRef}
              type="file"
              multiple
              accept={SUPPORTED_ASSIGNMENT_EXTENSIONS.join(',')}
              className={styles.hiddenInput}
              onChange={handleAddMoreFiles}
              tabIndex={-1}
            />
            <Button type="button" variant="outline" size="sm" onClick={() => addMoreInputRef.current?.click()}>
              + Add more files
            </Button>
          </div>
        )}
      </div>

      {addFileRejections.length > 0 && (
        <div className={styles.emptyWarning} role="alert">
          <Icon name="alert-circle" size={16} aria-hidden="true" />
          <span>
            Skipped {addFileRejections.map((r) => `${r.name} (${r.reason})`).join('; ')}
          </span>
        </div>
      )}

      {activePages.length === 0 && (
        <div className={styles.emptyWarning} role="alert">
          <Icon name="alert-circle" size={16} aria-hidden="true" />
          <span>No pages selected for export. Restore at least one page before continuing.</span>
        </div>
      )}

      {recentlyRemoved && (
        <div className={styles.undoBar} role="status">
          <span>Removed page from &quot;{recentlyRemoved.sourceFile.name}&quot;.</span>
          <button type="button" className={styles.undoBtn} onClick={handleUndoRemove}>
            Undo remove
          </button>
        </div>
      )}

      {/* Confirmation dialog when removing the last remaining active page */}
      {confirmLastRemovePage && (
        <div className={styles.modalBackdrop} role="alertdialog" aria-modal="true" aria-labelledby="confirm-last-remove">
          <div className={styles.modalCard} style={{ maxWidth: 420 }}>
            <h3 id="confirm-last-remove" className={styles.modalTitle}>
              Remove the last active page?
            </h3>
            <p className={styles.confirmCopy}>
              Excluding this page leaves zero pages in your assignment. You will need to restore a page before moving on.
            </p>
            <div className={styles.modalFooter}>
              <Button type="button" variant="outline" size="sm" onClick={() => setConfirmLastRemovePage(null)}>
                Keep page
              </Button>
              <button
                type="button"
                className={styles.dangerSolidBtn}
                onClick={() => executeExcludePage(confirmLastRemovePage)}
              >
                Remove page
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Page Cards Grid */}
      <div className={styles.gridContainer} role="region" aria-label="Assignment pages">
        {pages.map((page, index) => {
          const isFirst = index === 0;
          const isLast = index === pages.length - 1;
          const isSelected = selectedPageId === page.id;
          const isDragOver = dragOverIndex === index && draggedIndex !== index;
          const outputNum = outputNumberById.get(page.id);

          return (
            <div
              key={page.id}
              draggable
              onDragStart={(e) => handleDragStart(e, index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDrop={(e) => handleDrop(e, index)}
              onDragEnd={handleDragEnd}
              onClick={() => setSelectedPageId(page.id)}
              className={`${styles.pageCard} ${page.isExcluded ? styles.cardExcluded : ''} ${
                isSelected ? styles.cardSelected : ''
              } ${isDragOver ? styles.cardDragOver : ''}`}
              aria-label={`${outputNum ? `Page ${outputNum}` : 'Excluded page'} from ${page.sourceFile.name}`}
            >
              <div className={styles.cardHeader}>
                <div className={styles.badgeGroup}>
                  <span className={outputNum ? styles.indexBadge : styles.excludedBadge}>
                    {outputNum ? `Page ${outputNum}` : 'Excluded'}
                  </span>
                  <span className={styles.sourceTypeBadge}>{page.sourceType.toUpperCase()}</span>
                </div>
                <div className={styles.sourceInfo} title={page.sourceFile.name}>
                  {page.sourceFile.name}
                  {page.sourceType === 'pdf' ? ` (p.${page.sourcePageIndex})` : ''}
                </div>
              </div>

              <div className={styles.thumbnailArea}>
                <ManifestPageThumbnail page={page} pdfDocCache={pdfDocCacheRef.current} />
                {page.isExcluded && <div className={styles.excludedOverlay}>Excluded from final PDF</div>}
                <button
                  type="button"
                  className={styles.previewCornerBtn}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPageId(page.id);
                    setPreviewPageId(page.id);
                  }}
                  aria-label={`Preview ${outputNum ? `page ${outputNum}` : 'excluded page'}`}
                >
                  Preview
                </button>
              </div>

              <div className={styles.toolbar}>
                <div className={styles.btnGroup} role="group" aria-label="Reorder page">
                  <button
                    type="button"
                    className={styles.toolBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMoveUp(index);
                    }}
                    disabled={isFirst}
                    aria-label={`Move page ${outputNum || index + 1} earlier`}
                  >
                    &uarr; Earlier
                  </button>
                  <button
                    type="button"
                    className={styles.toolBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMoveDown(index);
                    }}
                    disabled={isLast}
                    aria-label={`Move page ${outputNum || index + 1} later`}
                  >
                    &darr; Later
                  </button>
                </div>

                <div className={styles.btnGroup} role="group" aria-label="Rotate page">
                  <button
                    type="button"
                    className={styles.toolBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRotate(page.id, 'ccw');
                    }}
                    aria-label={`Rotate page ${outputNum || index + 1} counter-clockwise`}
                  >
                    &#8634; -90&deg;
                  </button>
                  <button
                    type="button"
                    className={styles.toolBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRotate(page.id, 'cw');
                    }}
                    aria-label={`Rotate page ${outputNum || index + 1} clockwise`}
                  >
                    &#8635; +90&deg;
                  </button>
                </div>

                <div className={styles.actionGroup}>
                  {page.sourceType === 'image' && (
                    <button
                      type="button"
                      className={styles.adjustBtn}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveAdjustPageId(page.id);
                      }}
                      aria-label={`Crop and adjust page ${outputNum || index + 1}`}
                    >
                      Crop / Adjust
                    </button>
                  )}

                  {!page.isExcluded ? (
                    <button
                      type="button"
                      className={styles.removeBtn}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemove(page.id);
                      }}
                      aria-label={`Remove page ${outputNum || index + 1}`}
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={styles.restoreBtn}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRestorePage(page.id);
                      }}
                      aria-label={`Restore page from ${page.sourceFile.name}`}
                    >
                      Restore
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {excludedPages.length > 0 && (
        <div className={styles.excludedSection}>
          {excludedPages.length} {excludedPages.length === 1 ? 'page is' : 'pages are'} excluded and will not appear in your downloaded PDF.
        </div>
      )}

      {previewPage && (
        <PagePreviewModal
          page={previewPage}
          outputPageNumber={outputNumberById.get(previewPage.id) || null}
          pdfDocCache={pdfDocCacheRef.current}
          onRotate={handleRotate}
          onClose={() => setPreviewPageId(null)}
        />
      )}

      {activeAdjustPage && (
        <ImageAdjustmentModal
          page={activeAdjustPage}
          onUpdate={(adjustments) => {
            onPagesChange(updatePageImageAdjustments(pages, activeAdjustPage.id, adjustments));
          }}
          onReset={() => {
            onPagesChange(resetPageImageAdjustments(pages, activeAdjustPage.id));
            setActiveAdjustPageId(null);
          }}
          onClose={() => setActiveAdjustPageId(null)}
        />
      )}
    </div>
  );
}
