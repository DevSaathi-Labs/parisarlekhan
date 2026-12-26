'use client';

import {
  getErrorNextStep,
  type VidCompressorErrorCode,
} from '@/features/vidcompressor/model/errors';
import styles from './vidcompressor.module.css';

interface ErrorMessageProps {
  code?: VidCompressorErrorCode | null;
  message: string | null;
  onDismiss?: () => void;
}

export function ErrorMessage({ code, message, onDismiss }: ErrorMessageProps) {
  if (!message) return null;

  const nextStep = getErrorNextStep(code);

  return (
    <div className={styles.alertBox} role="alert" aria-live="assertive">
      <h2 className={styles.alertTitle}>
        {code ? `Unable to process video (${code})` : 'Unable to process video'}
      </h2>
      <p className={styles.alertBody}>{message}</p>
      <p className={styles.audioNote}>{nextStep}</p>
      {onDismiss ? (
        <div className={styles.actionsRow}>
          <button type="button" className={styles.secondaryButton} onClick={onDismiss}>
            Choose another video
          </button>
        </div>
      ) : null}
    </div>
  );
}
