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
 * Keeps only product name, concise plain-language description, and bottom-aligned pill CTA.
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
        <CardTitle className={styles.productName}>{product.name}</CardTitle>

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
            {ctaText}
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
