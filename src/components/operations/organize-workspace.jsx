'use client';

import { useState, useEffect, useRef } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { OperationProgress } from '@/components/common/operation-progress.jsx';
import { organizePdfPages } from '@/operations/organize.js';
import { inspectPdfStructure } from '@/utils/file-validator.js';
import { getPdfjs } from '@/utils/pdf-loader.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './organize-workspace.module.css';

/**
 * Thumbnail canvas sub-component for Organize workspace with IntersectionObserver virtualization.
 */
function OrganizeThumbnailCanvas({ doc, pageNumber, rotation = 0 }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [isVisible, setIsVisible] = useState(pageNumber <= 8);

  useEffect(() => {
    if (isVisible || !containerRef.current || typeof IntersectionObserver === 'undefined') {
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
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible) return;
    let isCancelled = false;
    let renderTask = null;
    let pageRef = null;

    async function renderPage() {
      if (!doc || !canvasRef.current) return;

      try {
        pageRef = await doc.getPage(pageNumber);
        if (isCancelled) return;

        const unscaledViewport = pageRef.getViewport({ scale: 1 });
        const scale = 120 / unscaledViewport.width;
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
      } catch (err) {
        // Render cancel or error
      } finally {
        if (pageRef?.cleanup) {
          try { pageRef.cleanup(); } catch { /* ignore */ }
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
          // ignore
        }
      }
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
    };
  }, [doc, pageNumber, isVisible]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        minHeight: '120px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-sm)',
        overflow: 'hidden',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          maxWidth: '100%',
          maxHeight: '120px',
          display: 'block',
          transform: rotation ? `rotate(${rotation}deg)` : undefined,
          transition: 'transform 0.2s ease',
        }}
      />
    </div>
  );
}

