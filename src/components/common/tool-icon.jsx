import { Icon } from './icon.jsx';
import styles from './tool-icon.module.css';

/**
 * Shared category-tinted icon container for tools across cards and headers.
 * Reads all colours and icon names strictly from the central registry entry.
 *
 * @param {Object} props
 * @param {import('@/config/tools.js').ToolDefinition} props.tool
 * @param {'card' | 'header'} [props.variant='card']
 */
export function ToolIcon({ tool, variant = 'card' }) {
  const isHeader = variant === 'header';
  const size = isHeader ? 24 : 22;

  return (
    <div
      className={`${styles.container} ${isHeader ? styles.variantHeader : styles.variantCard}`}
      style={{
        color: tool.iconFg || '#0042FF',
        backgroundColor: tool.iconBg || '#EEF3FF',
      }}
      data-icon-category={tool.iconCategory || 'file-operations'}
      aria-hidden="true"
    >
      <Icon name={tool.icon} size={size} className={styles.glyph} />
    </div>
  );
}
