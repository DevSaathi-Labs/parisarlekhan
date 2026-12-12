import { getVerificationDisplay } from '@/lib/offers/formatters.js';
import styles from './offer-status-badge.module.css';

/**
 * Displays an offer's real verification state without showing pending or
 * expired offers as verified.
 *
 * @param {Object} props
 * @param {{ verification_status?: string, expires_at?: string | null }} props.offer
 */
export function OfferStatusBadge({ offer }) {
  const display = getVerificationDisplay(offer);
  const toneClass = styles[display.tone] || styles.neutral;

  return (
    <span className={`${styles.badge} ${toneClass}`}>
      <span className={styles.dot} aria-hidden="true" />
      <span>{display.label}</span>
    </span>
  );
}
