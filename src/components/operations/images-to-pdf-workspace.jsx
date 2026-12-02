'use client';

import { useState, useEffect } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { imagesToPdf, processImageForPdf } from '@/operations/images-to-pdf.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './images-to-pdf-workspace.module.css';

export function ImagesToPdfWorkspace() {
  const [images, setImages] = useState([]);
  const [imageUrls, setImageUrls] = useState({});
  const [pageSize, setPageSize] = useState('A4');
  const [orientation, setOrientation] = useState('portrait');
  const [fitMode, setFitMode] = useState('contain'); // 'contain' | 'fill' | 'original'
  const [margin, setMargin] = useState(20);
  const [quality, setQuality] = useState(0.92);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  // Manage object URLs for thumbnails cleanly
  useEffect(() => {
    const urls = {};
    images.forEach((img, idx) => {
      urls[idx] = URL.createObjectURL(img);
    });
    setImageUrls(urls);

    return () => {
      Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
    };
  }, [images]);

  const moveImage = (index, direction) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= images.length) return;
    const reordered = [...images];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(newIndex, 0, moved);
    setImages(reordered);
  };

  const removeImage = (index) => {
    setImages((prev) => prev.filter((_, idx) => idx !== index));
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
        fitMode,
        imageProcessor: (f) => processImageForPdf(f, { quality: Number(quality) }),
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
        description="Select JPG, JPEG, PNG, or WebP images to convert into a single PDF."
      />

      {images.length > 0 && (
        <div className={styles.configArea}>
          {/* Thumbnails reordering list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-main)' }}>
              Images to Convert ({images.length})
            </span>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
                gap: '0.75rem',
                maxHeight: '260px',
                overflowY: 'auto',
                padding: '0.5rem',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md)',
                background: 'var(--color-bg-base)',
              }}
            >
              {images.map((img, idx) => (
                <div
                  key={`${img.name}-${idx}`}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    padding: '0.35rem',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--color-bg-surface)',
                    gap: '0.25rem',
                  }}
                >
                  <span style={{ fontSize: '0.6875rem', fontWeight: 600, color: 'var(--color-primary)' }}>
                    #{idx + 1}
                  </span>
                  {imageUrls[idx] ? (
                    <img
                      src={imageUrls[idx]}
                      alt={img.name}
                      style={{ width: '100%', height: '80px', objectFit: 'cover', borderRadius: '2px' }}
                    />
                  ) : (
                    <div style={{ width: '100%', height: '80px', background: '#e2e8f0' }} />
                  )}
                  <span
                    style={{
                      fontSize: '0.6875rem',
                      maxWidth: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    title={img.name}
                  >
                    {img.name}
                  </span>
                  <div style={{ display: 'flex', gap: '0.25rem', width: '100%', justifyContent: 'space-between' }}>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveImage(idx, -1)}
                      style={{ fontSize: '10px', padding: '1px 4px', cursor: 'pointer' }}
                      title="Move left"
                    >
                      ◀
                    </button>
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      style={{ fontSize: '10px', padding: '1px 4px', cursor: 'pointer', color: '#ef4444' }}
                      title="Remove"
                    >
                      ✕
                    </button>
                    <button
                      type="button"
                      disabled={idx === images.length - 1}
                      onClick={() => moveImage(idx, 1)}
                      style={{ fontSize: '10px', padding: '1px 4px', cursor: 'pointer' }}
                      title="Move right"
                    >
                      ▶
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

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

            <div className={styles.optionGroup}>
              <label htmlFor="img-orientation" className={styles.label}>
                Orientation:
              </label>
              <select
                id="img-orientation"
                value={orientation}
                onChange={(e) => setOrientation(e.target.value)}
                className={styles.select}
                disabled={pageSize === 'Fit'}
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>

            <div className={styles.optionGroup}>
              <label htmlFor="img-fit-mode" className={styles.label}>
                Image Scaling:
              </label>
              <select
                id="img-fit-mode"
                value={fitMode}
                onChange={(e) => setFitMode(e.target.value)}
                className={styles.select}
                disabled={pageSize === 'Fit'}
              >
                <option value="contain">Fit within Margins (Aspect Ratio)</option>
                <option value="fill">Fill Entire Area (Stretch/Crop)</option>
                <option value="original">Original Size</option>
              </select>
            </div>

            <div className={styles.optionGroup}>
              <label htmlFor="img-margins" className={styles.label}>
                Page Margin ({margin} pt):
              </label>
              <input
                id="img-margins"
                type="range"
                min="0"
                max="40"
                step="5"
                value={margin}
                onChange={(e) => setMargin(Number(e.target.value))}
                className={styles.slider}
                disabled={pageSize === 'Fit'}
              />
            </div>

            <div className={styles.optionGroup}>
              <label htmlFor="img-quality" className={styles.label}>
                Quality Preset:
              </label>
              <select
                id="img-quality"
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className={styles.select}
              >
                <option value={0.95}>High Quality (95%)</option>
                <option value={0.85}>Standard Balance (85%)</option>
                <option value={0.70}>Compact File Size (70%)</option>
              </select>
            </div>
          </div>

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleConvert}
              disabled={isProcessing || images.length === 0}
            >
              {isProcessing
                ? 'Converting to PDF...'
                : `Generate PDF (${images.length} ${images.length === 1 ? 'Page' : 'Pages'})`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
