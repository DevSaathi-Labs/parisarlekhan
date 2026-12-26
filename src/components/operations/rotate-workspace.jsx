'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { PdfPreview } from '@/components/common/pdf-preview.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { OperationProgress } from '@/components/common/operation-progress.jsx';
import { useOperationRunner } from '@/hooks/use-operation-runner.js';
import { rotatePdfPages } from '@/operations/rotate.js';
import { parsePageSelection, formatPageSelection } from '@/utils/page-selection.js';
import styles from './rotate-workspace.module.css';

export function RotateWorkspace() {
  const [files, setFiles] = useState([]);
  const [rotationAngle, setRotationAngle] = useState(90);
  const [direction, setDirection] = useState('clockwise'); // 'clockwise' | 'counterclockwise'
  const [targetScope, setTargetScope] = useState('all'); // 'all' | 'custom'
  const [selectedPages, setSelectedPages] = useState([]);
  const [rangeInput, setRangeInput] = useState('');
  const [docPageCount, setDocPageCount] = useState(0);
  const [pageRotations, setPageRotations] = useState({}); // { [pageNum]: deltaAngle }
  const runner = useOperationRunner('rotate-pdf');
  const { isProcessing, progress, error, setError, result } = runner;

  const activeFile = files[0] || null;

  const handlePageSelect = (pageNum) => {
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
      // User is still typing
    }
  };

  const handleIndividualRotate = (pageNum, angleDelta) => {
    setPageRotations((prev) => {
      const current = prev[pageNum] || 0;
      const next = ((current + angleDelta) % 360 + 360) % 360;
      return {
        ...prev,
        [pageNum]: next,
      };
    });
  };

  const handleRotate = async () => {
    if (!activeFile || isProcessing) return;
    await runner.run(({ signal, onProgress }) => {
      let pagesToRotate = selectedPages;
      if (targetScope === 'custom') {
        if (rangeInput.trim() && docPageCount > 0) {
          pagesToRotate = parsePageSelection(rangeInput, docPageCount);
        }
        if (pagesToRotate.length === 0) {
          throw new Error('Please select at least one page to rotate.');
        }
      }

      const hasPerItemRotations = Object.values(pageRotations).some((r) => r !== 0);
      let options;
      if (hasPerItemRotations) {
        const mergedRotations = { ...pageRotations };
        const globalDelta = direction === 'clockwise' ? rotationAngle : (360 - rotationAngle) % 360;
        const targetPages =
          targetScope === 'all'
            ? Array.from({ length: docPageCount }, (_, i) => i + 1)
            : pagesToRotate;
        for (const p of targetPages) {
          mergedRotations[p] = (((mergedRotations[p] || 0) + globalDelta) % 360 + 360) % 360;
        }
        options = { pageRotations: mergedRotations, signal, onProgress };
      } else {
        options = {
          rotationAngle,
          direction,
          target: targetScope,
          selectedPages: pagesToRotate,
          signal,
          onProgress,
        };
      }

      return rotatePdfPages(activeFile, options);
    });
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename={`rotated_${activeFile?.name || 'document.pdf'}`}
        pageCount={result.pageCount}
        onReset={() => {
          runner.reset();
          setFiles([]);
          setSelectedPages([]);
          setRangeInput('');
          setPageRotations({});
          setDocPageCount(0);
        }}
      />
    );
  }

  // Calculate preview rotation map: combines global rotation and individual adjustments
  const previewRotations = { ...pageRotations };
  if (targetScope === 'all') {
    const delta = direction === 'clockwise' ? rotationAngle : (360 - rotationAngle) % 360;
    for (let p = 1; p <= docPageCount; p++) {
      previewRotations[p] = (((previewRotations[p] || 0) + delta) % 360 + 360) % 360;
    }
  } else {
    const delta = direction === 'clockwise' ? rotationAngle : (360 - rotationAngle) % 360;
    for (const p of selectedPages) {
      previewRotations[p] = (((previewRotations[p] || 0) + delta) % 360 + 360) % 360;
    }
  }

  return (
    <div className={styles.container}>
      {!activeFile ? (
        <FileDropzone
          files={files}
          onFilesChange={(newFiles) => {
            setFiles(newFiles);
            setSelectedPages([]);
            setRangeInput('');
            setPageRotations({});
            setDocPageCount(0);
          }}
          allowMultiple={false}
          description="Select a PDF document to rotate all or specific pages clockwise or counter-clockwise."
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
                setSelectedPages([]);
                setRangeInput('');
                setPageRotations({});
                setDocPageCount(0);
              }}
            >
              Change Document
            </button>
          </div>

          <PdfPreview
            file={activeFile}
            selectedPages={selectedPages}
            pageRotations={previewRotations}
            onLoadSuccess={setDocPageCount}
            onPageSelect={handlePageSelect}
            renderCardFooter={(pageNum) => (
              <div style={{ display: 'flex', gap: '0.25rem', justifyContent: 'center' }}>
                <button
                  type="button"
                  title="Rotate 90° Counter-Clockwise"
                  style={{
                    background: 'var(--color-bg-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '4px',
                    padding: '2px 6px',
                    fontSize: '11px',
                    cursor: 'pointer',
                  }}
                  onClick={() => handleIndividualRotate(pageNum, -90)}
                >
                  ↺ 90°
                </button>
                <button
                  type="button"
                  title="Rotate 90° Clockwise"
                  style={{
                    background: 'var(--color-bg-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '4px',
                    padding: '2px 6px',
                    fontSize: '11px',
                    cursor: 'pointer',
                  }}
                  onClick={() => handleIndividualRotate(pageNum, 90)}
                >
                  ↻ 90°
                </button>
              </div>
            )}
          />

          <div className={styles.controlsGrid}>
            <div className={styles.controlGroup}>
              <span className={styles.groupLabel}>Rotation Angle:</span>
              <div className={styles.radioGroup}>
                {[90, 180, 270].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    className={`${styles.angleBtn} ${rotationAngle === deg ? styles.activeBtn : ''}`}
                    onClick={() => setRotationAngle(deg)}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.controlGroup}>
              <span className={styles.groupLabel}>Direction:</span>
              <div className={styles.radioGroup}>
                <button
                  type="button"
                  className={`${styles.angleBtn} ${direction === 'clockwise' ? styles.activeBtn : ''}`}
                  onClick={() => setDirection('clockwise')}
                >
                  ↻ Clockwise
                </button>
                <button
                  type="button"
                  className={`${styles.angleBtn} ${direction === 'counterclockwise' ? styles.activeBtn : ''}`}
                  onClick={() => setDirection('counterclockwise')}
                >
                  ↺ Counter-Clockwise
                </button>
              </div>
            </div>

            <div className={styles.controlGroup}>
              <span className={styles.groupLabel}>Target Scope:</span>
              <div className={styles.scopeGroup}>
                <label className={styles.radioLabel}>
                  <input
                    type="radio"
                    name="scope"
                    checked={targetScope === 'all'}
                    onChange={() => setTargetScope('all')}
                  />
                  <span>All Pages ({docPageCount || '...'})</span>
                </label>
                <label className={styles.radioLabel}>
                  <input
                    type="radio"
                    name="scope"
                    checked={targetScope === 'custom'}
                    onChange={() => setTargetScope('custom')}
                  />
                  <span>Selected Pages ({selectedPages.length})</span>
                </label>
              </div>
            </div>
          </div>

          {targetScope === 'custom' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label htmlFor="rotatePageRange" style={{ fontSize: '0.875rem', fontWeight: 600 }}>
                Page Range or Numbers (e.g. 1-3, 5):
              </label>
              <input
                id="rotatePageRange"
                type="text"
                value={rangeInput}
                onChange={handleRangeInputChange}
                placeholder="e.g. 1-3, 5, 8"
                style={{
                  padding: '0.5rem 0.75rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg-base)',
                  color: 'var(--color-text-main)',
                  fontSize: '0.875rem',
                }}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                Click thumbnails above to toggle selection, or type page numbers directly.
              </span>
            </div>
          )}

          {isProcessing && (
            <OperationProgress percent={progress} label="Rotating Document..." onCancel={runner.cancel} />
          )}

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleRotate}
              disabled={isProcessing || (targetScope === 'custom' && selectedPages.length === 0)}
            >
              {isProcessing
                ? 'Rotating Document...'
                : `Rotate ${targetScope === 'all' ? 'All Pages' : `${selectedPages.length} Pages`} (${direction === 'clockwise' ? '↻' : '↺'} ${rotationAngle}°)`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
