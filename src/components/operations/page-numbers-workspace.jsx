'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { PdfPreview } from '@/components/common/pdf-preview.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { addPageNumbers } from '@/operations/overlays.js';
import { parsePageSelection, formatPageSelection } from '@/utils/page-selection.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './page-numbers-workspace.module.css';

export function PageNumbersWorkspace() {
  const [files, setFiles] = useState([]);
  const [position, setPosition] = useState('bottom-center');
  const [format, setFormat] = useState('number'); // 'number' | 'page-n' | 'n-of-total'
  const [startNumber, setStartNumber] = useState(1);
  const [numberingOffset, setNumberingOffset] = useState(0);
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');
  const [margin, setMargin] = useState(24);
  const [fontSize, setFontSize] = useState(10);
  const [colorHex, setColorHex] = useState('#475569');

  const [selectionMode, setSelectionMode] = useState('all'); // 'all' | 'range' | 'exclude'
  const [excludedPages, setExcludedPages] = useState([]); // 1-based page numbers
  const [rangeInput, setRangeInput] = useState('');
  const [docPageCount, setDocPageCount] = useState(0);

  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const activePdf = files[0] || null;

  const toggleExcludePage = (pageNum) => {
    setExcludedPages((prev) => {
      const next = prev.includes(pageNum)
        ? prev.filter((p) => p !== pageNum)
        : [...prev, pageNum].sort((a, b) => a - b);
      return next;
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
      let targetPages;
      let excluded = excludedPages;

      if (selectionMode === 'range' && rangeInput.trim() && docPageCount > 0) {
        targetPages = parsePageSelection(rangeInput, docPageCount);
      } else if (selectionMode === 'all') {
        excluded = [];
      }

      const output = await addPageNumbers(activePdf, {
        position,
        format,
        startNumber: Number(startNumber),
        numberingOffset: Number(numberingOffset),
        prefix,
        suffix,
        margin: Number(margin),
        fontSize: Number(fontSize),
        colorHex,
        excludePages: selectionMode === 'exclude' ? excluded : [],
        pageNumbers: targetPages,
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
          setRangeInput('');
        }}
      />
    );
  }

  // Generate live preview badges showing the exact number string that will appear on each thumbnail
  const pageBadges = {};
  if (docPageCount > 0) {
    let targetSet;
    if (selectionMode === 'range' && rangeInput.trim()) {
      try {
        targetSet = new Set(parsePageSelection(rangeInput, docPageCount));
      } catch {
        targetSet = new Set(Array.from({ length: docPageCount }, (_, i) => i + 1));
      }
    } else if (selectionMode === 'exclude') {
      const exSet = new Set(excludedPages);
      targetSet = new Set(
        Array.from({ length: docPageCount }, (_, i) => i + 1).filter((p) => !exSet.has(p))
      );
    } else {
      targetSet = new Set(Array.from({ length: docPageCount }, (_, i) => i + 1));
    }

    let countIdx = 0;
    const totalActive = targetSet.size;
    for (let p = 1; p <= docPageCount; p++) {
      if (targetSet.has(p)) {
        const num = Number(startNumber) + countIdx + Number(numberingOffset);
        countIdx++;
        let label = `${num}`;
        if (format === 'page-n') label = `Page ${num}`;
        if (format === 'n-of-total') label = `Page ${num} of ${totalActive}`;
        pageBadges[p] = `${prefix}${label}${suffix}`;
      } else {
        pageBadges[p] = 'Skipped';
      }
    }
  }

  return (
    <div className={styles.container}>
      {!activePdf ? (
        <FileDropzone
          files={files}
          onFilesChange={(newFiles) => {
            setFiles(newFiles);
            setExcludedPages([]);
            setRangeInput('');
          }}
          allowMultiple={false}
          description="Select a PDF to add clear, consistent page numbers with custom placement, prefixes, and ranges."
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
                setRangeInput('');
              }}
            >
              Change PDF
            </button>
          </div>

          <PdfPreview
            file={activePdf}
            selectedPages={selectionMode === 'exclude' ? excludedPages : []}
            pageBadges={pageBadges}
            onLoadSuccess={setDocPageCount}
            onPageSelect={selectionMode === 'exclude' ? toggleExcludePage : undefined}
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
                  Starting Number:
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
                <label htmlFor="pn-offset" className={styles.label}>
                  Numbering Offset:
                </label>
                <input
                  id="pn-offset"
                  type="number"
                  value={numberingOffset}
                  onChange={(e) => setNumberingOffset(Number(e.target.value))}
                  className={styles.numInput}
                />
              </div>

              <div className={styles.controlItem}>
                <label htmlFor="pn-margin" className={styles.label}>
                  Margin ({margin} pt):
                </label>
                <input
                  id="pn-margin"
                  type="range"
                  min="10"
                  max="60"
                  value={margin}
                  onChange={(e) => setMargin(Number(e.target.value))}
                  className={styles.slider}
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
                  max="18"
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className={styles.slider}
                />
              </div>

              <div className={styles.controlItem}>
                <label htmlFor="pn-color" className={styles.label}>
                  Text Color:
                </label>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    id="pn-color"
                    type="color"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    style={{ width: '40px', height: '36px', padding: '0', border: '1px solid var(--color-border)', borderRadius: '4px' }}
                  />
                  <input
                    type="text"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    style={{
                      width: '90px',
                      padding: '0.4rem 0.5rem',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border)',
                      fontSize: '0.875rem',
                    }}
                  />
                </div>
              </div>

              <div className={styles.controlItem}>
                <label htmlFor="pn-prefix" className={styles.label}>
                  Prefix (Optional):
                </label>
                <input
                  id="pn-prefix"
                  type="text"
                  placeholder="e.g. Page "
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  className={styles.numInput}
                />
              </div>

              <div className={styles.controlItem}>
                <label htmlFor="pn-suffix" className={styles.label}>
                  Suffix (Optional):
                </label>
                <input
                  id="pn-suffix"
                  type="text"
                  placeholder="e.g. - Draft"
                  value={suffix}
                  onChange={(e) => setSuffix(e.target.value)}
                  className={styles.numInput}
                />
              </div>
            </div>

            <div style={{ marginTop: '1rem', borderTop: '1px solid var(--color-border)', paddingTop: '1rem' }}>
              <span className={styles.label} style={{ display: 'block', marginBottom: '0.5rem' }}>
                Page Selection Scope:
              </span>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="selectionMode"
                    checked={selectionMode === 'all'}
                    onChange={() => setSelectionMode('all')}
                  />
                  All Pages
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="selectionMode"
                    checked={selectionMode === 'range'}
                    onChange={() => setSelectionMode('range')}
                  />
                  Custom Range
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="selectionMode"
                    checked={selectionMode === 'exclude'}
                    onChange={() => setSelectionMode('exclude')}
                  />
                  Exclude Specific Pages ({excludedPages.length})
                </label>
              </div>

              {selectionMode === 'range' && (
                <input
                  type="text"
                  placeholder="e.g. 2-5, 8 (applies numbers only to these pages)"
                  value={rangeInput}
                  onChange={(e) => setRangeInput(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--color-border)',
                    fontSize: '0.875rem',
                  }}
                />
              )}

              {selectionMode === 'exclude' && (
                <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                  {excludedPages.length === 0
                    ? 'Click any thumbnail above to exclude it from numbering.'
                    : `Excluded: Pages ${excludedPages.join(', ')}`}
                </span>
              )}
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
