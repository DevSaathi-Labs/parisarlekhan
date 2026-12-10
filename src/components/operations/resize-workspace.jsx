'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { PdfPreview } from '@/components/common/pdf-preview.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { OperationProgress } from '@/components/common/operation-progress.jsx';
import { useOperationRunner } from '@/hooks/use-operation-runner.js';
import { resizePdfPages, RESIZE_PRESETS } from '@/operations/resize.js';
import styles from './resize-workspace.module.css';

export function ResizeWorkspace() {
  const [files, setFiles] = useState([]);
  const [targetPreset, setTargetPreset] = useState('A4');
  const [orientation, setOrientation] = useState('portrait');
  const [mode, setMode] = useState('contain'); // 'contain' | 'fill' | 'crop'
  const [selectedPages, setSelectedPages] = useState([]);
  const runner = useOperationRunner('resize-pdf');
  const { isProcessing, progress, error, setError, result } = runner;

  const activePdf = files[0] || null;

  const handlePageSelect = (pageNum) => {
    setSelectedPages((prev) => {
      if (prev.includes(pageNum)) {
        return prev.filter((p) => p !== pageNum);
      }
      return [...prev, pageNum].sort((a, b) => a - b);
    });
  };

  const handleResize = async () => {
    if (!activePdf || isProcessing) return;
    await runner.run(({ signal, onProgress }) =>
      resizePdfPages(activePdf, {
        targetPreset,
        orientation,
        mode,
        pageNumbers: selectedPages.length > 0 ? selectedPages : undefined,
        signal,
        onProgress,
      })
    );
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename={`resized_${activePdf?.name || 'document.pdf'}`}
        pageCount={result.pageCount}
        onReset={() => {
          runner.reset();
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
          description="Select a PDF document to adjust its page dimensions to standard sizes."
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
            <div className={styles.controlsGrid}>
              <div className={styles.controlItem}>
                <label htmlFor="rz-preset" className={styles.label}>
                  Target Standard Size:
                </label>
                <select
                  id="rz-preset"
                  value={targetPreset}
                  onChange={(e) => setTargetPreset(e.target.value)}
                  className={styles.select}
                >
                  {Object.entries(RESIZE_PRESETS).map(([key, info]) => (
                    <option key={key} value={key}>
                      {info.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.controlItem}>
                <label htmlFor="rz-orientation" className={styles.label}>
                  Page Orientation:
                </label>
                <select
                  id="rz-orientation"
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value)}
                  className={styles.select}
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </div>

              <div className={styles.controlItem}>
                <label htmlFor="rz-mode" className={styles.label}>
                  Content Scaling Behavior:
                </label>
                <select
                  id="rz-mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                  className={styles.select}
                >
                  <option value="contain">Fit Entire Page (Proportional - Recommended)</option>
                  <option value="crop">Fill &amp; Center Crop (May clip overflow)</option>
                  <option value="fill">Stretch to Edge (Distorts aspect ratio)</option>
                </select>
              </div>
            </div>

            <div className={styles.modeDescriptionBox}>
              <strong>Scaling Mode Explanation:</strong>
              {mode === 'contain' && (
                <p>
                  Preserves original aspect ratio completely. Scales content to fit cleanly within the target page without clipping any text or borders.
                </p>
              )}
              {mode === 'crop' && (
                <p>
                  Scales content proportionally to fill the target dimensions completely. Any excess content exceeding the new canvas will be clipped outside page edges.
                </p>
              )}
              {mode === 'fill' && (
                <p>
                  Stretches content horizontally and vertically to match the new size. Original proportions are not preserved.
                </p>
              )}
            </div>

            <div className={styles.pageScope}>
              <span>
                {selectedPages.length === 0
                  ? 'Resizing: All Pages (click thumbnails above to resize specific pages only)'
                  : `Resizing: ${selectedPages.length} Selected Page(s)`}
              </span>
            </div>
          </div>

          {isProcessing && (
            <OperationProgress percent={progress} label="Resizing PDF..." onCancel={runner.cancel} />
          )}

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleResize}
              disabled={isProcessing}
            >
              {isProcessing ? 'Resizing PDF...' : `Resize to ${targetPreset}`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
