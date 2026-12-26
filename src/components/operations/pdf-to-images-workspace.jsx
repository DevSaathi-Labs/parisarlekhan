'use client';

import { useState, useEffect, useRef } from 'react';
import { FileDropzone, formatBytes } from '@/components/common/file-dropzone.jsx';
import { PdfPreview } from '@/components/common/pdf-preview.jsx';
import { Button } from '@/components/common/button.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { OperationProgress } from '@/components/common/operation-progress.jsx';
import { pdfToImages } from '@/operations/pdf-to-images.js';
import { triggerBlobDownload } from '@/utils/download-helper.js';
import { parsePageSelection, formatPageSelection } from '@/utils/page-selection.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './pdf-to-images-workspace.module.css';

export function PdfToImagesWorkspace({ defaultFormat = 'png' }) {
  const [files, setFiles] = useState([]);
  const [format, setFormat] = useState(defaultFormat); // 'png' | 'jpeg'
  const [quality, setQuality] = useState(0.85);
  const [scale, setScale] = useState(2.0); // 1.0 (72 DPI), 2.0 (150 DPI), 3.0 (220 DPI)
  const [selectedPages, setSelectedPages] = useState([]);
  const [rangeInput, setRangeInput] = useState('');
  const [docPageCount, setDocPageCount] = useState(0);

  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(null); // { current, total, percent }
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null); // { images, zipBlob }
  const [imageUrls, setImageUrls] = useState({});
  const abortRef = useRef(null);

  const activeFile = files[0] || null;

  // Track and cleanly revoke object URLs for result previews
  useEffect(() => {
    if (result && result.images) {
      const urls = {};
      result.images.forEach((img) => {
        urls[img.pageNumber] = URL.createObjectURL(img.blob);
      });
      setImageUrls(urls);

      return () => {
        Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
      };
    }
  }, [result]);

  const handlePageSelect = (pageNum) => {
    setSelectedPages((prev) => {
      const next = prev.includes(pageNum)
        ? prev.filter((p) => p !== pageNum)
        : [...prev, pageNum].sort((a, b) => a - b);
      setRangeInput(formatPageSelection(next));
      return next;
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
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let pages = selectedPages;
      if (rangeInput.trim() && docPageCount > 0) {
        pages = parsePageSelection(rangeInput, docPageCount);
      }

      const allPages = pages.length > 0 ? pages : undefined;

      const output = await pdfToImages(activeFile, {
        format,
        quality: Number(quality),
        scale: Number(scale),
        pageNumbers: allPages,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });
      setResult(output);

      // Start download immediately as soon as the last page finishes
      if (output.images.length === 1) {
        triggerBlobDownload(output.images[0].blob, output.images[0].name);
      } else if (output.zipBlob) {
        const ext = format === 'jpeg' ? 'jpg' : 'png';
        triggerBlobDownload(
          output.zipBlob,
          `${activeFile?.name?.replace(/\.pdf$/i, '') || 'document'}_${ext}_images.zip`
        );
      }
    } catch (err) {
      setError(err.userMessage || err.message || 'Failed to extract images from PDF.');
    } finally {
      abortRef.current = null;
      concurrencyGuard.release('pdf-to-images');
      setIsProcessing(false);
    }
  };

  if (result) {
    const ext = format === 'jpeg' ? 'jpg' : 'png';
    return (
      <div className={styles.resultContainer} role="region" aria-label="Extracted Images">
        <div className={styles.resultHeader}>
          <div className={styles.successBadge}>
            <span className={styles.checkIcon}>✓</span>
            <span>{result.images.length} {format.toUpperCase()} Image(s) Generated</span>
          </div>
          <h3 className={styles.resultTitle}>Extraction Complete</h3>
          <p className={styles.resultSubtitle}>
            Download individual pages or download all extracted images in a single ZIP archive.
          </p>

          <div className={styles.zipActionRow}>
            {result.zipBlob ? (
              <Button
                variant="primary"
                size="lg"
                onClick={() => triggerBlobDownload(result.zipBlob, `${activeFile?.name?.replace(/\.pdf$/i, '') || 'document'}_${ext}_images.zip`)}
              >
                Download All as ZIP ({formatBytes(result.zipBlob.size)})
              </Button>
            ) : (
              <Button
                variant="primary"
                size="lg"
                onClick={() => triggerBlobDownload(result.images[0].blob, result.images[0].name)}
              >
                Download {ext.toUpperCase()} ({formatBytes(result.images[0].blob.size)})
              </Button>
            )}
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                setResult(null);
                setFiles([]);
                setSelectedPages([]);
                setRangeInput('');
                setDocPageCount(0);
                setProgress(null);
              }}
            >
              Convert Another Document
            </Button>
          </div>
        </div>

        <div className={styles.imagesGrid}>
          {result.images.map((img) => (
            <div key={img.pageNumber} className={styles.imageCard}>
              <div className={styles.imageWrapper}>
                {imageUrls[img.pageNumber] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={imageUrls[img.pageNumber]} alt={img.name} loading="lazy" decoding="async" className={styles.extractedImg} />
                ) : (
                  <div style={{ height: '140px', background: 'var(--ds-border-subtle)' }} />
                )}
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
                Download Page {img.pageNumber} ({ext.toUpperCase()})
              </Button>
            </div>
          ))}
        </div>
      </div>
    );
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
            setDocPageCount(0);
          }}
          allowMultiple={false}
          description="Select a PDF document to convert its pages into high-resolution PNG or JPG images."
        />
      ) : (
        <div className={styles.activeArea}>
          <div className={styles.topBar}>
            <span className={styles.docName}>{activeFile.name} ({docPageCount || '...'} Pages)</span>
            <button
              type="button"
              className={styles.changeBtn}
              onClick={() => {
                setFiles([]);
                setSelectedPages([]);
                setRangeInput('');
                setDocPageCount(0);
              }}
            >
              Change Document
            </button>
          </div>

          <PdfPreview
            file={activeFile}
            selectedPages={selectedPages}
            onLoadSuccess={setDocPageCount}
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
                  <option value="png">PNG (Lossless, sharp text)</option>
                  <option value="jpeg">JPG (Compressed photos and pages)</option>
                </select>
              </div>

              {format === 'jpeg' && (
                <div className={styles.configItem}>
                  <label htmlFor="p2i-quality" className={styles.label}>
                    JPEG Compression Quality ({Math.round(quality * 100)}%):
                  </label>
                  <input
                    id="p2i-quality"
                    type="range"
                    min="0.5"
                    max="1.0"
                    step="0.05"
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className={styles.slider}
                  />
                </div>
              )}

              <div className={styles.configItem}>
                <label htmlFor="p2i-scale" className={styles.label}>
                  Resolution / DPI:
                </label>
                <select
                  id="p2i-scale"
                  value={scale}
                  onChange={(e) => setScale(Number(e.target.value))}
                  className={styles.select}
                >
                  <option value={1.0}>1x (72 DPI — Compact)</option>
                  <option value={2.0}>2x (150 DPI — Recommended)</option>
                  <option value={3.0}>3x (220 DPI — High Detail)</option>
                </select>
              </div>

              <div className={styles.configItem}>
                <label htmlFor="p2i-range" className={styles.label}>
                  Page Selection (e.g. 1-3, 5):
                </label>
                <input
                  id="p2i-range"
                  type="text"
                  placeholder="All pages (or click thumbnails above)"
                  value={rangeInput}
                  onChange={(e) => {
                    setRangeInput(e.target.value);
                    if (docPageCount) {
                      try {
                        setSelectedPages(parsePageSelection(e.target.value, docPageCount));
                      } catch {
                        // typing
                      }
                    }
                  }}
                  className={styles.select}
                />
              </div>
            </div>

            <span className={styles.pagesHint}>
              {selectedPages.length === 0
                ? `All ${docPageCount || ''} pages will be converted sequentially.`
                : `Selected ${selectedPages.length} specific page(s) for conversion.`}
            </span>
          </div>

          {progress && isProcessing && (
            <OperationProgress
              percent={progress.percent}
              label={progress.total > 0 ? `Rendering Page ${progress.current} of ${progress.total}...` : 'Converting Pages...'}
              onCancel={() => abortRef.current?.abort()}
            />
          )}

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleConvert}
              disabled={isProcessing}
            >
              {isProcessing
                ? 'Converting Pages...'
                : `Convert to ${format === 'jpeg' ? 'JPG' : 'PNG'} (${selectedPages.length || docPageCount || 'All'} Pages)`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
