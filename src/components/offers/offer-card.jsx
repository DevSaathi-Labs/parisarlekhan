import { OfferBrandLogo } from './offer-brand-logo.jsx';
import styles from './offer-card.module.css';

/**
 * Minimal, calm Studo Offer Card.
 * Displays the circular official company logo, company name, offer title &
 * summary, and a compact low-opacity orange pill "View offer" CTA.
 * Full verification, eligibility, and terms live on the offer detail page.
 */
export function OfferCard({ offer }) {
  const brandName = offer.provider_name || offer.brand_name || 'Provider';
  const detailHref = `/offers/detail?slug=${encodeURIComponent(offer.slug)}`;

  return (
    <article className={styles.card}>
      {/* Identity row */}
      <header className={styles.identityRow}>
        <div className={styles.logoTile}>
          <OfferBrandLogo
            offer={offer}
            brandName={brandName}
            size={28}
            imgClassName={styles.brandLogo}
            fallbackClassName={styles.logoFallback}
          />
        </div>
        <p className={styles.brandName}>{brandName}</p>
      </header>

      {/* Offer title & short description */}
      <h3 className={styles.offerTitle}>{offer.name}</h3>
      <p className={styles.offerSummary}>{offer.benefit_details}</p>

      {/* Pinned bottom action with stretched card link */}
      <footer className={styles.cardFooter}>
        <a
          href={detailHref}
          className={styles.viewLink}
          aria-label={`View offer: ${offer.name}`}
        >
          View offer
        </a>
      </footer>
    </article>
  );
}
