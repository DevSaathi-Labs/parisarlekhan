'use client';

import { useEffect, useState } from 'react';
import styles from './vidcompressor.module.css';

interface VideoPreviewProps {
  source: File | Blob | null;
  title: string;
}

export function VideoPreview({ source, title }: VideoPreviewProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!source) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(source);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [source]);

  if (!objectUrl) return null;

  return (
    <section className={styles.surface} aria-label={title}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      <video className={styles.videoFrame} src={objectUrl} controls preload="metadata" />
    </section>
  );
}
