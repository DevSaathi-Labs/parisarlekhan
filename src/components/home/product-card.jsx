import {
  Card,
  CardBody,
  CardTitle,
  CardText,
  CardFooter,
} from '@/components/ui/card.jsx';
import styles from './product-card.module.css';

function isExternalHttpUrl(href) {
  return typeof href === 'string' && /^https?:\/\//i.test(href);
}

/**
 * Reusable parent-company portfolio card showcasing an independent DevSaathi Labs product.
 * Follows the restrained ChaiCode Card styling without interface screenshots,
 * product logo, or status badges — keeping only number, title, category, description,
 * and bottom-aligned primary action.
 */
export function ProductCard({ product }) {
  const isLive = product.status === 'live' || product.status === 'available';
  const destinationUrl = isLive ? (product.websiteUrl || product.url || null) : null;
  const hasDestination = Boolean(destinationUrl);
  const externalLink = isExternalHttpUrl(destinationUrl);

  const descriptionText = product.shortDescription || product.description || '';
  const ctaText = product.buttonLabel || product.ctaLabel || `Explore ${product.name}`;

  return (
    <Card
      className={styles.cardRoot}
      data-product-id={product.id}
      data-product-status={product.status}
    >
      <CardBody className={styles.cardBody}>
        <div className={styles.cardTopRow}>
          <span className={styles.productNumber}>{product.number}</span>
        </div>

        <div className={styles.titleBlock}>
          <CardTitle className={styles.productName}>{product.name}</CardTitle>
          {product.category && (
            <p className={styles.categoryLabel}>{product.category}</p>
          )}
        </div>

        <div className={styles.copyGroup}>
          <CardText className={styles.productDescription}>{descriptionText}</CardText>
          {product.providerNote && (
            <p className={styles.providerNote}>{product.providerNote}</p>
          )}
        </div>
      </CardBody>

      <CardFooter className={styles.cardFooter}>
        {hasDestination ? (
          <a
            href={destinationUrl}
            className={styles.ctaButton}
            aria-label={`${ctaText} — ${product.name}`}
            {...(externalLink
              ? { target: '_blank', rel: 'noopener noreferrer' }
              : {})}
          >
            <span>{ctaText}</span>
            <span aria-hidden="true">&rarr;</span>
          </a>
        ) : (
          <span className={styles.statusNotice} role="status">
            In Development — Coming soon
          </span>
        )}
      </CardFooter>
    </Card>
  );
}
