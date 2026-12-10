'use client';

import { useState, useRef } from 'react';
import { FileDropzone, formatBytes } from '@/components/common/file-dropzone.jsx';
import { Button } from '@/components/common/button.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { OperationProgress } from '@/components/common/operation-progress.jsx';
import { compressPdf } from '@/operations/compress.js';
import { triggerBlobDownload } from '@/utils/download-helper.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './compress-workspace.module.css';

export function CompressWorkspace() {
  const [files, setFiles] = useState([]);
  const [mode, setMode] = useState('recommended'); // 'low' | 'recommended' | 'extreme' | 'rasterize'
  const [stripMetadata, setStripMetadata] = useState(false);
  const [quality, setQuality] = useState(0.75);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const abortRef = useRef(null);

  const activePdf = files[0] || null;

  const handleCompress = async () => {
    if (!activePdf || isProcessing) return;
    setError(null);
    setProgress(null);

    try {
      concurrencyGuard.acquire('compress-pdf');
    } catch (guardErr) {
      setError(guardErr.userMessage);
      return;
    }

    setIsProcessing(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const output = await compressPdf(activePdf, {
        mode,
        preset: mode,
        stripMetadata,
        quality: Number(quality),
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });
      setResult(output);
    } catch (err) {
      setError(err.userMessage || err.message || 'Failed to compress document.');
    } finally {
      abortRef.current = null;
      concurrencyGuard.release('compress-pdf');
      setIsProcessing(false);
    }
  };

  if (result) {
    return (
      <div className={styles.resultContainer} role="region" aria-label="Compression Result">
        <div className={styles.resultHeader}>
          <div className={result.isSmaller ? styles.successBadge : styles.neutralBadge}>
            <span>{result.isSmaller ? `✓ Reduced by ${result.reductionPercent}%` : 'ℹ No Reduction Achieved'}</span>
          </div>
          <h3 className={styles.resultTitle}>
            {result.isSmaller ? 'Compression Successful' : 'Document Already Optimized'}
          </h3>
          <p className={styles.resultSubtitle}>
            {result.isSmaller
              ? 'Your document was safely compressed locally in your browser.'
              : 'The internal streams in this PDF are already compressed. Re-compressing did not reduce the file size.'}
          </p>

          <div className={styles.comparisonBox}>
            <div className={styles.comparisonRow}>
              <span className={styles.compLabel}>Original Size:</span>
              <span className={styles.compVal}>{formatBytes(result.originalSize)}</span>
            </div>
            <div className={styles.comparisonRow}>
              <span className={styles.compLabel}>Resulting Size:</span>
              <span className={styles.compVal}>{formatBytes(result.compressedSize)}</span>
            </div>
            <div className={styles.comparisonRow}>
              <span className={styles.compLabel}>Net Change:</span>
              <span className={`${styles.compVal} ${result.isSmaller ? styles.gain : styles.loss}`}>
                {result.isSmaller ? `-${result.reductionPercent}%` : '0% (Already optimal)'}
              </span>
            </div>
            {typeof result.durationMs === 'number' && (
              <div className={styles.comparisonRow}>
                <span className={styles.compLabel}>Time Taken:</span>
                <span className={styles.compVal}>{(result.durationMs / 1000).toFixed(2)}s</span>
              </div>
            )}
            {result.analysis && (
              <div className={styles.comparisonRow}>
                <span className={styles.compLabel}>Resources:</span>
                <span className={styles.compVal}>
                  {result.analysis.replacedCount}/{result.analysis.imageCount} images recompressed · {result.analysis.fontCount} fonts
                </span>
              </div>
            )}
          </div>

          {result.warnings.length > 0 && (
            <div className={styles.warningsList}>
              {result.warnings.map((w, idx) => (
                <div key={idx} className={styles.warningItem}>
                  {w}
                </div>
              ))}
            </div>
          )}

          <div className={styles.actionRow}>
            {result.isSmaller && (
              <Button
                variant="primary"
                size="lg"
                onClick={() => triggerBlobDownload(result.blob, `compressed_${activePdf?.name || 'document.pdf'}`)}
              >
                Download Compressed PDF
              </Button>
            )}
            <Button
              variant={result.isSmaller ? 'outline' : 'primary'}
              size="lg"
              onClick={() => {
                setResult(null);
                setFiles([]);
                setProgress(null);
              }}
            >
              Process Another Document
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {!activePdf ? (
        <FileDropzone
          files={files}
          onFilesChange={setFiles}
          allowMultiple={false}
          description="Select a PDF to measure and optimize file size."
        />
      ) : (
        <div className={styles.activeArea}>
          <div className={styles.topBar}>
            <div className={styles.docStats}>
              <span className={styles.docName}>{activePdf.name}</span>
              <span className={styles.docSize}>{formatBytes(activePdf.size)}</span>
            </div>
            <button
              type="button"
              className={styles.changeBtn}
              onClick={() => {
                setFiles([]);
                setProgress(null);
              }}
            >
              Change PDF
            </button>
          </div>

          {/* Technical Transparency Box */}
          <div className={styles.transparencyNotice}>
            <strong>Size verification:</strong> ParisarLekhan compares exact input and output bytes. If internal streams are already optimized and no size reduction occurs, we report that directly without degrading file quality.
          </div>

          <div className={styles.configBox}>
            <div className={styles.modeOption}>
              <label className={styles.radioLabel}>
                <input
                  type="radio"
                  name="compressMode"
                  value="low"
                  checked={mode === 'low'}
                  onChange={() => setMode('low')}
                />
                <div>
                  <span className={styles.optionTitle}>Low Compression (150 DPI · 80% JPEG)</span>
                  <p className={styles.optionDesc}>
                    Gentle image recompression preserving crisp photos and 100% of selectable text, links, and vectors.
                  </p>
                </div>
              </label>
            </div>

            <div className={styles.modeOption}>
              <label className={styles.radioLabel}>
                <input
                  type="radio"
                  name="compressMode"
                  value="recommended"
                  checked={mode === 'recommended'}
                  onChange={() => setMode('recommended')}
                />
                <div>
                  <span className={styles.optionTitle}>Recommended (110 DPI · 65% JPEG)</span>
                  <p className={styles.optionDesc}>
                    Best balance of size reduction and readability. Recompresses embedded images in-place while keeping selectable text intact.
                  </p>
                </div>
              </label>
            </div>

            <div className={styles.modeOption}>
              <label className={styles.radioLabel}>
                <input
                  type="radio"
                  name="compressMode"
                  value="extreme"
                  checked={mode === 'extreme'}
                  onChange={() => setMode('extreme')}
                />
                <div>
                  <span className={styles.optionTitle}>Extreme Compression (72 DPI · 50% JPEG)</span>
                  <p className={styles.optionDesc}>
                    Maximum image downscaling for smallest file size while still preserving selectable text and links.
                  </p>
                </div>
              </label>
            </div>

            <div className={styles.modeOption}>
              <label className={styles.radioLabel}>
                <input
                  type="radio"
                  name="compressMode"
                  value="rasterize"
                  checked={mode === 'rasterize'}
                  onChange={() => setMode('rasterize')}
                />
                <div>
                  <span className={styles.optionTitle}>Maximum Page Downsampling (Scanned Docs Only)</span>
                  <p className={styles.optionDesc}>
                    Converts pages to downsampled images. <strong>Warning:</strong> Destroys selectable text, links, and vector clarity. Use only for scanned documents.
                  </p>
                </div>
              </label>
            </div>

            {mode !== 'rasterize' && (
              <div className={styles.modeOption}>
                <label className={styles.radioLabel}>
                  <input
                    type="checkbox"
                    checked={stripMetadata}
                    onChange={(e) => setStripMetadata(e.target.checked)}
                  />
                  <div>
                    <span className={styles.optionTitle}>Strip metadata &amp; embedded page thumbnails</span>
                    <p className={styles.optionDesc}>
                      Removes Title, Author, Producer tags and preview thumbnails to save extra bytes.
                    </p>
                  </div>
                </label>
              </div>
            )}

            {mode === 'rasterize' && (
              <div className={styles.qualitySliderBox}>
                <label htmlFor="comp-quality" className={styles.label}>
                  Image Quality: {Math.round(quality * 100)}%
                </label>
                <input
                  id="comp-quality"
                  type="range"
                  min="0.4"
                  max="0.85"
                  step="0.05"
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className={styles.slider}
                />
              </div>
            )}
          </div>

          {isProcessing && (
            <OperationProgress
              percent={progress?.percent ?? 0}
              label={progress?.total > 1 ? `Optimizing Page ${progress.current} of ${progress.total}...` : 'Optimizing Document...'}
              onCancel={() => abortRef.current?.abort()}
            />
          )}

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleCompress}
              disabled={isProcessing}
            >
              {isProcessing ? 'Evaluating Compression...' : 'Compress PDF'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
