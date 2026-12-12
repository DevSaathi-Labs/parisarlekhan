import { validateAndNormalizeHttpsUrl } from '@/utils/url-safety.js';
import {
  formatAvailabilityStatus,
  formatBenefitType,
  formatCountryList,
  formatDisplayDate,
  formatOfferType,
} from '@/lib/offers/formatters.js';
import { OfferStatusBadge } from '@/components/offers/offer-status-badge.jsx';
import styles from './offer-card.module.css';

function getShortCountryLabel(offer) {
  if (offer.availability_status === 'US_ONLY') return 'Country restricted · US only';
  if (offer.availability_status === 'UNAVAILABLE_IN_INDIA') return 'Unavailable in India';
  if (offer.availability_status === 'INSTITUTION_ONLY' || offer.institution_partnership_required) {
    return 'Institution required';
  }
  if (offer.country_availability && offer.country_availability.length > 0) {
    return formatCountryList(offer.country_availability, offer.is_global);
  }
  return formatAvailabilityStatus(offer.availability_status);
}

/**
 * Clean, information-focused Studo Offer Card using the DevSaathi Labs light
 * brand system (#FFFFFF / #F5F7FA canvas, #EEF3FF secondary surface header wash,
 * #0042FF primary accents, and selective #FA500F / #DE7356 restriction highlights).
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

  const isRestrictedOrWarn =
    offer.availability_status === 'US_ONLY' ||
    offer.availability_status === 'UNAVAILABLE_IN_INDIA' ||
    offer.institution_partnership_required ||
    offer.payment_card_required;

  const eligibilitySummary =
    offer.verification_provider
      ? `${offer.verification_provider} verification`
      : offer.student_email_required
        ? 'Student email verification'
        : offer.payment_card_required
          ? 'Payment card required'
          : offer.eligibility_conditions;

  return (
    <article className={styles.card}>
      {/* Secondary-surface (#EEF3FF) header band framing authentic provider identity */}
      <div className={styles.cardHeaderBand}>
        <div className={styles.brandGroup}>
          <div className={styles.logoFrame}>
            {safeLogoCheck.valid ? (
              <img
                src={safeLogoCheck.url}
                alt={`${brandName} logo`}
                width={32}
                height={32}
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
            <span className={styles.brandName}>{brandName}</span>
            {offer.category_name && (
              <span className={styles.categoryLabel}>{offer.category_name}</span>
            )}
          </div>
        </div>

        <OfferStatusBadge offer={offer} />
      </div>

      {/* Main offer identity & clear benefit summary */}
      <div className={styles.cardBody}>
        <h3 className={styles.offerTitle}>{offer.name}</h3>
        <p className={styles.benefitHighlight}>{offer.benefit_details}</p>

        <div className={styles.metaLineRow}>
          <span className={styles.typeTag}>{offerTypeLabel}</span>
          <span
            className={`${styles.restrictionTag} ${
              isRestrictedOrWarn ? styles.restrictionWarn : ''
            }`}
          >
            {countryLabel}
          </span>
        </div>

        {eligibilitySummary && (
          <p className={styles.eligibilityLine}>{eligibilitySummary}</p>
        )}
      </div>

      {/* Clean light footer with evidence date and primary Cobalt Blue CTA link */}
      <div className={styles.cardFooter}>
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
      </div>
    </article>
  );
}
