import { ToolIcon } from './tool-icon.jsx';
import { StatusBadge } from './status-badge.jsx';
import styles from './tool-card.module.css';

/**
 * @param {Object} props
 * @param {import('@/config/tools.js').ToolDefinition} props.tool
 */
export function ToolCard({ tool }) {
  const isDisabled = tool.status !== 'available';
  const ariaStatus = isDisabled ? ' (Under development)' : '';

  return (
    <a
      href={`/tools/${tool.slug}`}
      className={styles.card}
      style={{ '--tool-accent': tool.iconFg || '#1D4ED8' }}
      aria-label={`${tool.name}${ariaStatus} — ${tool.description}`}
    >
      <div className={styles.header}>
        <ToolIcon tool={tool} variant="card" />
        <StatusBadge status={tool.status} />
      </div>

      <div className={styles.content}>
        <h3 className={styles.title}>{tool.name}</h3>
        <p className={styles.description}>{tool.description}</p>
      </div>
    </a>
  );
}
