'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { imagesToPdf } from '@/operations/images-to-pdf.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './images-to-pdf-workspace.module.css';

export function ImagesToPdfWorkspace() {
  const [images, setImages] = useState([]);
  const [pageSize, setPageSize] = useState('A4');
  const [orientation, setOrientation] = useState('portrait');
  const [margin, setMargin] = useState(20);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const moveImage = (index, direction) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= images.length) return;
    const reordered = [...images];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(newIndex, 0, moved);
    setImages(reordered);
  };

  const handleConvert = async () => {
    if (images.length === 0 || isProcessing) return;
    setError(null);

    try {
      concurrencyGuard.acquire('images-to-pdf');
    } catch (guardErr) {
      setError(guardErr.userMessage);
      return;
    }

    setIsProcessing(true);

    try {
      const output = await imagesToPdf(images, {
        pageSize,
        orientation,
        margin: Number(margin),
      });
      setResult(output);
    } catch (err) {
      setError(err.userMessage || err.message || 'Failed to convert images to PDF.');
    } finally {
      concurrencyGuard.release('images-to-pdf');
      setIsProcessing(false);
    }
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename="converted_images.pdf"
        pageCount={result.pageCount}
        onReset={() => {
          setResult(null);
          setImages([]);
        }}
      />
    );
  }

  return (
    <div className={styles.container}>
      <FileDropzone
        files={images}
        onFilesChange={setImages}
        allowMultiple={true}
        acceptedExtensions={['.jpg', '.jpeg', '.png', '.webp']}
        description="Select JPG, PNG, or WebP images to convert into a single PDF."
      />

      {images.length > 0 && (
        <div className={styles.configArea}>
          <div className={styles.optionsGrid}>
            <div className={styles.optionGroup}>
              <label htmlFor="img-page-size" className={styles.label}>
                Page Size:
              </label>
              <select
                id="img-page-size"
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value)}
                className={styles.select}
              >
                <option value="A4">A4 (Standard)</option>
                <option value="Letter">US Letter</option>
                <option value="Fit">Fit to Image Dimensions</option>
              </select>
            </div>

            {pageSize !== 'Fit' && (
              <div className={styles.optionGroup}>
                <label htmlFor="img-orientation" className={styles.label}>
                  Orientation:
                </label>
                <select
                  id="img-orientation"
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value)}
                  className={styles.select}
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </div>
            )}

            {pageSize !== 'Fit' && (
              <div className={styles.optionGroup}>
                <label htmlFor="img-margin" className={styles.label}>
                  Page Margin:
                </label>
                <select
                  id="img-margin"
                  value={margin}
                  onChange={(e) => setMargin(Number(e.target.value))}
                  className={styles.select}
                >
                  <option value={0}>No Margin (Edge-to-Edge)</option>
                  <option value={20}>Small (20 pt)</option>
                  <option value={40}>Medium (40 pt)</option>
                </select>
              </div>
            )}
          </div>

          <div className={styles.sequenceSection}>
            <h4 className={styles.sequenceHeading}>Image Page Sequence:</h4>
            <ul className={styles.sequenceList}>
              {images.map((img, idx) => (
                <li key={`${img.name}-${idx}`} className={styles.sequenceItem}>
                  <span className={styles.pageNum}>Page {idx + 1}</span>
                  <span className={styles.imgName}>{img.name}</span>
                  <div className={styles.sequenceBtns}>
                    <button
                      type="button"
                      className={styles.seqBtn}
                      onClick={() => moveImage(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move earlier"
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      className={styles.seqBtn}
                      onClick={() => moveImage(idx, 1)}
                      disabled={idx === images.length - 1}
                      aria-label="Move later"
                    >
                      ▼
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleConvert}
              disabled={isProcessing}
            >
              {isProcessing ? 'Generating PDF...' : `Generate PDF from ${images.length} Image(s)`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
