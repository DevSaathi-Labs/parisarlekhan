import { Icon } from './icon.jsx';
import { StatusBadge } from './status-badge.jsx';
import styles from './tool-card.module.css';

/**
 * @param {Object} props
 * @param {import('@/config/tools.js').ToolDefinition} props.tool
 */
export function ToolCard({ tool }) {
  const isAvailable = tool.status === 'available';

  return (
    <a
      href={`/tools/${tool.slug}`}
      className={styles.card}
      aria-label={`${tool.name} — ${tool.description}`}
    >
      <div className={styles.header}>
        <div className={styles.iconWrapper}>
          <Icon name={tool.icon} size={22} className={styles.icon} />
        </div>
        <StatusBadge status={tool.status} />
      </div>

      <div className={styles.content}>
        <h3 className={styles.title}>{tool.name}</h3>
        <p className={styles.description}>{tool.description}</p>
      </div>

      <div className={styles.footer}>
        <span className={styles.meta}>
          {tool.acceptedTypes.join(', ')}
        </span>
        <span className={styles.action}>
          {isAvailable ? 'Open Tool' : 'View Details'}
          <Icon name="arrow-right" size={14} />
        </span>
      </div>
    </a>
  );
}
