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
      <dl className={styles.metaGridCompact}>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>Size</dt>
          <dd className={styles.metaValue}>{formatBytes(metadata.sizeBytes)}</dd>
        </div>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>Duration</dt>
          <dd className={styles.metaValue}>{formatDuration(metadata.durationSeconds)}</dd>
        </div>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>Resolution</dt>
          <dd className={styles.metaValue}>
            {metadata.width} × {metadata.height}
          </dd>
        </div>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>Format</dt>
          <dd className={styles.metaValue}>{metadata.containerFormat.toUpperCase()}</dd>
        </div>
      </dl>
      <p className={styles.metaFootnote}>
        Video: {metadata.videoCodec.toUpperCase()}
        {metadata.frameRate !== 'unknown' ? ` · ${metadata.frameRate} fps` : ''}
        {' · '}
        Audio: {metadata.hasAudio ? metadata.audioCodec.toUpperCase() : 'None'}
      </p>
    </section>
  );
}
