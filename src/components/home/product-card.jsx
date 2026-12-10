import { Icon } from '@/components/common/icon.jsx';
import styles from './product-card.module.css';

/**
 * Reusable DevSaathi Labs product discovery card.
 * Entire card acts as a single semantic keyboard-focusable link with no nested interactive anchors.
 *
 * @param {Object} props
 * @param {import('@/config/products.js').COMPANY_PRODUCTS[number]} props.product
 * @param {'featured' | 'grid'} [props.variant='featured']
 */
export function ProductCard({ product, variant = 'featured' }) {
  const isFeatured = variant === 'featured';
  const statusText = product.statusLabel || (product.status === 'live' ? 'LIVE' : 'AVAILABLE');
  const ctaText = product.ctaLabel || `Explore ${product.name}`;

  return (
    <article
      className={`${styles.cardShell} ${isFeatured ? styles.cardFeatured : styles.cardGrid}`}
      data-product-id={product.id}
    >
      <a
        href={product.url}
        className={styles.cardAnchor}
        aria-label={`${ctaText} — ${product.name}`}
      >
        <div className={styles.infoCol}>
          <div className={styles.cardHeaderRow}>
            <div className={styles.cardTopMeta}>
              <div className={styles.logoBox}>
                <picture>
                  <source type="image/webp" srcSet={product.logo.replace(/\.png$/i, '.webp')} />
                  <img
                    src={product.logo}
                    alt={`${product.name} logo`}
                    width={32}
                    height={32}
                    decoding="async"
                    className={styles.logoImg}
                  />
                </picture>
              </div>
              <div className={styles.titleBlock}>
                <div className={styles.titleMetaRow}>
                  <span className={styles.productNumber}>{product.number}</span>
                  <span className={styles.statusPill}>
                    <span className={styles.statusDot} aria-hidden="true" />
                    <span>{statusText}</span>
                  </span>
                </div>
                <h3 className={styles.productName}>{product.name}</h3>
              </div>
            </div>

            <span className={styles.arrowTrigger} aria-hidden="true">
              <Icon name="arrow-up-right" size={15} />
            </span>
          </div>

          <p className={styles.productDescription}>{product.description}</p>

          <div className={styles.ctaRow}>
            <span className={styles.ctaButton}>
              <span>{ctaText}</span>
              <span aria-hidden="true">&rarr;</span>
            </span>
          </div>
        </div>

        <div className={styles.mediaCol}>
          <div className={`${styles.mediaStage} ${isFeatured && product.secondaryImage ? styles.mediaStageDual : ''}`}>
            <figure className={styles.mediaFrame}>
              <div className={styles.mediaBar}>
                <span className={styles.mediaBarDot} aria-hidden="true" />
                <span className={styles.mediaLabel}>
                  {isFeatured ? 'Everyday PDF tools' : product.name}
                </span>
              </div>
              <picture>
                <source
                  type="image/webp"
                  srcSet={`${product.image.replace(/\.png$/i, '-560.webp')} 560w, ${product.image.replace(/\.png$/i, '-1120.webp')} 1120w`}
                  sizes="(max-width: 768px) 100vw, 280px"
                />
                <img
                  src={product.image}
                  alt={product.imageAlt || `${product.name} interface preview`}
                  width={1280}
                  height={820}
                  loading="lazy"
                  decoding="async"
                  className={styles.mediaImg}
                />
              </picture>
            </figure>

            {isFeatured && product.secondaryImage && (
              <figure className={styles.mediaFrame}>
                <div className={styles.mediaBar}>
                  <span className={styles.mediaBarDotAccent} aria-hidden="true" />
                  <span className={styles.mediaLabel}>Smart Assignment</span>
                </div>
                <picture>
                  <source
                    type="image/webp"
                    srcSet={`${product.secondaryImage.replace(/\.png$/i, '-560.webp')} 560w, ${product.secondaryImage.replace(/\.png$/i, '-1120.webp')} 1120w`}
                    sizes="(max-width: 768px) 100vw, 280px"
                  />
                  <img
                    src={product.secondaryImage}
                    alt={product.secondaryImageAlt || `${product.name} secondary interface preview`}
                    width={1280}
                    height={820}
                    loading="lazy"
                    decoding="async"
                    className={styles.mediaImg}
                  />
                </picture>
              </figure>
            )}
          </div>
        </div>
      </a>
    </article>
  );
}
