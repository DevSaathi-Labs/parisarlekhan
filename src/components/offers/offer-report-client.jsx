'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { SITE_CONFIG } from '@/config/site.js';
import { OFFER_REPORT_REASONS } from '@/config/offers.js';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { isSupabaseConfigured } from '@/lib/supabase/client.js';
import { listPublicOffers, submitOfferReport } from '@/lib/offers/repository.js';
import styles from '@/components/offers/offers-pages.module.css';

const REASON_LABELS = Object.freeze({
  expired: 'Offer has expired or ended',
  broken_link: 'Official website or claim link is broken',
  eligibility_changed: 'Eligibility requirements are incorrect or changed',
  benefit_changed: 'Benefit or discount description is incorrect',
  region_restriction: 'Region or India availability restriction',
  inaccurate_terms: 'Renewal cost or terms are inaccurate',
  other: 'Other issue or clarification',
});

export function OfferReportClient({ injectedClient = null }) {
  const searchParams = useSearchParams();
  const presetOfferId = searchParams?.get('offer') || '';
  const presetSlug = searchParams?.get('slug') || '';

  const [offers, setOffers] = useState([]);
  const [selectedOfferId, setSelectedOfferId] = useState(presetOfferId);
  const [reason, setReason] = useState('expired');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState(null);
  const [loadingOffers, setLoadingOffers] = useState(true);
  const [configured, setConfigured] = useState(true);

  const loadPublishedOffers = useCallback(async () => {
    const canQuery = Boolean(injectedClient) || isSupabaseConfigured();
    if (!canQuery) {
      setConfigured(false);
      setLoadingOffers(false);
      return;
    }

    setConfigured(true);
    setLoadingOffers(true);
    try {
      const res = await listPublicOffers({ limit: 100 }, injectedClient);
      setOffers(res.items);
      if (!selectedOfferId && presetSlug) {
        const match = res.items.find((o) => o.slug === presetSlug);
        if (match) setSelectedOfferId(match.id);
      }
    } catch {
      // Allow direct email contact even if offer list fails to load
    } finally {
      setLoadingOffers(false);
    }
  }, [injectedClient, presetSlug, selectedOfferId]);

  useEffect(() => {
    loadPublishedOffers();
  }, [loadPublishedOffers]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setSubmitState(null);

    try {
      await submitOfferReport(
        {
          offer_id: selectedOfferId,
          report_reason: reason,
          details,
        },
        injectedClient,
      );
      setSubmitState({
        variant: 'success',
        title: 'Report received',
        message:
          'Thank you. An administrator will review this offer against the official provider page.',
      });
      setDetails('');
    } catch (err) {
      setSubmitState({
        variant: 'error',
        title: 'Unable to submit report',
        message:
          err instanceof Error
            ? err.message
            : 'Please email us directly with the offer name and issue.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.pageWrap}>
      <section className={styles.heroBandPlain}>
        <div className={styles.container}>
          <span className={styles.eyebrow}>
            <span className={styles.brandCase}>Studo</span> · FEEDBACK &amp; REPORTS
          </span>
          <h1 className={styles.pageTitle}>Report an offer issue or contact us.</h1>
          <p className={styles.pageSubtitle}>
            Notice a broken link, expired benefit, or updated eligibility rule? Report it here or
            write directly to our team.
          </p>
        </div>
      </section>

      <div className={styles.contentBand}>
        <div className={styles.container}>
          <div className={styles.editorialCard}>
            <h2 className={styles.infoHeading}>Report an incorrect or expired offer</h2>

            {submitState && (
              submitState.variant === 'error' ? (
                <StatusAlert
                  type="error"
                  title={submitState.title}
                  message={submitState.message}
                  reportHref={null}
                />
              ) : (
                <div
                  className={`${styles.noticeBanner} ${styles.noticeBannerSuccess}`}
                  role="status"
                >
                  <strong className={styles.noticeBannerTitle}>{submitState.title}</strong>
                  <span>{submitState.message}</span>
                </div>
              )
            )}

            {configured && (offers.length > 0 || presetOfferId) ? (
              <form onSubmit={handleSubmit} className={styles.formStack}>
                <div className={styles.fieldGroup}>
                  <label htmlFor="report-offer-id" className={styles.fieldLabel}>
                    Offer
                  </label>
                  <select
                    id="report-offer-id"
                    value={selectedOfferId}
                    onChange={(e) => setSelectedOfferId(e.target.value)}
                    required
                    className={styles.selectInput}
                    disabled={loadingOffers}
                  >
                    <option value="">Select a published offer...</option>
                    {offers.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.brand_name} — {item.name}
                      </option>
                    ))}
                    {presetOfferId && !offers.some((item) => item.id === presetOfferId) && (
                      <option value={presetOfferId}>
                        Selected offer ({presetSlug || presetOfferId})
                      </option>
                    )}
                  </select>
                </div>

                <div className={styles.fieldGroup}>
                  <label htmlFor="report-reason" className={styles.fieldLabel}>
                    Issue type
                  </label>
                  <select
                    id="report-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className={styles.selectInput}
                  >
                    {OFFER_REPORT_REASONS.map((item) => (
                      <option key={item} value={item}>
                        {REASON_LABELS[item] || item}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.fieldGroup}>
                  <label htmlFor="report-details" className={styles.fieldLabel}>
                    Details (optional, max 1000 characters)
                  </label>
                  <textarea
                    id="report-details"
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    maxLength={1000}
                    placeholder="Share what changed on the official provider page (never include personal student IDs or private documents)..."
                    className={styles.textareaInput}
                  />
                </div>

                <div>
                  <button
                    type="submit"
                    disabled={submitting || !selectedOfferId}
                    className={styles.primaryActionBtn}
                  >
                    {submitting ? 'Submitting report...' : 'Submit offer report'}
                  </button>
                </div>
              </form>
            ) : (
              <div className={styles.noticeBanner} role="status">
                <strong className={styles.noticeBannerTitle}>
                  {configured ? 'No published offers available to select' : 'Direct contact active'}
                </strong>
                <span>
                  Automated offer reporting activates once live offers are published in the
                  connected database. You can reach our team directly by email below.
                </span>
              </div>
            )}

            <div className={styles.infoBlock}>
              <h2 className={styles.infoHeading}>Direct contact</h2>
              <p className={styles.infoText}>
                Have a student benefit suggestion, provider update, or question for DevSaathi Labs?
                Write directly to{' '}
                <a href={`mailto:${SITE_CONFIG.supportEmail}`} className={styles.inlineTextLink}>
                  {SITE_CONFIG.supportEmail}
                </a>{' '}
                or visit our{' '}
                <a href="/contact" className={styles.inlineTextLink}>
                  main contact page
                </a>
                .
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
