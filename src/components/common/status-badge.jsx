import styles from './status-badge.module.css';

/**
 * @param {Object} props
 * @param {'available' | 'in-development' | 'unavailable'} props.status
 */
export function StatusBadge({ status }) {
  // Rule 1: A tool that is implemented and verified functional must not display a status badge.
  if (status === 'available') {
    return null;
  }

  const labels = {
    'in-development': 'Under development',
    unavailable: 'Under development',
  };

  const currentLabel = labels[status] || 'Under development';
  const statusClass = styles[status] || styles['in-development'];

  return (
    <span className={`${styles.badge} ${statusClass}`}>
      <span className={styles.dot} aria-hidden="true" />
      {currentLabel}
    </span>
  );
}
