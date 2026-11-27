'use client';

import { useState, useEffect } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import { Button } from '@/components/common/button.jsx';
import styles from './smart-assignment-preview.module.css';

/**
 * Step 6: Final PDF Preview and Download Component.
 *
 * Provides safe in-browser PDF preview without auto-downloading.
 * Revokes temporary Object URLs on unmount to prevent memory bloat.
 */
export function SmartAssignmentPreview({
  pdfBlob,
  filename,
  metrics,
  onNavigateToStep,
}) {
  const [objectUrl, setObjectUrl] = useState(null);
  const [hasDownloaded, setHasDownloaded] = useState(false);

  useEffect(() => {
    if (!pdfBlob) return;

    const url = URL.createObjectURL(pdfBlob);
    setObjectUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [pdfBlob]);

  const handleDownload = () => {
    if (!pdfBlob || !objectUrl) return;

    try {
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename || 'ParisarLekhan_Assignment.pdf';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setHasDownloaded(true);
    } catch {
      // Direct download fallback
      window.open(objectUrl, '_blank');
      setHasDownloaded(true);
    }
  };

  if (!pdfBlob) {
    return (
      <div className={styles.emptyState}>
        <p style={{ color: '#94a3b8' }}>
          No compiled document available. Please complete Steps 1 through 5 to inspect your submission.
        </p>
        {onNavigateToStep && (
          <Button variant="secondary" size="sm" onClick={() => onNavigateToStep(2)}>
            Return to Add Files
          </Button>
        )}
      </div>
    );
  }

  const sizeMB = metrics?.sizeMB || Math.round((pdfBlob.size / (1024 * 1024)) * 100) / 100;
  const pageCount = metrics?.pageCount || 1;

  return (
    <div className={styles.previewWrapper}>
      {/* Header bar with file details and download button */}
      <div className={styles.previewHeader}>
        <div className={styles.previewMetaGroup}>
          <span className={styles.previewFilename}>{filename || 'ParisarLekhan_Assignment.pdf'}</span>
          <span className={styles.previewStats}>
            {pageCount} {pageCount === 1 ? 'page' : 'pages'} &bull; {sizeMB} MB &bull; Ready for portal upload
          </span>
        </div>

        <div className={styles.downloadActions}>
          <Button variant="primary" size="md" onClick={handleDownload}>
            <Icon name="check" size={16} />
            <span>Download Submission PDF</span>
          </Button>
        </div>
      </div>

      {hasDownloaded && (
        <div className={styles.downloadSuccessBanner} role="status">
          <Icon name="check" size={16} />
          <span>
            Download triggered! Check your browser&apos;s download folder for <strong>{filename}</strong>.
          </span>
        </div>
      )}

      {/* In-Browser PDF Interactive Viewer Embed */}
      {objectUrl && (
        <div className={styles.pdfViewerFrame}>
          <iframe
            src={`${objectUrl}#toolbar=1&navpanes=0`}
            title="Compiled Assignment PDF Preview"
            className={styles.pdfEmbed}
          />
        </div>
      )}

      {/* Safety and Client-Side Verification Guarantee */}
      <div className={styles.safetyAuditBox}>
        <strong>Zero Server Processing Guarantee:</strong>
        <p style={{ margin: '0.35rem 0 0 0' }}>
          This PDF was compiled entirely inside your browser memory using WebAssembly and HTML5 Canvas.
          Neither your document pages, student details, nor output PDF were uploaded to any external server.
          The file is cleared from memory as soon as you close or refresh this tab.
        </p>
      </div>
    </div>
  );
}
