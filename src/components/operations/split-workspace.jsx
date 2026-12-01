'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { PdfPreview } from '@/components/common/pdf-preview.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { extractPages, removePages } from '@/operations/split.js';
import { parsePageSelection, formatPageSelection, invertPageSelection } from '@/utils/page-selection.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './split-workspace.module.css';

export function SplitWorkspace() {
  const [files, setFiles] = useState([]);
  const [mode, setMode] = useState('extract'); // 'extract' | 'remove'
  const [rangeInput, setRangeInput] = useState('');
  const [selectedPages, setSelectedPages] = useState([]);
  const [docPageCount, setDocPageCount] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const activeFile = files[0] || null;

  const handlePageThumbnailClick = (pageNum) => {
    setSelectedPages((prev) => {
      const next = prev.includes(pageNum)
        ? prev.filter((p) => p !== pageNum)
        : [...prev, pageNum].sort((a, b) => a - b);
      setRangeInput(formatPageSelection(next));
      return next;
    });
  };

  const handleRangeInputChange = (e) => {
    const val = e.target.value;
    setRangeInput(val);
    if (!docPageCount) return;
    try {
      if (val.trim()) {
        const parsed = parsePageSelection(val, docPageCount, { preserveOrder: true });
        setSelectedPages(parsed);
        setError(null);
      } else {
        setSelectedPages([]);
      }
    } catch {
      // Allow live typing
    }
  };

  const handleProcess = async () => {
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
      let pages = selectedPages;
      if (rangeInput.trim() && docPageCount > 0) {
        pages = parsePageSelection(rangeInput, docPageCount, { preserveOrder: true });
      }

      if (pages.length === 0) {
        throw new Error(
          mode === 'extract'
            ? 'Please select or specify at least one page to extract.'
            : 'Please select at least one page to remove.'
        );
      }

      let output;
      if (mode === 'extract') {
        output = await extractPages(activeFile, pages);
      } else {
        output = await removePages(activeFile, pages);
      }
      setResult(output);
    } catch (err) {
      setError(err.userMessage || err.message || 'Failed to process document.');
    } finally {
      concurrencyGuard.release('split-pdf');
      setIsProcessing(false);
    }
  };

  if (result) {
    const prefix = mode === 'extract' ? 'extracted' : 'trimmed';
    return (
      <ResultPanel
        blob={result.blob}
        filename={`${prefix}_${activeFile?.name || 'document.pdf'}`}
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

  // Generate badges for thumbnail preview
  const pageBadges = {};
  if (docPageCount > 0) {
    const selSet = new Set(selectedPages);
    for (let p = 1; p <= docPageCount; p++) {
      if (mode === 'extract') {
        pageBadges[p] = selSet.has(p) ? 'Extract ✓' : 'Omit';
      } else {
        pageBadges[p] = selSet.has(p) ? 'Remove ✕' : 'Keep ✓';
      }
    }
  }

  const remainingCount = docPageCount - selectedPages.length;
  const isRemoveAll = mode === 'remove' && selectedPages.length >= docPageCount && docPageCount > 0;

  return (
    <div className={styles.container}>
      {!activeFile ? (
        <FileDropzone
          files={files}
          onFilesChange={(newFiles) => {
            setFiles(newFiles);
            setRangeInput('');
            setSelectedPages([]);
          }}
          allowMultiple={false}
          description="Select a single PDF document to extract selected pages or remove unwanted pages."
        />
      ) : (
        <div className={styles.activeArea}>
          <div className={styles.topBar}>
            <span className={styles.docName}>
              {activeFile.name} ({docPageCount || '...'} Pages)
            </span>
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

          <div style={{ display: 'flex', gap: '0.5rem', background: 'var(--color-bg-surface)', padding: '0.35rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
            <button
              type="button"
              onClick={() => {
                setMode('extract');
                setError(null);
              }}
              style={{
                flex: 1,
                padding: '0.5rem 1rem',
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                background: mode === 'extract' ? 'var(--color-primary)' : 'transparent',
                color: mode === 'extract' ? '#ffffff' : 'var(--color-text-main)',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Extract Selected Pages
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('remove');
                setError(null);
              }}
              style={{
                flex: 1,
                padding: '0.5rem 1rem',
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                background: mode === 'remove' ? 'var(--color-primary)' : 'transparent',
                color: mode === 'remove' ? '#ffffff' : 'var(--color-text-main)',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Remove Selected Pages
            </button>
          </div>

          <PdfPreview
            file={activeFile}
            selectedPages={selectedPages}
            pageBadges={pageBadges}
            onLoadSuccess={setDocPageCount}
            onPageSelect={handlePageThumbnailClick}
          />

          <div className={styles.optionsBox}>
            <label htmlFor="split-range-input" className={styles.label}>
              {mode === 'extract' ? 'Pages to Extract (e.g. 1-3, 5):' : 'Pages to Remove (e.g. 1, 4-6):'}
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
              {mode === 'extract'
                ? `Click thumbnails above or type comma-separated ranges. Selected: ${selectedPages.length} of ${docPageCount} pages.`
                : `Click thumbnails above to mark pages for removal. Remaining: ${remainingCount} of ${docPageCount} pages.`}
            </span>
          </div>

          {isRemoveAll && (
            <StatusAlert
              type="error"
              message="Cannot remove all pages: the resulting document must contain at least one page."
            />
          )}

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleProcess}
              disabled={isProcessing || selectedPages.length === 0 || isRemoveAll}
            >
              {isProcessing
                ? 'Processing Document...'
                : mode === 'extract'
                ? `Extract ${selectedPages.length} Selected ${selectedPages.length === 1 ? 'Page' : 'Pages'}`
                : `Remove ${selectedPages.length} ${selectedPages.length === 1 ? 'Page' : 'Pages'} & Save (${remainingCount} Remaining)`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
