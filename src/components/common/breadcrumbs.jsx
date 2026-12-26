import { Icon } from '@/components/common/icon.jsx';
import styles from './breadcrumbs.module.css';

/**
 * Standard, accessible WAI-ARIA breadcrumb navigation shared across
 * ParisarLekhan tools, Smart Assignment, and Studo detail pages.
 *
 * @param {{ items: Array<{ label: string, href?: string }>, className?: string }} props
 */
export function Breadcrumbs({ items = [], className = '' }) {
  if (!Array.isArray(items) || items.length === 0) return null;

  return (
    <nav
      aria-label="Breadcrumb"
      className={className ? `${styles.nav} ${className}` : styles.nav}
    >
      <ol className={styles.list}>
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={`${item.label}-${idx}`} className={styles.item}>
              {!isLast && item.href ? (
                <a href={item.href} className={styles.link}>
                  {item.label}
                </a>
              ) : (
                <span
                  className={styles.current}
                  aria-current={isLast ? 'page' : undefined}
                >
                  {item.label}
                </span>
              )}
              {!isLast && (
                <Icon
                  name="chevron-right"
                  size={13}
                  className={styles.separator}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
