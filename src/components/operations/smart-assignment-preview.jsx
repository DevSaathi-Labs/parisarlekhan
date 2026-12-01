'use client';

import { useState, useEffect } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import { Button } from '@/components/common/button.jsx';
import { CHECK_STATUS } from '@/operations/smart-assignment-health.js';
import styles from './smart-assignment-preview.module.css';

/**
 * Triggers a browser file download for a validated non-empty PDF blob.
 * Exported cleanly for unit testing failure/recovery handling.
 */
export function triggerPdfDownload({
  pdfBlob,
  objectUrl,
  filename,
  doc = typeof document !== 'undefined' ? document : null,
}) {
  if (!doc || !pdfBlob || !pdfBlob.size || pdfBlob.size <= 0 || !objectUrl) {
    throw new Error('The generated PDF is empty or unavailable.');
  }

  const safeName = filename || 'ParisarLekhan_Assignment.pdf';
  const link = doc.createElement('a');
  link.href = objectUrl;
  link.download = safeName;
  link.rel = 'noopener noreferrer';
  doc.body.appendChild(link);
  try {
    link.click();
  } finally {
    if (link.parentNode) {
      link.parentNode.removeChild(link);
    }
  }
  return true;
}

/**
 * Step 6: Review & Download Component.
 * Displays real metrics, selected page size, any Step 5 warnings, interactive preview,
 * primary "Download PDF" action, secondary "Return to editing" button, and download error recovery.
 */
export function SmartAssignmentPreview({
  pdfBlob,
  filename,
  metrics,
  selectedPageSize = 'A4',
  warnings = [],
  onNavigateToStep,
}) {
  const [objectUrl, setObjectUrl] = useState(null);
  const [hasDownloaded, setHasDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  useEffect(() => {
    setHasDownloaded(false);
    setDownloadError('');
    if (!pdfBlob || !pdfBlob.size) {
      setObjectUrl(null);
      return;
    }

    const url = URL.createObjectURL(pdfBlob);
    setObjectUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [pdfBlob]);

  const handleDownload = () => {
    setDownloadError('');
    try {
      triggerPdfDownload({ pdfBlob, objectUrl, filename });
      setHasDownloaded(true);
    } catch {
      setHasDownloaded(false);
      setDownloadError(
        'Automatic download could not start in this browser. Try opening the PDF in a new tab or tap Download PDF again.',
      );
    }
  };

  const handleOpenNewTab = () => {
    if (!objectUrl) return;
    setDownloadError('');
    const popup = window.open(objectUrl, '_blank', 'noopener,noreferrer');
    if (!popup) {
      setDownloadError('Pop-ups appear blocked in your browser. Please allow pop-ups or tap Download PDF.');
    }
  };

  if (!pdfBlob || !pdfBlob.size) {
    return (
      <div className={styles.emptyState} role="alert">
        <p className={styles.emptyText}>
          No ready PDF was found. Your original files are untouched &mdash; return to an earlier step to prepare your PDF.
        </p>
        {onNavigateToStep && (
          <Button type="button" variant="outline" size="md" onClick={() => onNavigateToStep(3)}>
            Return to editing
          </Button>
        )}
      </div>
    );
  }

  const sizeMB = metrics?.sizeMB ?? Math.round((pdfBlob.size / (1024 * 1024)) * 100) / 100;
  const pageCount = metrics?.pageCount || 1;
  const activeWarnings = (warnings || []).filter(
    (w) => w.status === CHECK_STATUS.WARNING || w.status === CHECK_STATUS.FAILED,
  );

  return (
    <div className={styles.previewWrapper}>
      {/* Summary Header & Actions */}
      <div className={styles.previewHeader}>
        <div className={styles.previewMetaGroup}>
          <span className={styles.previewFilename}>{filename || 'ParisarLekhan_Assignment.pdf'}</span>
          <div className={styles.statsRow}>
            <span className={styles.statChip}>
              {pageCount} {pageCount === 1 ? 'page' : 'pages'}
            </span>
            <span className={styles.statChip}>{sizeMB} MB</span>
            <span className={styles.statChip}>Page size: {selectedPageSize}</span>
          </div>
        </div>

        <div className={styles.downloadActions}>
          {onNavigateToStep && (
            <Button type="button" variant="outline" size="md" onClick={() => onNavigateToStep(3)}>
              Return to editing
            </Button>
          )}
          <Button type="button" variant="primary" size="md" onClick={handleDownload}>
            <span>Download PDF</span>
            <Icon name="arrow-right" size={16} aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Warnings Summary from Step 5 */}
      {activeWarnings.length > 0 && (
        <div className={styles.warningsBox} role="status">
          <div className={styles.warningsHeader}>
            <Icon name="alert-circle" size={16} aria-hidden="true" />
            <strong>Notes from document checks ({activeWarnings.length})</strong>
          </div>
          <ul className={styles.warningsList}>
            {activeWarnings.map((w) => (
              <li key={w.id}>
                <strong>{w.name}:</strong> {w.measured}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Download Error Recovery Banner */}
      {downloadError && (
        <div className={styles.errorBanner} role="alert">
          <Icon name="alert-circle" size={18} aria-hidden="true" />
          <div className={styles.errorContent}>
            <strong>Download failed</strong>
            <p>{downloadError}</p>
            <div className={styles.recoveryActions}>
              <Button type="button" variant="outline" size="sm" onClick={handleDownload}>
                Try download again
              </Button>
              {objectUrl && (
                <Button type="button" variant="outline" size="sm" onClick={handleOpenNewTab}>
                  Open PDF in new tab
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Honest Download Triggered Notice */}
      {hasDownloaded && !downloadError && (
        <div className={styles.downloadSuccessBanner} role="status">
          <Icon name="check" size={16} aria-hidden="true" />
          <span>
            Download started for <strong>{filename}</strong>. Check your browser downloads folder and open the file to verify.
          </span>
        </div>
      )}

      {/* In-Browser PDF Preview */}
      {objectUrl && (
        <div className={styles.viewerSection}>
          <div className={styles.pdfViewerFrame}>
            <iframe
              src={`${objectUrl}#toolbar=1&navpanes=0`}
              title="Compiled Assignment PDF Preview"
              className={styles.pdfEmbed}
            />
          </div>
          <div className={styles.viewerFallbackBar}>
            <span>Preview not visible on mobile?</span>
            <button type="button" className={styles.fallbackLinkBtn} onClick={handleOpenNewTab}>
              Open PDF in a new tab
            </button>
          </div>
        </div>
      )}

      {/* Privacy & Source Safety Note */}
      <div className={styles.safetyAuditBox}>
        <strong>Local processing:</strong> Your PDF was built entirely in browser memory. None of your files were uploaded,
        and your original files on disk remain unchanged.
      </div>
    </div>
  );
}
