import { Button } from '@/components/common/button.jsx';
import { Icon } from '@/components/common/icon.jsx';
import { formatBytes } from '@/components/common/file-dropzone.jsx';
import { triggerBlobDownload } from '@/utils/download-helper.js';
import styles from './result-panel.module.css';

/**
 * Shared completion screen rendered across ParisarLekhan PDF & conversion tools.
 *
 * @param {Object} props
 * @param {Blob} props.blob - Generated output Blob.
 * @param {string} props.filename - Suggested output filename.
 * @param {number} [props.pageCount] - Output page count.
 * @param {() => void} props.onReset - Reset to start a new operation.
 */
export function ResultPanel({ blob, filename, pageCount, onReset }) {
  const isPdf = Boolean(filename?.toLowerCase().endsWith('.pdf'));

  const handleDownload = () => {
    triggerBlobDownload(blob, filename);
  };

  return (
    <div className={styles.container} role="region" aria-label="Operation Result">
      <div className={styles.successBadge}>
        <Icon name="circle-check" size={16} />
        <span>Ready to download</span>
      </div>

      <h3 className={styles.title}>{isPdf ? 'Your PDF is ready' : 'Your file is ready'}</h3>
      <p className={styles.description}>
        Generated locally in your browser with zero uploads. Save it to your device below.
      </p>

      <div className={styles.metaBox}>
        <div className={styles.metaRow}>
          <span className={styles.metaLabel}>Output file</span>
          <span className={styles.metaValue} title={filename}>
            {filename}
          </span>
        </div>
        <div className={styles.metaRow}>
          <span className={styles.metaLabel}>File size</span>
          <span className={styles.metaValue}>{formatBytes(blob.size)}</span>
        </div>
        {typeof pageCount === 'number' && (
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>{pageCount === 1 ? 'Page' : 'Pages'}</span>
            <span className={styles.metaValue}>{pageCount}</span>
          </div>
        )}
      </div>

      <div className={styles.actions}>
        <Button variant="primary" size="lg" onClick={handleDownload}>
          <Icon name="file-output" size={16} />
          <span>{isPdf ? 'Download PDF' : 'Download File'}</span>
        </Button>
        <Button variant="outline" size="lg" onClick={onReset}>
          Process Another File
        </Button>
      </div>
    </div>
  );
}
