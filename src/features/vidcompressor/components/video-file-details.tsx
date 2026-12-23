'use client';

import type { VideoMetadata } from '@/features/vidcompressor/services/video-inspector';
import { formatBytes, formatDuration } from '@/features/vidcompressor/utils/format';
import styles from './vidcompressor.module.css';

interface VideoFileDetailsProps {
  metadata: VideoMetadata;
}

export function VideoFileDetails({ metadata }: VideoFileDetailsProps) {
  return (
    <section className={styles.softSurface} aria-label="Video file details">
      <h2 className={styles.sectionTitle}>Detected video details</h2>
      <dl className={styles.metaGrid}>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>File size</dt>
          <dd className={styles.metaValue}>{formatBytes(metadata.sizeBytes)}</dd>
        </div>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>Duration</dt>
          <dd className={styles.metaValue}>{formatDuration(metadata.durationSeconds)}</dd>
        </div>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>Dimensions</dt>
          <dd className={styles.metaValue}>
            {metadata.width} × {metadata.height}
          </dd>
        </div>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>Container</dt>
          <dd className={styles.metaValue}>{metadata.containerFormat.toUpperCase()}</dd>
        </div>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>Video codec</dt>
          <dd className={styles.metaValue}>
            {metadata.videoCodec.toUpperCase()}
            {metadata.frameRate !== 'unknown' ? ` · ${metadata.frameRate} fps` : ''}
          </dd>
        </div>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>Audio</dt>
          <dd className={styles.metaValue}>
            {metadata.hasAudio ? metadata.audioCodec.toUpperCase() : 'No audio track'}
          </dd>
        </div>
      </dl>
    </section>
  );
}