export function OrganizeWorkspace() {
  const [files, setFiles] = useState([]);
  const [docInstance, setDocInstance] = useState(null);
  const [pageOrder, setPageOrder] = useState([]);
  const [pageRotations, setPageRotations] = useState({}); // { [origPageNum]: angle }
  const [history, setHistory] = useState([]); // Array<{ pageOrder, pageRotations }>
  const [draggedIdx, setDraggedIdx] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const abortRef = useRef(null);

  const activeFile = files[0] || null;

  useEffect(() => {
    let currentDoc = null;

    async function loadDocument() {
      if (!activeFile) {
        setPageOrder([]);
        setPageRotations({});
        setHistory([]);
        setDocInstance(null);
        return;
      }

      try {
        const buffer = await activeFile.arrayBuffer();
        const pdfjs = await getPdfjs();
        const inspection = await inspectPdfStructure(buffer, pdfjs);
        if (inspection.isValid) {
          currentDoc = inspection.doc;
          setDocInstance(inspection.doc);
          const initialOrder = Array.from({ length: inspection.pageCount }, (_, i) => i + 1);
          setPageOrder(initialOrder);
          setPageRotations({});
          setHistory([]);
        } else {
          setError(inspection.error || 'Failed to inspect PDF structure.');
        }
      } catch (err) {
        setError('Error loading PDF document.');
      }
    }

    loadDocument();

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

  const pushHistory = () => {
    setHistory((prev) => [...prev, { pageOrder, pageRotations }]);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, prev.length - 1));
    setPageOrder(previous.pageOrder);
    setPageRotations(previous.pageRotations);
  };

  const movePage = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= pageOrder.length) return;
    pushHistory();
    const updated = [...pageOrder];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);
    setPageOrder(updated);
  };

  const rotatePage = (origPageNum) => {
    pushHistory();
    setPageRotations((prev) => {
      const cur = prev[origPageNum] || 0;
      return {
        ...prev,
        [origPageNum]: (cur + 90) % 360,
      };
    });
  };

  const deletePage = (index) => {
    if (pageOrder.length <= 1) {
      setError('Cannot delete the last remaining page. The document must have at least one page.');
      return;
    }
    setError(null);
    pushHistory();
    const updated = pageOrder.filter((_, idx) => idx !== index);
    setPageOrder(updated);
  };

  const handleDragStart = (e, index) => {
    setDraggedIdx(index);
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e, targetIdx) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === targetIdx) return;
    pushHistory();
    const updated = [...pageOrder];
    const [moved] = updated.splice(draggedIdx, 1);
    updated.splice(targetIdx, 0, moved);
    setPageOrder(updated);
    setDraggedIdx(null);
  };

  const handleSaveOrganized = async () => {
    if (!activeFile || pageOrder.length === 0 || isProcessing) return;
    setError(null);

    try {
      concurrencyGuard.acquire('organize-pdf');
    } catch (guardErr) {
      setError(guardErr.userMessage);
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const output = await organizePdfPages(activeFile, pageOrder, {
        pageRotations,
        signal: controller.signal,
        onProgress: (p) => setProgress(p?.percent ?? 0),
      });
      setResult(output);
    } catch (err) {
      setError(err.userMessage || err.message || 'Failed to save organized PDF.');
    } finally {
      abortRef.current = null;
      concurrencyGuard.release('organize-pdf');
      setIsProcessing(false);
    }
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename={`organized_${activeFile?.name || 'document.pdf'}`}
        pageCount={result.pageCount}
        onReset={() => {
          setResult(null);
          setFiles([]);
          setPageOrder([]);
          setPageRotations({});
          setHistory([]);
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
            setPageOrder([]);
            setPageRotations({});
            setHistory([]);
          }}
          allowMultiple={false}
          description="Select a PDF document to resequence, drag-and-drop reorder, rotate, or delete pages."
        />
      ) : (
        <div className={styles.activeArea}>
          <div className={styles.toolbar}>
            <span className={styles.docTitle}>
              {activeFile.name} ({pageOrder.length} Pages)
            </span>
            <div className={styles.toolActions}>
              <button
                type="button"
                className={styles.undoBtn}
                onClick={handleUndo}
                disabled={history.length === 0}
                title="Undo last change"
              >
                ↺ Undo ({history.length})
              </button>
              <button
                type="button"
                className={styles.changeBtn}
                onClick={() => {
                  setFiles([]);
                  setPageOrder([]);
                  setPageRotations({});
                  setHistory([]);
                }}
              >
                Change Document
              </button>
            </div>
          </div>

          <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', margin: '0' }}>
            Drag and drop page cards to resequence, use ◀ / ▶ buttons for keyboard-friendly reordering, ↻ to rotate, or ✕ to remove pages.
          </p>

          <div className={styles.organizeGrid} role="region" aria-label="Organize Pages">
            {pageOrder.map((origPageNum, idx) => (
              <div
                key={`${origPageNum}-${idx}`}
                className={styles.pageCard}
                draggable
                onDragStart={(e) => handleDragStart(e, idx)}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, idx)}
                onDragEnd={() => setDraggedIdx(null)}
                style={{
                  opacity: draggedIdx === idx ? 0.4 : 1,
                  cursor: 'grab',
                }}
              >
                <div className={styles.cardHeader}>
                  <span className={styles.positionBadge}>#{idx + 1}</span>
                  <span className={styles.origBadge}>Orig P.{origPageNum}</span>
                </div>

                <OrganizeThumbnailCanvas
                  doc={docInstance}
                  pageNumber={origPageNum}
                  rotation={pageRotations[origPageNum] || 0}
                />

                <div className={styles.cardControls}>
                  <button
                    type="button"
                    className={styles.orderBtn}
                    onClick={() => movePage(idx, -1)}
                    disabled={idx === 0}
                    aria-label={`Move page ${origPageNum} left`}
                    title="Move left"
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    className={styles.orderBtn}
                    onClick={() => rotatePage(origPageNum)}
                    aria-label={`Rotate page ${origPageNum} 90 degrees`}
                    title="Rotate 90°"
                  >
                    ↻
                  </button>
                  <button
                    type="button"
                    className={styles.deleteBtn}
                    onClick={() => deletePage(idx)}
                    aria-label={`Remove page ${origPageNum}`}
                    title="Remove page (can be undone with Undo)"
                  >
                    ✕
                  </button>
                  <button
                    type="button"
                    className={styles.orderBtn}
                    onClick={() => movePage(idx, 1)}
                    disabled={idx === pageOrder.length - 1}
                    aria-label={`Move page ${origPageNum} right`}
                    title="Move right"
                  >
                    ▶
                  </button>
                </div>
              </div>
            ))}
          </div>

          {isProcessing && (
            <OperationProgress
              percent={progress}
              label="Generating Organized PDF..."
              onCancel={() => abortRef.current?.abort()}
            />
          )}

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleSaveOrganized}
              disabled={isProcessing || pageOrder.length === 0}
            >
              {isProcessing ? 'Generating Organized PDF...' : `Save Document (${pageOrder.length} Pages)`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
