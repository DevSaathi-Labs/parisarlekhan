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
 * keeping product logo, metadata, concise description, and bottom-aligned primary action.
 */
export function ProductCard({ product }) {
  const isLive = product.status === 'live' || product.status === 'available';
  const destinationUrl = isLive ? (product.websiteUrl || product.url || null) : null;
  const hasDestination = Boolean(destinationUrl);
  const externalLink = isExternalHttpUrl(destinationUrl);

  const statusText =
    product.statusLabel || (isLive ? 'LIVE' : 'IN DEVELOPMENT');
  const descriptionText = product.shortDescription || product.description || '';
  const ctaText = product.buttonLabel || product.ctaLabel || `Explore ${product.name}`;
  const logoSrc = product.logo || '/logo.png';

  return (
    <Card
      className={styles.cardRoot}
      data-product-id={product.id}
      data-product-status={product.status}
    >
      <CardBody className={styles.cardBody}>
        <div className={styles.cardTopRow}>
          <div className={styles.logoBox}>
            <picture>
              <source type="image/webp" srcSet={logoSrc.replace(/\.png$/i, '.webp')} />
              <img
                src={logoSrc}
                alt={`${product.name} logo`}
                width={28}
                height={28}
                decoding="async"
                className={styles.logoImg}
              />
            </picture>
          </div>

          <div className={styles.titleMetaRow}>
            <span className={styles.productNumber}>{product.number}</span>
            <span
              className={`${styles.statusPill} ${
                isLive ? styles.statusPillLive : styles.statusPillDev
              }`}
            >
              <span
                className={`${styles.statusDot} ${
                  isLive ? styles.statusDotLive : styles.statusDotDev
                }`}
                aria-hidden="true"
              />
              <span>{statusText}</span>
            </span>
          </div>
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
