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
export function StatusAlert({
  type = 'error',
  title,
  message,
  action,
  onDismiss,
  toolName,
  errorId,
  reportHref: customReportHref,
}) {
  if (!message) return null;

  const showReport = type === 'error' && customReportHref !== null;
  const resolvedReportHref = showReport
    ? customReportHref ||
      `/feedback?tool=${encodeURIComponent(toolName || 'ParisarLekhan')}${errorId ? `&errorId=${encodeURIComponent(errorId)}` : ''}`
    : null;

  return (
    <div
      className={`${styles.alert} ${styles[type]}`}
      role="alert"
      aria-live={type === 'error' ? 'assertive' : 'polite'}
    >
      <div className={styles.iconWrap}>
        <Icon name="alert-circle" size={18} />
      </div>
      <div className={styles.message}>
        {title && <p style={{ fontWeight: 600, marginBottom: '0.2rem' }}>{title}</p>}
        <p>{message}</p>
        {showReport && resolvedReportHref && (
          <p style={{ marginTop: '0.25rem', fontSize: '0.8125rem' }}>
            {errorId && (
              <span style={{ marginRight: '0.5rem' }}>
                Error ID: <code>{errorId}</code>
              </span>
            )}
            <a href={resolvedReportHref} style={{ fontWeight: 600, textDecoration: 'underline' }}>
              Report Issue
            </a>
          </p>
        )}
        {action && <div style={{ marginTop: '0.5rem' }}>{action}</div>}
      </div>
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
