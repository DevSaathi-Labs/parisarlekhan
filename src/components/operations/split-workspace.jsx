'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { PdfPreview } from '@/components/common/pdf-preview.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { extractPages, parsePageRange } from '@/operations/split.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './split-workspace.module.css';

export function SplitWorkspace() {
  const [files, setFiles] = useState([]);
  const [rangeInput, setRangeInput] = useState('');
  const [selectedPages, setSelectedPages] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const activeFile = files[0] || null;

  const handlePageThumbnailClick = (pageNum) => {
    setSelectedPages((prev) => {
      const next = prev.includes(pageNum)
        ? prev.filter((p) => p !== pageNum)
        : [...prev, pageNum].sort((a, b) => a - b);
      setRangeInput(next.join(', '));
      return next;
    });
  };

  const handleRangeInputChange = (e) => {
    const val = e.target.value;
    setRangeInput(val);
  };

  const handleExtract = async () => {
    if (!activeFile || isProcessing) return;
    setError(null);

    try {
      concurrencyGuard.acquire('split-pdf');
    } catch (guardErr) {
      setError(guardErr.userMessage);
      return;
    }

    setIsProcessing(true);

    try {
      let pagesToExtract = selectedPages;
      if (rangeInput.trim()) {
        pagesToExtract = parsePageRange(rangeInput, 9999);
      }

      if (pagesToExtract.length === 0) {
        setError('Please select or specify at least one page to extract.');
        setIsProcessing(false);
        concurrencyGuard.release('split-pdf');
        return;
      }

      const output = await extractPages(activeFile, pagesToExtract);
      setResult(output);
    } catch (err) {
      setError(err.userMessage || err.message || 'Failed to split document.');
    } finally {
      concurrencyGuard.release('split-pdf');
      setIsProcessing(false);
    }
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename={`split_${activeFile?.name || 'document.pdf'}`}
        pageCount={result.pageCount}
        onReset={() => {
          setResult(null);
          setFiles([]);
          setRangeInput('');
          setSelectedPages([]);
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
          description="Select a single PDF document to extract pages or split into parts."
        />
      ) : (
        <div className={styles.activeArea}>
          <div className={styles.topBar}>
            <span className={styles.docName}>{activeFile.name}</span>
            <button
              type="button"
              className={styles.changeBtn}
              onClick={() => {
                setFiles([]);
                setRangeInput('');
                setSelectedPages([]);
              }}
            >
              Change Document
            </button>
          </div>

          <PdfPreview
            file={activeFile}
            selectedPage={selectedPages[0] || 1}
            onPageSelect={handlePageThumbnailClick}
          />

          <div className={styles.optionsBox}>
            <label htmlFor="split-range-input" className={styles.label}>
              Page Selection / Ranges:
            </label>
            <input
              id="split-range-input"
              type="text"
              className={styles.rangeInput}
              placeholder="e.g. 1-3, 5, 8-10 (or click thumbnails above)"
              value={rangeInput}
              onChange={handleRangeInputChange}
            />
            <span className={styles.hint}>
              Click thumbnails above or type comma-separated ranges.
            </span>
          </div>

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleExtract}
              disabled={isProcessing || (!rangeInput.trim() && selectedPages.length === 0)}
            >
              {isProcessing ? 'Extracting Pages...' : 'Extract Selected Pages'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
