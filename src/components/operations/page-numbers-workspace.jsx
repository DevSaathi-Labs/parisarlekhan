'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { PdfPreview } from '@/components/common/pdf-preview.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { addPageNumbers } from '@/operations/overlays.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './page-numbers-workspace.module.css';

export function PageNumbersWorkspace() {
  const [files, setFiles] = useState([]);
  const [position, setPosition] = useState('bottom-center');
  const [format, setFormat] = useState('number'); // 'number' | 'page-n' | 'n-of-total'
  const [startNumber, setStartNumber] = useState(1);
  const [excludedPages, setExcludedPages] = useState([]); // 1-based page numbers
  const [fontSize, setFontSize] = useState(10);
  const [colorHex, setColorHex] = useState('#475569');

  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const activePdf = files[0] || null;

  const toggleExcludePage = (pageNum) => {
    setExcludedPages((prev) => {
      if (prev.includes(pageNum)) {
        return prev.filter((p) => p !== pageNum);
      }
      return [...prev, pageNum].sort((a, b) => a - b);
    });
  };

  const handleApplyNumbers = async () => {
    if (!activePdf || isProcessing) return;
    setError(null);

    try {
      concurrencyGuard.acquire('add-page-numbers');
    } catch (guardErr) {
      setError(guardErr.userMessage);
      return;
    }

    setIsProcessing(true);

    try {
      const output = await addPageNumbers(activePdf, {
        position,
        format,
        startNumber: Number(startNumber),
        excludePages: excludedPages,
        fontSize: Number(fontSize),
        colorHex,
      });
      setResult(output);
    } catch (err) {
      setError(err.userMessage || err.message || 'Failed to add page numbers.');
    } finally {
      concurrencyGuard.release('add-page-numbers');
      setIsProcessing(false);
    }
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename={`numbered_${activePdf?.name || 'document.pdf'}`}
        pageCount={result.pageCount}
        onReset={() => {
          setResult(null);
          setFiles([]);
          setExcludedPages([]);
        }}
      />
    );
  }

  return (
    <div className={styles.container}>
      {!activePdf ? (
        <FileDropzone
          files={files}
          onFilesChange={setFiles}
          allowMultiple={false}
          description="Select a PDF to add clear, consistent page numbers."
        />
      ) : (
        <div className={styles.activeArea}>
          <div className={styles.topBar}>
            <span className={styles.docName}>{activePdf.name}</span>
            <button
              type="button"
              className={styles.changeBtn}
              onClick={() => {
                setFiles([]);
                setExcludedPages([]);
              }}
            >
              Change PDF
            </button>
          </div>

          <PdfPreview
            file={activePdf}
            selectedPage={excludedPages[0] || 1}
            onPageSelect={toggleExcludePage}
          />

          <div className={styles.configBox}>
            <div className={styles.controlsGrid}>
              <div className={styles.controlItem}>
                <label htmlFor="pn-position" className={styles.label}>
                  Number Placement:
                </label>
                <select
                  id="pn-position"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  className={styles.select}
                >
                  <option value="bottom-center">Bottom Center (Default)</option>
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="top-center">Top Center</option>
                  <option value="top-right">Top Right</option>
                  <option value="top-left">Top Left</option>
                </select>
              </div>

              <div className={styles.controlItem}>
                <label htmlFor="pn-format" className={styles.label}>
                  Numbering Format:
                </label>
                <select
                  id="pn-format"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  className={styles.select}
                >
                  <option value="number">1, 2, 3...</option>
                  <option value="page-n">Page 1, Page 2...</option>
                  <option value="n-of-total">Page 1 of N...</option>
                </select>
              </div>

              <div className={styles.controlItem}>
                <label htmlFor="pn-start-num" className={styles.label}>
                  Starting Page Number:
                </label>
                <input
                  id="pn-start-num"
                  type="number"
                  min="1"
                  value={startNumber}
                  onChange={(e) => setStartNumber(Number(e.target.value))}
                  className={styles.numInput}
                />
              </div>

              <div className={styles.controlItem}>
                <label htmlFor="pn-font-size" className={styles.label}>
                  Font Size ({fontSize} pt):
                </label>
                <input
                  id="pn-font-size"
                  type="range"
                  min="8"
                  max="16"
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className={styles.slider}
                />
              </div>
            </div>

            <div className={styles.excludedSummary}>
              <span>
                {excludedPages.length === 0
                  ? 'All pages will be numbered (click any thumbnail above to exclude cover pages or appendices).'
                  : `Excluded from numbering: Pages ${excludedPages.join(', ')}`}
              </span>
            </div>
          </div>

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleApplyNumbers}
              disabled={isProcessing}
            >
              {isProcessing ? 'Applying Page Numbers...' : 'Add Page Numbers'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
