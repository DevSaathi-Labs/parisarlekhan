import { Button } from '@/components/common/button.jsx';
import { formatBytes } from '@/components/common/file-dropzone.jsx';
import { triggerBlobDownload } from '@/utils/download-helper.js';
import styles from './result-panel.module.css';

/**
 * @param {Object} props
 * @param {Blob} props.blob - Generated output Blob.
 * @param {string} props.filename - Suggested output filename.
 * @param {number} [props.pageCount] - Output page count.
 * @param {() => void} props.onReset - Reset to start a new operation.
 */
export function ResultPanel({ blob, filename, pageCount, onReset }) {
  const handleDownload = () => {
    triggerBlobDownload(blob, filename);
  };

  return (
    <div className={styles.container} role="region" aria-label="Operation Result">
      <div className={styles.successBadge}>
        <span className={styles.checkIcon}>✓</span>
        <span>Operation Complete</span>
      </div>

      <h3 className={styles.title}>
        {filename?.toLowerCase().endsWith('.pdf') ? 'PDF created' : 'File created'}
      </h3>
      <p className={styles.description}>
        The output was generated entirely inside your browser. Click below to save it to your device.
      </p>

      <div className={styles.metaBox}>
        <div className={styles.metaRow}>
          <span className={styles.metaLabel}>Output File:</span>
          <span className={styles.metaValue}>{filename}</span>
        </div>
        <div className={styles.metaRow}>
          <span className={styles.metaLabel}>File Size:</span>
          <span className={styles.metaValue}>{formatBytes(blob.size)}</span>
        </div>
        {typeof pageCount === 'number' && (
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>Page Count:</span>
            <span className={styles.metaValue}>{pageCount}</span>
          </div>
        )}
      </div>

      <div className={styles.actions}>
        <Button variant="primary" size="lg" onClick={handleDownload}>
          {filename?.toLowerCase().endsWith('.pdf') ? 'Download PDF' : 'Download File'}
        </Button>
        <Button variant="outline" size="lg" onClick={onReset}>
          Process Another Document
        </Button>
      </div>
    </div>
  );
}
