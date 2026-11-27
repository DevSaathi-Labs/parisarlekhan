'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { mergePdfDocuments } from '@/operations/merge.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './merge-workspace.module.css';

export function MergeWorkspace() {
  const [files, setFiles] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const moveFile = (index, direction) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= files.length) return;
    const reordered = [...files];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(newIndex, 0, moved);
    setFiles(reordered);
  };

  const handleMerge = async () => {
    if (files.length < 2 || isProcessing) return;
    setError(null);

    try {
      concurrencyGuard.acquire('merge-pdf');
    } catch (guardErr) {
      setError(guardErr.userMessage);
      return;
    }

    setIsProcessing(true);

    try {
      const output = await mergePdfDocuments(files);
      setResult(output);
    } catch (err) {
      setError(err.userMessage || 'An unexpected error occurred while merging your files.');
    } finally {
      concurrencyGuard.release('merge-pdf');
      setIsProcessing(false);
    }
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename="parisarlekhan_merged.pdf"
        pageCount={result.pageCount}
        onReset={() => {
          setResult(null);
          setFiles([]);
        }}
      />
    );
  }

  return (
    <div className={styles.container}>
      <FileDropzone
        files={files}
        onFilesChange={setFiles}
        allowMultiple={true}
        description="Select 2 or more PDF files to combine. Drag or use arrow buttons to reorder."
      />

      {files.length > 1 && (
        <div className={styles.orderSection}>
          <h4 className={styles.orderHeading}>Merge Sequence Order:</h4>
          <ol className={styles.orderList}>
            {files.map((file, idx) => (
              <li key={`${file.name}-${idx}`} className={styles.orderItem}>
                <span className={styles.orderNumber}>{idx + 1}.</span>
                <span className={styles.orderName}>{file.name}</span>
                <div className={styles.orderButtons}>
                  <button
                    type="button"
                    className={styles.moveBtn}
                    onClick={() => moveFile(idx, -1)}
                    disabled={idx === 0}
                    aria-label={`Move ${file.name} up`}
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    className={styles.moveBtn}
                    onClick={() => moveFile(idx, 1)}
                    disabled={idx === files.length - 1}
                    aria-label={`Move ${file.name} down`}
                  >
                    ▼
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

      <div className={styles.actionRow}>
        <Button
          variant="primary"
          size="lg"
          onClick={handleMerge}
          disabled={files.length < 2 || isProcessing}
        >
          {isProcessing ? 'Merging PDFs...' : `Merge ${files.length} Files`}
        </Button>
      </div>
    </div>
  );
}
