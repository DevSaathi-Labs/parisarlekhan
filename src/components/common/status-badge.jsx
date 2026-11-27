import styles from './status-badge.module.css';

/**
 * @param {Object} props
 * @param {'available' | 'in-development' | 'unavailable'} props.status
 */
export function StatusBadge({ status }) {
  const labels = {
    available: 'Ready',
    'in-development': 'In Development',
    unavailable: 'Unavailable',
  };

  const currentLabel = labels[status] || status;
  const statusClass = styles[status] || styles.unavailable;

  return (
    <span className={`${styles.badge} ${statusClass}`}>
      <span className={styles.dot} aria-hidden="true" />
      {currentLabel}
    </span>
  );
}
