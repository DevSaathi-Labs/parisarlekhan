import styles from './card.module.css';

function joinClassNames(...parts) {
  return parts.filter(Boolean).join(' ');
}

const CHAI_CARD_CLASSES =
  'card-chai group relative flex flex-col overflow-hidden text-card-foreground sm:opacity-90 sm:hover:opacity-100 sm:has-focus-visible:opacity-100';

/**
 * Restrained portfolio card container styled with `.card-chai`.
 */
export function Card({ as: Component = 'article', className = '', children, ...props }) {
  return (
    <Component className={joinClassNames(CHAI_CARD_CLASSES, className)} {...props}>
      {children}
    </Component>
  );
}

/**
 * Primary content body inside a `Card` that grows to keep footers aligned.
 */
export function CardBody({ as: Component = 'div', className = '', children, ...props }) {
  return (
    <Component className={joinClassNames(styles.cardBody, className)} {...props}>
      {children}
    </Component>
  );
}

/**
 * Prominent heading for a `Card`.
 */
export function CardTitle({ as: Component = 'h3', className = '', children, ...props }) {
  return (
    <Component className={joinClassNames(styles.cardTitle, className)} {...props}>
      {children}
    </Component>
  );
}

/**
 * Readable supporting copy inside a `Card`.
 */
export function CardText({ as: Component = 'p', className = '', children, ...props }) {
  return (
    <Component className={joinClassNames(styles.cardText, className)} {...props}>
      {children}
    </Component>
  );
}

/**
 * Bottom-aligned action bar inside a `Card`.
 */
export function CardFooter({ as: Component = 'div', className = '', children, ...props }) {
  return (
    <Component className={joinClassNames(styles.cardFooter, className)} {...props}>
      {children}
    </Component>
  );
}
