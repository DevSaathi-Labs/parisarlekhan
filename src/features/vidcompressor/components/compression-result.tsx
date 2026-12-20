'use client';

import { useMemo } from 'react';
import type { CompressionOutputSummary } from '@/features/vidcompressor/model/worker-protocol';
import { formatBytes, formatDuration } from '@/features/vidcompressor/utils/format';
import { VideoPreview } from './video-preview';
import styles from './vidcompressor.module.css';

interface CompressionResultProps {
  output: CompressionOutputSummary;
  onReset: () => void;
}

export function CompressionResult({ output, onReset }: CompressionResultProps) {
  const outputBlob = useMemo(() => {
    if (output.savedFile) return output.savedFile;
    if (output.buffer) return new Blob([output.buffer], { type: output.mimeType });
    return null;
  }, [output.buffer, output.mimeType, output.savedFile]);

  const handleDownload = () => {
    if (!outputBlob) return;
    const url = URL.createObjectURL(outputBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = output.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const sizeDeltaText = output.isSmaller
    ? `Reduced by ${output.percentReduction}% (${formatBytes(output.differenceBytes)} saved)`
    : `Larger by ${formatBytes(Math.abs(output.differenceBytes))}`;

  return (
    <section className={styles.columnStack} aria-label="Compression result">
      <div className={styles.surface}>
        <h2 className={styles.sectionTitle}>Compression complete</h2>

        <div className={styles.resultStats}>
          <div className={styles.statBox}>
            <div className={styles.metaLabel}>Original size</div>
            <div className={styles.metaValue}>{formatBytes(output.originalSizeBytes)}</div>
          </div>
          <div className={styles.statBox}>
            <div className={styles.metaLabel}>Compressed size</div>
            <div className={styles.metaValue}>{formatBytes(output.outputSizeBytes)}</div>
          </div>
          <div className={styles.statBox}>
            <div className={styles.metaLabel}>Size change</div>
            <div className={`${styles.metaValue} ${output.isSmaller ? styles.deltaPositive : styles.deltaNeutral}`}>
              {sizeDeltaText}
            </div>
          </div>
        </div>

        <dl className={styles.metaGrid} style={{ marginTop: '1rem' }}>
          <div className={styles.metaItem}>
            <dt className={styles.metaLabel}>Output format</dt>
            <dd className={styles.metaValue}>
              {output.outputFormat.toUpperCase()} ({output.videoCodec.toUpperCase()}
              {output.audioCodec !== 'none' ? ` + ${output.audioCodec.toUpperCase()}` : ''})
            </dd>
          </div>
          <div className={styles.metaItem}>
            <dt className={styles.metaLabel}>Original dimensions</dt>
            <dd className={styles.metaValue}>
              {output.originalWidth} × {output.originalHeight}
            </dd>
          </div>
          <div className={styles.metaItem}>
            <dt className={styles.metaLabel}>Output dimensions</dt>
            <dd className={styles.metaValue}>
              {output.outputWidth} × {output.outputHeight} · {formatDuration(output.outputDurationSeconds)}
            </dd>
          </div>
        </dl>

        {output.warnings.length > 0 ? (
          <div className={styles.warningNote} style={{ marginTop: '1rem' }} role="note">
            {output.warnings.map((w, idx) => (
              <div key={idx}>{w}</div>
            ))}
          </div>
        ) : null}

        {output.outputMode === 'disk-stream' ? (
          <p className={styles.audioNote} style={{ marginTop: '0.85rem' }}>
            Saved directly to disk as <strong>{output.filename}</strong> without buffering the full output in RAM.
          </p>
        ) : null}

        <div className={styles.actionsRow} style={{ marginTop: '1.25rem' }}>
          <button type="button" className={styles.primaryButton} onClick={handleDownload}>
            {output.outputMode === 'disk-stream'
              ? `Save another copy (${output.outputFormat.toUpperCase()})`
              : `Download ${output.outputFormat.toUpperCase()}`}
          </button>
          <button type="button" className={styles.secondaryButton} onClick={onReset}>
            Compress another video
          </button>
        </div>
      </div>

      <VideoPreview source={outputBlob} title="Compressed output preview" />
    </section>
  );
}
