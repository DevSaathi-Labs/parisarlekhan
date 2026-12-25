'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { validateAndNormalizeHttpsUrl } from '@/utils/url-safety.js';
import { isSupabaseConfigured } from '@/lib/supabase/client.js';
import { getPublicOfferBySlug } from '@/lib/offers/repository.js';
import {
  buildCostAndRenewalSummary,
  formatAvailabilityStatus,
  formatBenefitType,
  formatCountryList,
  formatDisplayDate,
  formatOfferType,
  formatSourceType,
  getVerificationDisplay,
} from '@/lib/offers/formatters.js';
import { OfferBrandLogo } from '@/components/offers/offer-brand-logo.jsx';
import { OfferStatusBadge } from '@/components/offers/offer-status-badge.jsx';
import styles from '@/components/offers/offers-pages.module.css';

export function OfferDetailClient({
  injectedSlug = null,
  injectedClient = null,
  initialRecord = null,
}) {
  const searchParams = useSearchParams();
  const slug = injectedSlug || searchParams?.get('slug') || '';

  const [record, setRecord] = useState(initialRecord);
  const [loading, setLoading] = useState(!initialRecord);
  const [error, setError] = useState(null);
  const [configured, setConfigured] = useState(true);

  const loadOffer = useCallback(async () => {
    const canQuery = Boolean(injectedClient) || isSupabaseConfigured();
    if (!canQuery) {
      setConfigured(false);
      setLoading(false);
      return;
    }

    if (!slug) {
      setLoading(false);
      setRecord(null);
      return;
    }

    setConfigured(true);
    setLoading(true);
    setError(null);

    try {
      const result = await getPublicOfferBySlug(slug, injectedClient);
      setRecord(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load offer details.');
    } finally {
      setLoading(false);
    }
  }, [slug, injectedClient]);

  useEffect(() => {
    if (!initialRecord) {
      loadOffer();
    }
  }, [loadOffer, initialRecord]);

  if (loading) {
    return (
      <div className={styles.pageWrap}>
        <section className={styles.heroBandPlain}>
          <div className={styles.container}>
            <span className={styles.eyebrow}>
              <span className={styles.brandCase}>Studo</span> · OFFER DETAILS
            </span>
            <h1 className={styles.pageTitle}>Loading offer details&hellip;</h1>
            <h2 className={styles.srOnly}>Offer loading status</h2>
            <p className={styles.pageSubtitle}>
              Retrieving eligibility rules, official claim links, and source records.
            </p>
          </div>
        </section>
      </div>
    );
  }

  if (!configured || !slug || error || !record) {
    return (
      <div className={styles.pageWrap}>
        <section className={styles.heroBandPlain}>
          <div className={styles.container}>
            <span className={styles.eyebrow}>
              <span className={styles.brandCase}>Studo</span> · OFFER DETAILS
            </span>
            <h1 className={styles.pageTitle}>
              {error ? 'Unable to load offer' : !configured ? 'Database not connected' : 'Offer not found'}
            </h1>
            <h2 className={styles.srOnly}>Offer status details</h2>
            <p className={styles.pageSubtitle}>
              {error
                ? "Offers couldn't be loaded. Please try again."
                : !configured
                  ? 'Connect NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to load offer records.'
                  : 'The requested offer could not be found, is paused, expired, or awaiting review.'}
            </p>
            <div className={styles.heroQuickLinks}>
              <a href="/offers/all" className={styles.primaryActionBtn}>
                Browse active offers
              </a>
              <a href="/offers/report" className={styles.secondaryActionBtn}>
                Report an issue
              </a>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const { offer, sources, verifications, institutions } = record;
  const brandName = offer.provider_name || offer.brand_name || 'Official Provider';
  const safeClaimCheck = offer.official_claim_url
    ? validateAndNormalizeHttpsUrl(offer.official_claim_url, { stripTrackingParams: false })
    : { valid: false, url: null };
  const safeSourceCheck = validateAndNormalizeHttpsUrl(offer.official_source_url, {
    stripTrackingParams: false,
  });
  const safeTermsCheck = offer.terms_url
    ? validateAndNormalizeHttpsUrl(offer.terms_url, { stripTrackingParams: false })
    : { valid: false, url: null };
  const safeVerifCheck = offer.official_verification_url
    ? validateAndNormalizeHttpsUrl(offer.official_verification_url, { stripTrackingParams: false })
    : { valid: false, url: null };
  const safeLogoCheck = offer.brand_logo_url
    ? validateAndNormalizeHttpsUrl(offer.brand_logo_url, { stripTrackingParams: false })
    : { valid: false, url: null };

  const lastCheckedFormatted = formatDisplayDate(offer.last_checked_at);
  const startsAtFormatted = formatDisplayDate(offer.starts_at);
  const claimDeadlineFormatted = formatDisplayDate(offer.claim_deadline);
  const expiresAtFormatted = formatDisplayDate(offer.expires_at);
  const verificationDisplay = getVerificationDisplay(offer);
  const isUnverifiedOrFlagged =
    verificationDisplay.status === 'needs_review' ||
    verificationDisplay.status === 'expired' ||
    verificationDisplay.status === 'unconfirmed';
  const reportHref = `/offers/report?offer=${encodeURIComponent(offer.id)}&slug=${encodeURIComponent(offer.slug)}`;
  const renewalSummary = buildCostAndRenewalSummary(offer);

  return (
    <div className={styles.pageWrap}>
      <section className={styles.heroBandPlain}>
        <div className={styles.container}>
          <nav className={styles.breadcrumb} aria-label="Breadcrumb">
            <a href="/offers" className={styles.inlineTextLink}>Studo</a>
            <span aria-hidden="true">/</span>
            <a href="/offers/all" className={styles.inlineTextLink}>Explore offers</a>
            <span aria-hidden="true">/</span>
            <span>{offer.name}</span>
          </nav>

          <div className={styles.detailIdentityRow}>
            <div className={styles.detailLogoFrame}>
              <OfferBrandLogo
                offer={offer}
                brandName={brandName}
                size={30}
                imgClassName={styles.detailLogoImg}
                fallbackClassName={styles.detailLogoFallback}
              />
            </div>
            <span className={styles.eyebrow} style={{ marginBottom: 0 }}>
              {brandName} · {offer.category_name} · {formatOfferType(offer.offer_type)}
            </span>
            <OfferStatusBadge offer={offer} />
          </div>

          <h1 className={styles.pageTitle}>{offer.name}</h1>
          <p className={styles.pageSubtitle}>{offer.benefit_details}</p>

          <div className={styles.heroQuickLinks}>
            {safeClaimCheck.valid ? (
              <a
                href={safeClaimCheck.url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.primaryActionBtn}
              >
                <span>Continue to official offer</span>
                <span aria-hidden="true">&rarr;</span>
              </a>
            ) : (
              <StatusAlert
                type="warning"
                title="Official claim URL unavailable"
                message="No active HTTPS claim link is listed for this offer."
              />
            )}
            <a href={reportHref} className={styles.secondaryActionBtn}>
              Report an issue
            </a>
          </div>

          <p className={styles.disclaimerNote}>
            Providers handle student verification and redemption directly. Studo does not issue
            offers or guarantee approval.
          </p>
        </div>
      </section>

      <div className={styles.contentBand}>
        <div className={styles.container}>
          {isUnverifiedOrFlagged && (
            <div style={{ marginBottom: '1.25rem' }}>
              <StatusAlert
                type="warning"
                title={
                  verificationDisplay.status === 'expired'
                    ? 'Offer marked expired'
                    : verificationDisplay.status === 'needs_review'
                      ? 'Verification paused — recheck required'
                      : 'Verification unconfirmed'
                }
                message={
                  verificationDisplay.status === 'expired'
                    ? 'Confirmed expiry has passed or the offer ended. Check the official provider page.'
                    : 'This record is overdue for review or changed at source until re-checked.'
                }
                reportHref={reportHref}
              />
            </div>
          )}

          <div className={styles.detailLayout}>
            {/* Primary Details */}
            <div className={styles.detailCard}>
              <div>
                <h2 className={styles.infoHeading}>Main benefit ({formatOfferType(offer.offer_type)})</h2>
                <p className={styles.infoText} style={{ marginTop: '0.45rem' }}>
                  {offer.full_description || offer.description}
                </p>
                {Array.isArray(offer.included_features) && offer.included_features.length > 0 && (
                  <ul className={styles.simpleList} style={{ marginTop: '0.65rem' }}>
                    {offer.included_features.map((feat, idx) => (
                      <li key={idx}>{feat}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className={styles.infoBlock}>
                <h2 className={styles.infoHeading}>Who can claim it</h2>
                <p className={styles.infoText}>{offer.eligibility_conditions}</p>
                {(offer.minimum_age || offer.institution_partnership_required) && (
                  <ul className={styles.simpleList}>
                    {offer.minimum_age && <li>Minimum age stated: {offer.minimum_age}+</li>}
                    {offer.institution_partnership_required && (
                      <li>
                        Institution restriction: Access depends on your college/university holding an
                        active institutional agreement with {brandName}.
                      </li>
                    )}
                  </ul>
                )}
                {institutions.length > 0 && (
                  <ul className={styles.simpleList}>
                    {institutions.map((item, idx) => (
                      <li key={item.institutions?.id || idx}>
                        {item.institutions?.name}
                        {item.institutions?.country_code ? ` (${item.institutions.country_code})` : ''}
                        {item.eligibility_note ? ` — ${item.eligibility_note}` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className={styles.infoBlock}>
                <h2 className={styles.infoHeading}>Country availability</h2>
                <p className={styles.infoText}>
                  <strong>{formatAvailabilityStatus(offer.availability_status)}</strong> —{' '}
                  {formatCountryList(offer.country_availability, offer.is_global)}
                </p>
                {Array.isArray(offer.excluded_countries) && offer.excluded_countries.length > 0 && (
                  <p className={styles.infoText}>
                    Explicitly excluded countries: {offer.excluded_countries.join(', ')}
                  </p>
                )}
              </div>

              <div className={styles.infoBlock}>
                <h2 className={styles.infoHeading}>Student verification requirements</h2>
                <ul className={styles.simpleList}>
                  {offer.student_email_required !== null && (
                    <li>
                      Institutional student email required:{' '}
                      {offer.student_email_required ? 'Yes' : 'Not mandatory (alternative proof accepted)'}
                    </li>
                  )}
                  {Array.isArray(offer.accepted_email_domains) && offer.accepted_email_domains.length > 0 && (
                    <li>Accepted domains specified by provider: {offer.accepted_email_domains.join(', ')}</li>
                  )}
                  {offer.document_verification_available !== null && (
                    <li>
                      Document upload verification:{' '}
                      {offer.document_verification_available ? 'Supported by provider' : 'Not listed as supported'}
                    </li>
                  )}
                  {offer.verification_provider && (
                    <li>Third-party verification network: {offer.verification_provider}</li>
                  )}
                </ul>
              </div>

              <div className={styles.infoBlock}>
                <h2 className={styles.infoHeading}>Payment, renewal &amp; cancellation conditions</h2>
                {(offer.auto_renewal || offer.payment_card_required || offer.price_after_offer != null) && (
                  <div className={styles.renewalNoticeBox} role="note">
                    {renewalSummary}
                  </div>
                )}
                <ul className={styles.simpleList}>
                  {!(offer.auto_renewal || offer.payment_card_required || offer.price_after_offer != null) && (
                    <li>{renewalSummary}</li>
                  )}
                  {offer.payment_method_required !== null && (
                    <li>
                      Payment method required: {offer.payment_method_required ? 'Yes' : 'No'}
                      {offer.payment_card_required ? ' (card required)' : ''}
                    </li>
                  )}
                  {offer.price_during_offer != null && (
                    <li>
                      Offer price: {offer.billing_currency || offer.benefit_currency || 'USD'}{' '}
                      {offer.price_during_offer}
                    </li>
                  )}
                  {offer.price_after_offer != null && (
                    <li>
                      Post-offer price: {offer.billing_currency || offer.benefit_currency || 'USD'}{' '}
                      {offer.price_after_offer}
                    </li>
                  )}
                  {offer.cancellation_required !== null && (
                    <li>
                      Cancellation required before billing: {offer.cancellation_required ? 'Yes' : 'No'}
                    </li>
                  )}
                </ul>
              </div>

              <div className={styles.infoBlock}>
                <h2 className={styles.infoHeading}>Offer duration &amp; important limitations</h2>
                <ul className={styles.simpleList}>
                  {offer.benefit_duration && <li>Duration: {offer.benefit_duration}</li>}
                  {offer.free_trial_duration && <li>Free trial length: {offer.free_trial_duration}</li>}
                  {startsAtFormatted && <li>Start date: {startsAtFormatted}</li>}
                  {claimDeadlineFormatted && <li>Claim deadline: {claimDeadlineFormatted}</li>}
                  {expiresAtFormatted ? (
                    <li>Confirmed expiry date: {expiresAtFormatted}</li>
                  ) : (
                    <li>
                      Expiry status: {offer.expiry_reason_none || 'No fixed expiry confirmed; subject to current official policy.'}
                    </li>
                  )}
                  {offer.usage_limits && <li>Usage limits: {offer.usage_limits}</li>}
                  {offer.credit_expiry && <li>Credit expiry rule: {offer.credit_expiry}</li>}
                  {safeTermsCheck.valid && (
                    <li>
                      Official terms:{' '}
                      <a
                        href={safeTermsCheck.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.inlineTextLink}
                      >
                        Read provider terms &amp; conditions
                      </a>
                    </li>
                  )}
                </ul>
              </div>
            </div>

            {/* Verification Sidebar */}
            <aside className={styles.detailSidebar} aria-label="Verification and source details">
              <div className={styles.detailCard}>
                <h2 className={styles.infoHeading}>Verification &amp; sources</h2>
                <dl className={styles.metaList}>
                  <div className={styles.metaRow}>
                    <dt className={styles.metaTerm}>Offer classification</dt>
                    <dd className={styles.metaDesc}>
                      {formatOfferType(offer.offer_type)} ({formatBenefitType(offer.benefit_type)})
                    </dd>
                  </div>
                  <div className={styles.metaRow}>
                    <dt className={styles.metaTerm}>Verification status</dt>
                    <dd className={styles.metaDesc}>
                      <OfferStatusBadge offer={offer} />
                    </dd>
                  </div>
                  <div className={styles.metaRow}>
                    <dt className={styles.metaTerm}>Last checked</dt>
                    <dd className={styles.metaDesc}>
                      {lastCheckedFormatted || 'Not yet recorded'}
                    </dd>
                  </div>
                  {safeSourceCheck.valid && (
                    <div className={styles.metaRow}>
                      <dt className={styles.metaTerm}>Primary official source</dt>
                      <dd className={styles.metaDesc}>
                        <a
                          href={safeSourceCheck.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.inlineTextLink}
                        >
                          View official source page
                        </a>
                      </dd>
                    </div>
                  )}
                  {safeVerifCheck.valid && (
                    <div className={styles.metaRow}>
                      <dt className={styles.metaTerm}>Verification portal</dt>
                      <dd className={styles.metaDesc}>
                        <a
                          href={safeVerifCheck.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.inlineTextLink}
                        >
                          Official student verification page
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>

                {sources.length > 0 && (
                  <div className={styles.infoBlock}>
                    <h3 className={styles.infoHeading} style={{ fontSize: '0.9rem' }}>
                      Supporting sources
                    </h3>
                    <ul className={styles.simpleList}>
                      {sources.map((src) => {
                        const checked = validateAndNormalizeHttpsUrl(src.source_url, {
                          stripTrackingParams: false,
                        });
                        if (!checked.valid) return null;
                        return (
                          <li key={src.id}>
                            <a
                              href={checked.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.inlineTextLink}
                            >
                              {formatSourceType(src.source_type)}
                            </a>
                            {src.reviewed_at || src.captured_at
                              ? ` (checked ${formatDisplayDate(src.reviewed_at || src.captured_at)})`
                              : ''}
                            {src.evidence_note ? ` — ${src.evidence_note}` : ''}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {verifications.length > 0 && (
                  <div className={styles.infoBlock}>
                    <h3 className={styles.infoHeading} style={{ fontSize: '0.9rem' }}>
                      Public check history
                    </h3>
                    <ul className={styles.simpleList}>
                      {verifications.map((entry) => (
                        <li key={entry.id}>
                          {formatDisplayDate(entry.checked_at) || 'Checked'} — Status:{' '}
                          <strong>{entry.new_status}</strong>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className={styles.infoBlock}>
                  <a href={reportHref} className={styles.secondaryActionBtn}>
                    Report incorrect information
                  </a>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
