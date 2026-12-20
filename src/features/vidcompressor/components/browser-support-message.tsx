'use client';

import type { BrowserCapabilities } from '@/shared/browser/capabilities';
import styles from './vidcompressor.module.css';

interface BrowserSupportMessageProps {
  capabilities: BrowserCapabilities | null;
  fallbackReason?: string | null;
}

export function BrowserSupportMessage({ capabilities, fallbackReason }: BrowserSupportMessageProps) {
  if (capabilities?.supported) return null;
  if (!capabilities && !fallbackReason) return null;

  return (
    <section className={styles.alertBox} role="alert" aria-live="polite">
      <h2 className={styles.alertTitle}>Video compression is not supported in this browser</h2>
      <p className={styles.alertBody}>
        {capabilities?.unsupportedReason ||
          fallbackReason ||
          'Your current browser does not expose the WebCodecs and Dedicated Worker APIs required for local video encoding.'}
      </p>
      <p className={styles.audioNote}>
        Please open VidCompressor in a recent desktop or Android Chromium-based browser (Chrome or Edge) or Safari 16.4+ over HTTPS.
      </p>
    </section>
  );
}
