'use client';

import { useState } from 'react';
import { FileDropzone, formatBytes } from '@/components/common/file-dropzone.jsx';
import { PdfPreview } from '@/components/common/pdf-preview.jsx';
import { Button } from '@/components/common/button.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { pdfToImages } from '@/operations/pdf-to-images.js';
import { triggerBlobDownload } from '@/utils/download-helper.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './pdf-to-images-workspace.module.css';

export function PdfToImagesWorkspace() {
  const [files, setFiles] = useState([]);
  const [format, setFormat] = useState('png'); // 'png' | 'jpeg'
  const [quality, setQuality] = useState(0.85);
  const [scale, setScale] = useState(1.5); // 1.0 (standard), 1.5 (high), 2.0 (ultra)
  const [selectedPages, setSelectedPages] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(null); // { current, total, percent }
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null); // { images, zipBlob }

  const activeFile = files[0] || null;

  const handlePageSelect = (pageNum) => {
    setSelectedPages((prev) => {
      if (prev.includes(pageNum)) {
        return prev.filter((p) => p !== pageNum);
      }
      return [...prev, pageNum].sort((a, b) => a - b);
    });
  };

  const handleConvert = async () => {
    if (!activeFile || isProcessing) return;
    setError(null);

    try {
      concurrencyGuard.acquire('pdf-to-images');
    } catch (guardErr) {
      setError(guardErr.userMessage);
      return;
    }

    setIsProcessing(true);
    setProgress({ current: 0, total: 0, percent: 0 });

    try {
      const output = await pdfToImages(activeFile, {
        format,
        quality: Number(quality),
        scale: Number(scale),
        pageNumbers: selectedPages.length > 0 ? selectedPages : undefined,
        onProgress: (p) => setProgress(p),
      });
      setResult(output);
    } catch (err) {
      setError(err.userMessage || err.message || 'Failed to extract images from PDF.');
    } finally {
      concurrencyGuard.release('pdf-to-images');
      setIsProcessing(false);
    }
  };

  if (result) {
    return (
      <div className={styles.resultContainer} role="region" aria-label="Extracted Images">
        <div className={styles.resultHeader}>
          <div className={styles.successBadge}>
            <span className={styles.checkIcon}>✓</span>
            <span>{result.images.length} Image(s) Generated</span>
          </div>
          <h3 className={styles.resultTitle}>Extraction Complete</h3>
          <p className={styles.resultSubtitle}>
            Download individual pages or download all extracted images in a single ZIP archive.
          </p>

          <div className={styles.zipActionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={() => triggerBlobDownload(result.zipBlob, `${activeFile?.name || 'document'}_images.zip`)}
            >
              Download All as ZIP ({formatBytes(result.zipBlob.size)})
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                setResult(null);
                setFiles([]);
                setSelectedPages([]);
                setProgress(null);
              }}
            >
              Convert Another Document
            </Button>
          </div>
        </div>

        <div className={styles.imagesGrid}>
          {result.images.map((img) => {
            const previewUrl = URL.createObjectURL(img.blob);
            return (
              <div key={img.pageNumber} className={styles.imageCard}>
                <div className={styles.imageWrapper}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt={img.name} className={styles.extractedImg} />
                </div>
                <div className={styles.imageMeta}>
                  <span className={styles.imageName}>{img.name}</span>
                  <span className={styles.imageSize}>{formatBytes(img.blob.size)}</span>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => triggerBlobDownload(img.blob, img.name)}
                >
                  Download Image
                </Button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {!activeFile ? (
        <FileDropzone
          files={files}
          onFilesChange={setFiles}
          allowMultiple={false}
          description="Select a PDF document to convert its pages into high-resolution PNG or JPG images."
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

          <div className={styles.configBox}>
            <div className={styles.configGrid}>
              <div className={styles.configItem}>
                <label htmlFor="p2i-format" className={styles.label}>
                  Image Format:
                </label>
                <select
                  id="p2i-format"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  className={styles.select}
                >
                  <option value="png">PNG (Lossless &amp; Crisp)</option>
                  <option value="jpeg">JPEG (Compressed &amp; Smaller)</option>
                </select>
              </div>

              {format === 'jpeg' && (
                <div className={styles.configItem}>
                  <label htmlFor="p2i-quality" className={styles.label}>
                    JPEG Quality: {Math.round(quality * 100)}%
                  </label>
                  <input
                    id="p2i-quality"
                    type="range"
                    min="0.5"
                    max="1.0"
                    step="0.05"
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className={styles.rangeSlider}
                  />
                </div>
              )}

              <div className={styles.configItem}>
                <label htmlFor="p2i-scale" className={styles.label}>
                  Resolution / Scale:
                </label>
                <select
                  id="p2i-scale"
                  value={scale}
                  onChange={(e) => setScale(Number(e.target.value))}
                  className={styles.select}
                >
                  <option value={1.0}>Standard (1x - 72 DPI)</option>
                  <option value={1.5}>Medium (1.5x - ~108 DPI)</option>
                  <option value={2.0}>High (2x - 144 DPI)</option>
                </select>
              </div>
            </div>

            <div className={styles.pageSelectionSummary}>
              <span className={styles.summaryText}>
                {selectedPages.length === 0
                  ? 'Converting: All Pages (click thumbnails above to convert specific pages only)'
                  : `Converting: ${selectedPages.length} Selected Page(s)`}
              </span>
            </div>
          </div>

          {isProcessing && progress && (
            <div className={styles.progressContainer}>
              <div className={styles.progressInfo}>
                <span>Rendering Page {progress.current} of {progress.total}...</span>
                <span>{progress.percent}%</span>
              </div>
              <div className={styles.progressBarBg}>
                <div className={styles.progressBarFill} style={{ width: `${progress.percent}%` }} />
              </div>
            </div>
          )}

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleConvert}
              disabled={isProcessing}
            >
              {isProcessing ? 'Converting Pages...' : 'Convert to Images'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
