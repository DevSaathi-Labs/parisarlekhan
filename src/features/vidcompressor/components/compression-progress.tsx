'use client';

import type { JobStatus } from '@/features/vidcompressor/model/worker-protocol';
import { formatDuration } from '@/features/vidcompressor/utils/format';
import styles from './vidcompressor.module.css';

interface CompressionProgressProps {
  status: JobStatus;
  progress: number;
  processedDuration: number | null;
  totalDurationSeconds: number | null;
  onCancel: () => void;
}

const STAGE_LABELS: Partial<Record<JobStatus, string>> = {
  inspecting: 'Inspecting video metadata...',
  preparing: 'Preparing encoder and checking tracks...',
  compressing: 'Compressing video locally...',
  finalizing: 'Finalizing output file...',
};

export function CompressionProgress({
  status,
  progress,
  processedDuration,
  totalDurationSeconds,
  onCancel,
}: CompressionProgressProps) {
  const isBusy =
    status === 'inspecting' ||
    status === 'preparing' ||
    status === 'compressing' ||
    status === 'finalizing';

  if (!isBusy) return null;

  const clampedProgress = Math.max(0, Math.min(100, Math.round(progress)));
  const label = STAGE_LABELS[status] || 'Processing...';

  return (
    <section className={styles.surface} aria-label="Compression progress" aria-live="polite">
      <div className={styles.progressHeader}>
        <span className={styles.progressStatus}>{label}</span>
        <span className={styles.progressPercent}>{clampedProgress}%</span>
      </div>
      <div
        className={styles.progressTrack}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clampedProgress}
      >
        <div className={styles.progressFill} style={{ width: `${clampedProgress}%` }} />
      </div>
      <div className={styles.actionsRow} style={{ marginTop: '0.875rem', justifyContent: 'space-between' }}>
        <span className={styles.audioNote}>
          {processedDuration !== null && totalDurationSeconds
            ? `Processed ${formatDuration(processedDuration)} of ${formatDuration(totalDurationSeconds)}`
            : 'Processing in a dedicated background worker'}
        </span>
        {status !== 'inspecting' ? (
          <button type="button" className={styles.secondaryButton} onClick={onCancel}>
            Cancel compression
          </button>
        ) : null}
      </div>
    </section>
  );
}
