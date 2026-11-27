'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { PdfPreview } from '@/components/common/pdf-preview.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { rotatePdfPages } from '@/operations/rotate.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './rotate-workspace.module.css';

export function RotateWorkspace() {
  const [files, setFiles] = useState([]);
  const [rotationAngle, setRotationAngle] = useState(90);
  const [targetScope, setTargetScope] = useState('all'); // 'all' | 'custom'
  const [selectedPages, setSelectedPages] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const activeFile = files[0] || null;

  const handlePageSelect = (pageNum) => {
    setSelectedPages((prev) => {
      if (prev.includes(pageNum)) {
        return prev.filter((p) => p !== pageNum);
      }
      return [...prev, pageNum].sort((a, b) => a - b);
    });
  };

  const handleRotate = async () => {
    if (!activeFile || isProcessing) return;
    setError(null);

    try {
      concurrencyGuard.acquire('rotate-pdf');
    } catch (guardErr) {
      setError(guardErr.userMessage);
      return;
    }

    setIsProcessing(true);

    try {
      const output = await rotatePdfPages(activeFile, {
        rotationAngle,
        target: targetScope,
        selectedPages,
      });
      setResult(output);
    } catch (err) {
      setError(err.userMessage || 'Failed to rotate PDF.');
    } finally {
      concurrencyGuard.release('rotate-pdf');
      setIsProcessing(false);
    }
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename={`rotated_${activeFile?.name || 'document.pdf'}`}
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
      {!activeFile ? (
        <FileDropzone
          files={files}
          onFilesChange={setFiles}
          allowMultiple={false}
          description="Select a PDF document to rotate all or specific pages clockwise."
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
              }}
            >
              Change Document
            </button>
          </div>

          <PdfPreview
            file={activeFile}
            selectedPage={selectedPages[0] || 1}
            onPageSelect={handlePageSelect}
          />

          <div className={styles.controlsGrid}>
            <div className={styles.controlGroup}>
              <span className={styles.groupLabel}>Rotation Angle (Clockwise):</span>
              <div className={styles.radioGroup}>
                {[90, 180, 270].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    className={`${styles.angleBtn} ${rotationAngle === deg ? styles.activeBtn : ''}`}
                    onClick={() => setRotationAngle(deg)}
                  >
                    +{deg}°
                  </button>
                ))}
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
                  <span>All Pages</span>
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

          {targetScope === 'custom' && selectedPages.length === 0 && (
            <div className={styles.infoBox}>
              Please click thumbnails in the preview above to select the specific pages you wish to rotate.
            </div>
          )}

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleRotate}
              disabled={isProcessing || (targetScope === 'custom' && selectedPages.length === 0)}
            >
              {isProcessing ? 'Rotating Document...' : `Rotate by +${rotationAngle}°`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
