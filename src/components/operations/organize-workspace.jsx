'use client';

import { useState, useEffect } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { organizePdfPages } from '@/operations/organize.js';
import { inspectPdfStructure } from '@/utils/file-validator.js';
import { getPdfjs } from '@/utils/pdf-loader.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './organize-workspace.module.css';

export function OrganizeWorkspace() {
  const [files, setFiles] = useState([]);
  const [pageOrder, setPageOrder] = useState([]);
  const [history, setHistory] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const activeFile = files[0] || null;

  useEffect(() => {
    async function loadPageNumbers() {
      if (!activeFile) {
        setPageOrder([]);
        setHistory([]);
        return;
      }

      try {
        const buffer = await activeFile.arrayBuffer();
        const pdfjs = await getPdfjs();
        const inspection = await inspectPdfStructure(buffer, pdfjs);
        if (inspection.isValid) {
          const initialOrder = Array.from({ length: inspection.pageCount }, (_, i) => i + 1);
          setPageOrder(initialOrder);
          setHistory([]);
          if (inspection.doc) await inspection.doc.destroy();
        }
      } catch {
        // Handled in preview
      }
    }

    loadPageNumbers();
  }, [activeFile]);

  const updateOrderWithHistory = (newOrder) => {
    setHistory((prev) => [...prev, pageOrder]);
    setPageOrder(newOrder);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, prev.length - 1));
    setPageOrder(previous);
  };

  const movePage = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= pageOrder.length) return;
    const updated = [...pageOrder];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);
    updateOrderWithHistory(updated);
  };

  const deletePage = (index) => {
    if (pageOrder.length <= 1) {
      setError('Cannot delete the last remaining page.');
      return;
    }
    setError(null);
    const updated = pageOrder.filter((_, idx) => idx !== index);
    updateOrderWithHistory(updated);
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

    try {
      const output = await organizePdfPages(activeFile, pageOrder);
      setResult(output);
    } catch (err) {
      setError(err.userMessage || 'Failed to save organized PDF.');
    } finally {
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
          onFilesChange={setFiles}
          allowMultiple={false}
          description="Select a PDF document to resequence, reorder, or delete pages."
        />
      ) : (
        <div className={styles.activeArea}>
          <div className={styles.toolbar}>
            <span className={styles.docTitle}>{activeFile.name} ({pageOrder.length} Pages)</span>
            <div className={styles.toolActions}>
              <button
                type="button"
                className={styles.undoBtn}
                onClick={handleUndo}
                disabled={history.length === 0}
                title="Undo last change"
              >
                ↺ Undo
              </button>
              <button
                type="button"
                className={styles.changeBtn}
                onClick={() => {
                  setFiles([]);
                  setPageOrder([]);
                  setHistory([]);
                }}
              >
                Change Document
              </button>
            </div>
          </div>

          <div className={styles.organizeGrid} role="region" aria-label="Organize Pages">
            {pageOrder.map((origPageNum, idx) => (
              <div key={`${origPageNum}-${idx}`} className={styles.pageCard}>
                <div className={styles.cardHeader}>
                  <span className={styles.positionBadge}>#{idx + 1}</span>
                  <span className={styles.origBadge}>Orig P.{origPageNum}</span>
                </div>

                <div className={styles.placeholderPage}>
                  <span>Page {origPageNum}</span>
                </div>

                <div className={styles.cardControls}>
                  <button
                    type="button"
                    className={styles.orderBtn}
                    onClick={() => movePage(idx, -1)}
                    disabled={idx === 0}
                    aria-label={`Move page ${origPageNum} left`}
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    className={styles.deleteBtn}
                    onClick={() => deletePage(idx)}
                    aria-label={`Delete page ${origPageNum}`}
                    title="Delete page"
                  >
                    ✕
                  </button>
                  <button
                    type="button"
                    className={styles.orderBtn}
                    onClick={() => movePage(idx, 1)}
                    disabled={idx === pageOrder.length - 1}
                    aria-label={`Move page ${origPageNum} right`}
                  >
                    ▶
                  </button>
                </div>
              </div>
            ))}
          </div>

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
