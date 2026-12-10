'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { OperationProgress } from '@/components/common/operation-progress.jsx';
import { useOperationRunner } from '@/hooks/use-operation-runner.js';
import { mergePdfDocuments } from '@/operations/merge.js';
import styles from './merge-workspace.module.css';

export function MergeWorkspace() {
  const [files, setFiles] = useState([]);
  const runner = useOperationRunner('merge-pdf');
  const { isProcessing, progress, error, setError, result } = runner;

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
    await runner.run(({ signal, onProgress }) =>
      mergePdfDocuments(files, { signal, onProgress })
    );
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename="parisarlekhan_merged.pdf"
        pageCount={result.pageCount}
        onReset={() => {
          runner.reset();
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

      {isProcessing && (
        <OperationProgress percent={progress} label="Merging PDFs..." onCancel={runner.cancel} />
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
