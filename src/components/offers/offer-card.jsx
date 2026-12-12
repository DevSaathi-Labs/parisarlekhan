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

/**
 * Clean, calm Studo Offer Card displaying real verified provider data,
 * offer type label, regional availability, cost/card condition, last checked
 * timestamp, and report issue action.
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
  const countryLabel = offer.availability_status
    ? formatAvailabilityStatus(offer.availability_status)
    : formatCountryList(offer.country_availability, offer.is_global);
  const lastCheckedLabel = formatDisplayDate(offer.last_checked_at);
  const detailHref = `/offers/detail?slug=${encodeURIComponent(offer.slug)}`;
  const reportHref = `/offers/report?offer=${encodeURIComponent(offer.id || '')}&slug=${encodeURIComponent(offer.slug || '')}`;

  const costNote =
    offer.payment_card_required
      ? 'Payment card required'
      : offer.auto_renewal
        ? 'Auto-renewal terms apply'
        : offer.offer_is_completely_free
          ? 'No card listed for verified tier'
          : null;

  return (
    <article className={styles.card}>
      <div className={styles.cardTop}>
        <div className={styles.brandGroup}>
          <div className={styles.logoFrame}>
            {safeLogoCheck.valid ? (
              <img
                src={safeLogoCheck.url}
                alt={`${brandName} logo`}
                width={36}
                height={36}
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
            <span className={styles.categoryLabel}>
              {offer.category_name || formatBenefitType(offer.benefit_type)} · {offerTypeLabel}
            </span>
          </div>
        </div>

        <OfferStatusBadge offer={offer} />
      </div>

      <div className={styles.cardBody}>
        <h3 className={styles.offerTitle}>{offer.name}</h3>
        <p className={styles.benefitHighlight}>{offer.benefit_details}</p>
        <p className={styles.eligibilityLine}>{offer.eligibility_conditions}</p>
        <p className={styles.checkedLine}>
          {costNote ? `${costNote} · ` : ''}Last checked: {lastCheckedLabel || 'Pending review'}
        </p>
      </div>

      <div className={styles.cardFooter}>
        <span className={styles.countryText}>{countryLabel}</span>
        <div className={styles.footerActions}>
          <a href={reportHref} className={styles.reportLink}>
            Report issue
          </a>
          <a href={detailHref} className={styles.viewLink}>
            <span>View offer</span>
            <span aria-hidden="true">&rarr;</span>
          </a>
        </div>
      </div>
    </article>
  );
}
