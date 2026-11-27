'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { PdfPreview } from '@/components/common/pdf-preview.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { addWatermark } from '@/operations/overlays.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './watermark-workspace.module.css';

export function WatermarkWorkspace() {
  const [files, setFiles] = useState([]);
  const [watermarkText, setWatermarkText] = useState('DRAFT');
  const [fontSize, setFontSize] = useState(48);
  const [rotationDegrees, setRotationDegrees] = useState(45);
  const [opacity, setOpacity] = useState(0.2);
  const [colorHex, setColorHex] = useState('#64748b');

  const [selectedPages, setSelectedPages] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const activePdf = files[0] || null;

  const handlePageSelect = (pageNum) => {
    setSelectedPages((prev) => {
      if (prev.includes(pageNum)) {
        return prev.filter((p) => p !== pageNum);
      }
      return [...prev, pageNum].sort((a, b) => a - b);
    });
  };

  const handleApplyWatermark = async () => {
    if (!activePdf || isProcessing) return;
    setError(null);

    try {
      concurrencyGuard.acquire('add-watermark');
    } catch (guardErr) {
      setError(guardErr.userMessage);
      return;
    }

    setIsProcessing(true);

    try {
      const output = await addWatermark(activePdf, {
        watermarkText,
        fontSize: Number(fontSize),
        rotationDegrees: Number(rotationDegrees),
        opacity: Number(opacity),
        colorHex,
        pageNumbers: selectedPages.length > 0 ? selectedPages : undefined,
      });
      setResult(output);
    } catch (err) {
      setError(err.userMessage || err.message || 'Failed to apply watermark.');
    } finally {
      concurrencyGuard.release('add-watermark');
      setIsProcessing(false);
    }
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename={`watermarked_${activePdf?.name || 'document.pdf'}`}
        pageCount={result.pageCount}
        onReset={() => {
          setResult(null);
          setFiles([]);
          setSelectedPages([]);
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
          description="Select a PDF to stamp with custom diagonal or centered watermark text."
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
                setSelectedPages([]);
              }}
            >
              Change PDF
            </button>
          </div>

          <PdfPreview
            file={activePdf}
            selectedPage={selectedPages[0] || 1}
            onPageSelect={handlePageSelect}
          />

          <div className={styles.configBox}>
            <div className={styles.fullWidth}>
              <label htmlFor="wm-text" className={styles.label}>
                Watermark Text:
              </label>
              <input
                id="wm-text"
                type="text"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                className={styles.textInput}
                placeholder="e.g. CONFIDENTIAL, DRAFT, INTERNAL USE"
              />
            </div>

            <div className={styles.controlsGrid}>
              <div className={styles.controlItem}>
                <label htmlFor="wm-font-size" className={styles.label}>
                  Size: {fontSize} pt
                </label>
                <input
                  id="wm-font-size"
                  type="range"
                  min="24"
                  max="72"
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className={styles.slider}
                />
              </div>

              <div className={styles.controlItem}>
                <label htmlFor="wm-angle" className={styles.label}>
                  Rotation: {rotationDegrees}°
                </label>
                <select
                  id="wm-angle"
                  value={rotationDegrees}
                  onChange={(e) => setRotationDegrees(Number(e.target.value))}
                  className={styles.select}
                >
                  <option value={45}>Diagonal (45°)</option>
                  <option value={0}>Horizontal (0°)</option>
                  <option value={-45}>Reverse Diagonal (-45°)</option>
                </select>
              </div>

              <div className={styles.controlItem}>
                <label htmlFor="wm-opacity" className={styles.label}>
                  Opacity: {Math.round(opacity * 100)}%
                </label>
                <input
                  id="wm-opacity"
                  type="range"
                  min="0.05"
                  max="0.5"
                  step="0.05"
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                  className={styles.slider}
                />
              </div>

              <div className={styles.controlItem}>
                <label htmlFor="wm-color" className={styles.label}>
                  Color:
                </label>
                <input
                  id="wm-color"
                  type="color"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  className={styles.colorPicker}
                />
              </div>
            </div>

            <div className={styles.pageScope}>
              <span>
                {selectedPages.length === 0
                  ? 'Watermarking: All Pages (click thumbnails above to target specific pages only)'
                  : `Watermarking: ${selectedPages.length} Selected Page(s)`}
              </span>
            </div>
          </div>

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleApplyWatermark}
              disabled={isProcessing || !watermarkText.trim()}
            >
              {isProcessing ? 'Watermarking PDF...' : 'Apply Watermark'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
