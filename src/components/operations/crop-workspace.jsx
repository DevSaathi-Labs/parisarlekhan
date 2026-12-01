'use client';

import { useState, useEffect, useRef } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { PdfPreview } from '@/components/common/pdf-preview.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { cropPdfPages, mapPreviewToPdfCoordinates } from '@/operations/crop.js';
import { useCanvasCrop } from '@/hooks/use-canvas-crop.js';
import { inspectPdfStructure } from '@/utils/file-validator.js';
import { getPdfjs } from '@/utils/pdf-loader.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './crop-workspace.module.css';

export function CropWorkspace() {
  const [files, setFiles] = useState([]);
  const [activePageNum, setActivePageNum] = useState(1);
  const [targetScope, setTargetScope] = useState('all'); // 'all' | 'current'
  const [docInstance, setDocInstance] = useState(null);
  const [docPageCount, setDocPageCount] = useState(0);

  // Render canvas & dimension tracking (logical CSS pixels vs physical PDF points)
  const canvasRef = useRef(null);
  const [viewportDims, setViewportDims] = useState({ width: 0, height: 0, pdfWidth: 595, pdfHeight: 842 });
  const [viewportWidthCap, setViewportWidthCap] = useState(() =>
    typeof window !== 'undefined' ? Math.min(450, window.innerWidth - 60) : 450
  );

  const {
    containerRef,
    selection: cropBox,
    setSelection: setCropBox,
    resetToFullBounds,
    resetToDefaultInset,
    pointerProps,
  } = useCanvasCrop({
    bounds: { width: viewportDims.width, height: viewportDims.height },
  });

  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const activeFile = files[0] || null;
  const pageInitializedRef = useRef({ doc: null, pageNum: null });

  // Track responsive container target width across window resize
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleResize = () => {
      setViewportWidthCap(Math.max(200, Math.min(450, window.innerWidth - 60)));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Load PDF structure
  useEffect(() => {
    let currentDoc = null;

    async function loadPdf() {
      if (!activeFile) {
        setDocInstance(null);
        setDocPageCount(0);
        return;
      }

      try {
        const buffer = await activeFile.arrayBuffer();
        const pdfjs = await getPdfjs();
        const inspection = await inspectPdfStructure(buffer, pdfjs);
        if (inspection.isValid) {
          currentDoc = inspection.doc;
          setDocInstance(inspection.doc);
          setDocPageCount(inspection.pageCount);
          setActivePageNum(1);
        } else {
          setError(inspection.error || 'Failed to inspect PDF structure.');
        }
      } catch {
        setError('Error loading PDF document.');
      }
    }

    loadPdf();

    return () => {
      if (currentDoc) {
        try {
          currentDoc.destroy();
        } catch {
          // ignore
        }
      }
    };
  }, [activeFile]);

  // Render current active page on main crop canvas (HiDPI backing-store aware)
  useEffect(() => {
    let isCancelled = false;
    let renderTask = null;
    let activePage = null;
    const canvasEl = canvasRef.current;

    async function renderActivePage() {
      if (!docInstance || !canvasEl) return;

      try {
        activePage = await docInstance.getPage(activePageNum);
        if (isCancelled) return;

        // Logical CSS display dimensions (max width ~450px) vs backing-store DPI pixels
        const unscaledViewport = activePage.getViewport({ scale: 1 });
        const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
        const cssScale = viewportWidthCap / unscaledViewport.width;
        const cssViewport = activePage.getViewport({ scale: cssScale });
        const renderViewport = activePage.getViewport({ scale: cssScale * dpr });

        const logicalWidth = Math.round(cssViewport.width);
        const logicalHeight = Math.round(cssViewport.height);

        const context = canvasEl.getContext('2d');
        canvasEl.width = Math.round(renderViewport.width);
        canvasEl.height = Math.round(renderViewport.height);
        canvasEl.style.width = `${logicalWidth}px`;
        canvasEl.style.height = `${logicalHeight}px`;

        const nextDims = {
          width: logicalWidth,
          height: logicalHeight,
          pdfWidth: unscaledViewport.width,
          pdfHeight: unscaledViewport.height,
        };
        setViewportDims(nextDims);

        // Only reset crop selection to default 8% inset when switching document or page
        const prevInit = pageInitializedRef.current;
        if (prevInit.doc !== docInstance || prevInit.pageNum !== activePageNum) {
          pageInitializedRef.current = { doc: docInstance, pageNum: activePageNum };
          resetToDefaultInset({ width: logicalWidth, height: logicalHeight });
        }

        renderTask = activePage.render({
          canvasContext: context,
          viewport: renderViewport,
        });

        await renderTask.promise;
      } catch {
        // Render cancel or error
      }
    }

    renderActivePage();

    return () => {
      isCancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
      if (activePage?.cleanup) {
        try {
          activePage.cleanup();
        } catch {
          // ignore
        }
      }
      if (canvasEl) {
        canvasEl.width = 0;
        canvasEl.height = 0;
      }
    };
  }, [docInstance, activePageNum, viewportWidthCap, resetToDefaultInset]);

  const handleReset = () => {
    resetToFullBounds();
  };

  const handleCrop = async () => {
    if (!activeFile || isProcessing) return;
    setError(null);

    try {
      concurrencyGuard.acquire('crop-pdf');
    } catch (guardErr) {
      setError(guardErr.userMessage);
      return;
    }

    setIsProcessing(true);

    try {
      // Convert preview coordinates to PDF points
      const pdfCropBox = mapPreviewToPdfCoordinates(cropBox, {
        previewWidth: viewportDims.width,
        previewHeight: viewportDims.height,
        pdfWidth: viewportDims.pdfWidth,
        pdfHeight: viewportDims.pdfHeight,
      });

      const output = await cropPdfPages(activeFile, {
        targetScope,
        selectedPages: targetScope === 'current' ? [activePageNum] : undefined,
        cropBox: pdfCropBox,
      });

      setResult(output);
    } catch (err) {
      setError(err.userMessage || err.message || 'Failed to crop PDF.');
    } finally {
      concurrencyGuard.release('crop-pdf');
      setIsProcessing(false);
    }
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename={`cropped_${activeFile?.name || 'document.pdf'}`}
        pageCount={result.pageCount}
        onReset={() => {
          setResult(null);
          setFiles([]);
          setActivePageNum(1);
        }}
      />
    );
  }

  return (
    <div className={styles.container}>
      {!activeFile ? (
        <FileDropzone
          files={files}
          onFilesChange={(newFiles) => {
            setFiles(newFiles);
            setActivePageNum(1);
          }}
          allowMultiple={false}
          description="Select a PDF to adjust visual page crop boundaries with touch or mouse."
        />
      ) : (
        <div className={styles.activeArea}>
          <div className={styles.topBar}>
            <span className={styles.docName}>{activeFile.name} (Page {activePageNum} of {docPageCount})</span>
            <button
              type="button"
              className={styles.changeBtn}
              onClick={() => {
                setFiles([]);
                setActivePageNum(1);
              }}
            >
              Change PDF
            </button>
          </div>

          <PdfPreview
            file={activeFile}
            selectedPage={activePageNum}
            onPageSelect={setActivePageNum}
          />

          <div className={styles.cropEditorArea}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-main)' }}>
              Drag across the page below to define your crop rectangle:
            </span>

            <div
              ref={containerRef}
              className={styles.canvasContainer}
              {...pointerProps}
              style={{ width: viewportDims.width || 'auto', height: viewportDims.height || 'auto' }}
            >
              <canvas ref={canvasRef} style={{ display: 'block' }} />

              <div
                className={styles.cropOverlay}
                style={{
                  left: `${cropBox.x}px`,
                  top: `${cropBox.y}px`,
                  width: `${cropBox.width}px`,
                  height: `${cropBox.height}px`,
                }}
              >
                <div className={styles.handle} style={{ top: -5, left: -5 }} />
                <div className={styles.handle} style={{ top: -5, right: -5 }} />
                <div className={styles.handle} style={{ bottom: -5, left: -5 }} />
                <div className={styles.handle} style={{ bottom: -5, right: -5 }} />
              </div>
            </div>
          </div>

          <div className={styles.controlsPanel}>
            <div className={styles.controlsGrid}>
              <div className={styles.inputGroup}>
                <label className={styles.label}>Left (px):</label>
                <input
                  type="number"
                  min="0"
                  max={viewportDims.width}
                  value={cropBox.x}
                  onChange={(e) => setCropBox((p) => ({ ...p, x: Number(e.target.value) }))}
                  className={styles.numInput}
                />
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Top (px):</label>
                <input
                  type="number"
                  min="0"
                  max={viewportDims.height}
                  value={cropBox.y}
                  onChange={(e) => setCropBox((p) => ({ ...p, y: Number(e.target.value) }))}
                  className={styles.numInput}
                />
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Width (px):</label>
                <input
                  type="number"
                  min="20"
                  max={viewportDims.width - cropBox.x}
                  value={cropBox.width}
                  onChange={(e) => setCropBox((p) => ({ ...p, width: Number(e.target.value) }))}
                  className={styles.numInput}
                />
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Height (px):</label>
                <input
                  type="number"
                  min="20"
                  max={viewportDims.height - cropBox.y}
                  value={cropBox.height}
                  onChange={(e) => setCropBox((p) => ({ ...p, height: Number(e.target.value) }))}
                  className={styles.numInput}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', marginTop: '0.5rem', flexWrap: 'wrap' }}>
              <span className={styles.label}>Apply Crop To:</span>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="cropScope"
                  checked={targetScope === 'all'}
                  onChange={() => setTargetScope('all')}
                />
                All Pages ({docPageCount})
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="cropScope"
                  checked={targetScope === 'current'}
                  onChange={() => setTargetScope('current')}
                />
                Current Page Only (Page {activePageNum})
              </label>

              <button
                type="button"
                onClick={handleReset}
                style={{
                  marginLeft: 'auto',
                  background: 'none',
                  border: '1px solid var(--color-border)',
                  padding: '0.35rem 0.75rem',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.8125rem',
                  cursor: 'pointer',
                }}
              >
                Reset to Full Page
              </button>
            </div>

            <div className={styles.disclosureNotice}>
              <strong>Notice regarding PDF CropBox:</strong> Cropping adjusts the visual viewport and printable area of the document. Under standard PDF specifications, content outside the crop box is visually hidden in PDF viewers, but remains present in the file binary. Cropping is not a replacement for irreversible redaction.
            </div>
          </div>

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleCrop}
              disabled={isProcessing || cropBox.width <= 10 || cropBox.height <= 10}
            >
              {isProcessing ? 'Cropping document...' : `Crop ${targetScope === 'all' ? 'all pages' : `page ${activePageNum}`} and export`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
