import { validateAndNormalizeHttpsUrl } from '@/utils/url-safety.js';
import {
  formatAvailabilityStatus,
  formatBenefitType,
  formatCountryList,
  formatDisplayDate,
  formatOfferType,
  getVerificationDisplay,
} from '@/lib/offers/formatters.js';
import styles from './offer-card.module.css';

function getShortCountryLabel(offer) {
  if (offer.availability_status === 'US_ONLY') return 'US only';
  if (offer.availability_status === 'UNAVAILABLE_IN_INDIA') return 'Unavailable in India';
  if (offer.availability_status === 'INSTITUTION_ONLY' || offer.institution_partnership_required) {
    return 'Institution required';
  }
  if (offer.country_availability && offer.country_availability.length > 0) {
    return formatCountryList(offer.country_availability, offer.is_global);
  }
  return formatAvailabilityStatus(offer.availability_status);
}

function formatVerificationLine(offer) {
  if (offer.verification_provider) {
    const parts = String(offer.verification_provider)
      .split(/\s*(?:\+|,|\/|;|\band\b)\s*/i)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 1) {
      return `${parts[0]} +${parts.length - 1}`;
    }
    return `${parts[0] || offer.verification_provider} verification`;
  }
  if (offer.student_email_required) return 'Student email verification';
  if (offer.payment_card_required) return 'Payment card required';
  return offer.eligibility_conditions || null;
}

/**
 * Calm, scannable Studo Offer Card.
 * Strict 3-size typographic scale (17px / 14px / 12px), pure-black dark surface
 * with warm brand outline, max 2 chips, muted shield verification line, and
 * stretched-link footer action.
 */
export function OfferCard({ offer }) {
  const safeLogoCheck = offer?.brand_logo_url
    ? validateAndNormalizeHttpsUrl(offer.brand_logo_url, { stripTrackingParams: false })
    : { valid: false, url: null };

  const brandName = offer.provider_name || offer.brand_name || 'Provider';
  const brandInitial = brandName.trim().charAt(0).toUpperCase() || 'S';
  const offerTypeLabel = offer.offer_type
    ? formatOfferType(offer.offer_type)
    : formatBenefitType(offer.benefit_type);
  const countryLabel = getShortCountryLabel(offer);
  const lastCheckedLabel = formatDisplayDate(offer.last_checked_at);
  const detailHref = `/offers/detail?slug=${encodeURIComponent(offer.slug)}`;
  const verification = getVerificationDisplay(offer);
  const verificationLine = formatVerificationLine(offer);

  const statusToneClass =
    verification.tone === 'cobalt'
      ? styles.statusBrand
      : verification.tone === 'terracotta' || verification.tone === 'orange'
        ? styles.statusWarn
        : styles.statusMuted;

  return (
    <article className={styles.card}>
      {/* Identity row */}
      <header className={styles.identityRow}>
        <div className={styles.logoTile}>
          {safeLogoCheck.valid ? (
            <img
              src={safeLogoCheck.url}
              alt=""
              width={40}
              height={40}
              loading="lazy"
              decoding="async"
              className={styles.brandLogo}
            />
          ) : (
            <span className={styles.logoFallback} aria-hidden="true">
              {brandInitial}
            </span>
          )}
        </div>

        <div className={styles.brandMeta}>
          <p className={styles.brandName}>{brandName}</p>
          {offer.category_name && (
            <p className={styles.categoryLabel}>{offer.category_name}</p>
          )}
        </div>

        <span
          className={`${styles.statusIconWrap} ${statusToneClass}`}
          title={verification.label}
          role="img"
          aria-label={verification.label}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="m9 12 2 2 4-4" />
          </svg>
        </span>
      </header>

      {/* Offer title & 2-line description */}
      <h3 className={styles.offerTitle}>{offer.name}</h3>
      <p className={styles.offerSummary}>{offer.benefit_details}</p>

      {/* Meta row: max 2 chips + single muted verification line */}
      <div className={styles.metaChips}>
        <span className={styles.typeChip}>{offerTypeLabel}</span>
        {countryLabel && <span className={styles.regionChip}>{countryLabel}</span>}
      </div>

      {verificationLine && (
        <p className={styles.verificationLine}>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={styles.shieldIcon}
            aria-hidden="true"
          >
            <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
          <span className={styles.verificationText}>{verificationLine}</span>
        </p>
      )}

      {/* Pinned bottom footer with stretched card link */}
      <footer className={styles.cardFooter}>
        <span className={styles.checkedText}>
          {lastCheckedLabel ? `Last checked: ${lastCheckedLabel}` : 'Pending review'}
        </span>
        <a
          href={detailHref}
          className={styles.viewLink}
          aria-label={`View offer: ${offer.name}`}
        >
          <span>View offer</span>
          <span className={styles.viewArrow} aria-hidden="true">
            &rarr;
          </span>
        </a>
      </footer>
    </article>
  );
}
