import { Icon } from '@/components/common/icon.jsx';
import styles from './status-alert.module.css';

/**
 * Accessible status alert for operation error, warning, and info states.
 * Uses role="alert" and aria-live="polite" to guarantee screen reader announcements.
 *
 * @param {Object} props
 * @param {'error' | 'warning' | 'info'} [props.type='error']
 * @param {string} props.message
 * @param {() => void} [props.onDismiss]
 */
export function StatusAlert({ type = 'error', message, onDismiss }) {
  if (!message) return null;

  return (
    <div
      className={`${styles.alert} ${styles[type]}`}
      role="alert"
      aria-live={type === 'error' ? 'assertive' : 'polite'}
    >
      <div className={styles.iconWrap}>
        <Icon name="alert-circle" size={18} />
      </div>
      <p className={styles.message}>{message}</p>
      {onDismiss && (
        <button
          type="button"
          className={styles.dismissBtn}
          onClick={onDismiss}
          aria-label="Dismiss alert"
        >
          ✕
        </button>
      )}
    </div>
  );
}
