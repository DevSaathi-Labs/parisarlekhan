'use client';

import { useState, useEffect } from 'react';
import {
  AVAILABILITY_STATUSES,
  OFFER_BENEFIT_TYPES,
  OFFER_TYPES,
} from '@/config/offers.js';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import {
  formatAvailabilityStatus,
  formatBenefitType,
  formatOfferType,
} from '@/lib/offers/formatters.js';
import { adminCreateOffer, adminUpdateOffer } from '@/lib/offers/repository.js';
import styles from './admin-offers.module.css';

function toDateInputValue(isoValue) {
  if (!isoValue) return '';
  return String(isoValue).slice(0, 10);
}

/**
 * Form for creating or editing a Student Offer. New offers always start as
 * `unconfirmed` + `draft` server-side; editing preserves verification state.
 */
export function AdminOfferForm({
  offer = null,
  brands = [],
  categories = [],
  supabase,
  onSaved,
  onCancel,
}) {
  const isEditing = Boolean(offer?.id);

  const [name, setName] = useState(offer?.name || '');
  const [slug, setSlug] = useState(offer?.slug || '');
  const [description, setDescription] = useState(offer?.description || '');
  const [brandId, setBrandId] = useState(offer?.brand_id || brands[0]?.id || '');
  const [categoryId, setCategoryId] = useState(offer?.category_id || categories[0]?.id || '');
  const [benefitType, setBenefitType] = useState(offer?.benefit_type || 'free_plan');
  const [offerType, setOfferType] = useState(offer?.offer_type || 'free_for_verified_students');
  const [availabilityStatus, setAvailabilityStatus] = useState(
    offer?.availability_status || 'INDIA_AVAILABLE',
  );
  const [benefitDetails, setBenefitDetails] = useState(offer?.benefit_details || '');
  const [benefitValue, setBenefitValue] = useState(offer?.benefit_value || '');
  const [benefitDuration, setBenefitDuration] = useState(offer?.benefit_duration || '');
  const [offerIsCompletelyFree, setOfferIsCompletelyFree] = useState(
    Boolean(offer?.offer_is_completely_free),
  );
  const [paymentMethodRequired, setPaymentMethodRequired] = useState(
    offer?.payment_method_required !== null && offer?.payment_method_required !== undefined
      ? String(offer.payment_method_required)
      : 'false',
  );
  const [paymentCardRequired, setPaymentCardRequired] = useState(
    Boolean(offer?.payment_card_required),
  );
  const [autoRenewal, setAutoRenewal] = useState(Boolean(offer?.auto_renewal));
  const [priceAfterOffer, setPriceAfterOffer] = useState(
    offer?.price_after_offer !== null && offer?.price_after_offer !== undefined
      ? String(offer.price_after_offer)
      : '',
  );
  const [billingCurrency, setBillingCurrency] = useState(offer?.billing_currency || 'INR');
  const [renewalConditions, setRenewalConditions] = useState(offer?.renewal_conditions || '');
  const [expiryReasonNone, setExpiryReasonNone] = useState(offer?.expiry_reason_none || '');
  const [isFeatured, setIsFeatured] = useState(Boolean(offer?.is_featured));
  const [countriesText, setCountriesText] = useState(
    Array.isArray(offer?.country_availability) ? offer.country_availability.join(', ') : 'IN, GLOBAL',
  );
  const [eligibilityConditions, setEligibilityConditions] = useState(
    offer?.eligibility_conditions || '',
  );
  const [officialSourceUrl, setOfficialSourceUrl] = useState(offer?.official_source_url || '');
  const [officialClaimUrl, setOfficialClaimUrl] = useState(offer?.official_claim_url || '');
  const [termsUrl, setTermsUrl] = useState(offer?.terms_url || '');
  const [startsAt, setStartsAt] = useState(toDateInputValue(offer?.starts_at));
  const [expiresAt, setExpiresAt] = useState(toDateInputValue(offer?.expires_at));
  const [nextReviewAt, setNextReviewAt] = useState(toDateInputValue(offer?.next_review_at));

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!brandId && brands[0]?.id) setBrandId(brands[0].id);
    if (!categoryId && categories[0]?.id) setCategoryId(categories[0].id);
  }, [brands, categories, brandId, categoryId]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const countryCodes = countriesText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);

      const payload = {
        slug,
        name,
        description,
        brand_id: brandId,
        category_id: categoryId,
        benefit_type: benefitType,
        offer_type: offerType,
        availability_status: availabilityStatus,
        benefit_details: benefitDetails,
        benefit_value: benefitValue || null,
        benefit_duration: benefitDuration || null,
        offer_is_completely_free: offerIsCompletelyFree,
        payment_method_required: paymentMethodRequired === 'true',
        payment_card_required: paymentCardRequired,
        auto_renewal: autoRenewal,
        cancellation_required: autoRenewal,
        price_after_offer: priceAfterOffer ? Number(priceAfterOffer) : null,
        billing_currency: billingCurrency || null,
        renewal_conditions: renewalConditions || null,
        expiry_reason_none: expiresAt ? null : expiryReasonNone || null,
        is_featured: isFeatured,
        country_availability: countryCodes,
        eligibility_conditions: eligibilityConditions,
        official_source_url: officialSourceUrl,
        official_claim_url: officialClaimUrl,
        terms_url: termsUrl || null,
        starts_at: startsAt ? `${startsAt}T00:00:00Z` : null,
        expires_at: expiresAt ? `${expiresAt}T23:59:59Z` : null,
        next_review_at: nextReviewAt ? `${nextReviewAt}T00:00:00Z` : null,
      };

      const saved = isEditing
        ? await adminUpdateOffer(offer.id, payload, supabase)
        : await adminCreateOffer(payload, supabase);

      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save offer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.panelCard}>
      <h2 className={styles.panelHeading}>
        {isEditing ? `Edit offer: ${offer.name}` : 'Create draft student offer'}
      </h2>
      <p className={styles.mutedText}>
        New offers begin as <strong>Unconfirmed</strong> and <strong>Draft</strong>. Complete a
        recorded verification check with official source evidence before publishing. Leave start or
        expiry dates blank if the provider has not confirmed them.
      </p>

      {error && <StatusAlert type="error" message={error} reportHref={null} />}

      <form onSubmit={handleSubmit} className={styles.formGrid}>
        <div className={styles.fieldGroup}>
          <label htmlFor="offer-name" className={styles.fieldLabel}>Offer name *</label>
          <input
            id="offer-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={styles.input}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-slug" className={styles.fieldLabel}>URL slug *</label>
          <input
            id="offer-slug"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="provider-student-plan"
            className={styles.input}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-brand" className={styles.fieldLabel}>Brand *</label>
          <select
            id="offer-brand"
            required
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
            className={styles.select}
          >
            <option value="">Select brand...</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-category" className={styles.fieldLabel}>Category *</label>
          <select
            id="offer-category"
            required
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className={styles.select}
          >
            <option value="">Select category...</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-benefit-type" className={styles.fieldLabel}>Benefit type *</label>
          <select
            id="offer-benefit-type"
            value={benefitType}
            onChange={(e) => setBenefitType(e.target.value)}
            className={styles.select}
          >
            {OFFER_BENEFIT_TYPES.map((type) => (
              <option key={type} value={type}>{formatBenefitType(type)}</option>
            ))}
          </select>
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-type" className={styles.fieldLabel}>Studo offer classification *</label>
          <select
            id="offer-type"
            value={offerType}
            onChange={(e) => setOfferType(e.target.value)}
            className={styles.select}
          >
            {OFFER_TYPES.map((type) => (
              <option key={type} value={type}>{formatOfferType(type)}</option>
            ))}
          </select>
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-availability-status" className={styles.fieldLabel}>India &amp; regional availability *</label>
          <select
            id="offer-availability-status"
            value={availabilityStatus}
            onChange={(e) => setAvailabilityStatus(e.target.value)}
            className={styles.select}
          >
            {AVAILABILITY_STATUSES.map((status) => (
              <option key={status} value={status}>{formatAvailabilityStatus(status)}</option>
            ))}
          </select>
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-countries" className={styles.fieldLabel}>
            Country availability (comma-separated: GLOBAL or ISO codes like IN, US) *
          </label>
          <input
            id="offer-countries"
            required
            value={countriesText}
            onChange={(e) => setCountriesText(e.target.value)}
            className={styles.input}
          />
        </div>

        <div className={`${styles.fieldGroup} ${styles.fullSpan}`}>
          <label htmlFor="offer-benefit-details" className={styles.fieldLabel}>
            Main benefit summary *
          </label>
          <input
            id="offer-benefit-details"
            required
            value={benefitDetails}
            onChange={(e) => setBenefitDetails(e.target.value)}
            className={styles.input}
          />
        </div>

        <div className={`${styles.fieldGroup} ${styles.fullSpan}`}>
          <label htmlFor="offer-description" className={styles.fieldLabel}>
            Full description (what the student receives) *
          </label>
          <textarea
            id="offer-description"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={styles.textarea}
          />
        </div>

        <div className={`${styles.fieldGroup} ${styles.fullSpan}`}>
          <label htmlFor="offer-eligibility" className={styles.fieldLabel}>
            Eligibility conditions *
          </label>
          <textarea
            id="offer-eligibility"
            required
            value={eligibilityConditions}
            onChange={(e) => setEligibilityConditions(e.target.value)}
            className={styles.textarea}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-source-url" className={styles.fieldLabel}>Official source URL (HTTPS) *</label>
          <input
            id="offer-source-url"
            type="url"
            required
            value={officialSourceUrl}
            onChange={(e) => setOfficialSourceUrl(e.target.value)}
            className={styles.input}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-claim-url" className={styles.fieldLabel}>Official claim URL (HTTPS) *</label>
          <input
            id="offer-claim-url"
            type="url"
            required
            value={officialClaimUrl}
            onChange={(e) => setOfficialClaimUrl(e.target.value)}
            className={styles.input}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-terms-url" className={styles.fieldLabel}>Official terms URL (optional HTTPS)</label>
          <input
            id="offer-terms-url"
            type="url"
            value={termsUrl}
            onChange={(e) => setTermsUrl(e.target.value)}
            className={styles.input}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-next-review" className={styles.fieldLabel}>Next review due date (optional)</label>
          <input
            id="offer-next-review"
            type="date"
            value={nextReviewAt}
            onChange={(e) => setNextReviewAt(e.target.value)}
            className={styles.input}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-starts" className={styles.fieldLabel}>Confirmed start date (optional)</label>
          <input
            id="offer-starts"
            type="date"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            className={styles.input}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-expires" className={styles.fieldLabel}>Confirmed expiry date (optional)</label>
          <input
            id="offer-expires"
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className={styles.input}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-expiry-none-reason" className={styles.fieldLabel}>
            Reason if no expiry date provided *
          </label>
          <input
            id="offer-expiry-none-reason"
            value={expiryReasonNone}
            onChange={(e) => setExpiryReasonNone(e.target.value)}
            placeholder="e.g. Ongoing academic program without fixed end date"
            className={styles.input}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-benefit-value" className={styles.fieldLabel}>Benefit value label (optional)</label>
          <input
            id="offer-benefit-value"
            value={benefitValue}
            onChange={(e) => setBenefitValue(e.target.value)}
            placeholder="e.g. $100 cloud credits or 50% off"
            className={styles.input}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-benefit-duration" className={styles.fieldLabel}>Benefit duration (optional)</label>
          <input
            id="offer-benefit-duration"
            value={benefitDuration}
            onChange={(e) => setBenefitDuration(e.target.value)}
            placeholder="e.g. 12 months while enrolled"
            className={styles.input}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-pay-method" className={styles.fieldLabel}>Payment method required? *</label>
          <select
            id="offer-pay-method"
            value={paymentMethodRequired}
            onChange={(e) => setPaymentMethodRequired(e.target.value)}
            className={styles.select}
          >
            <option value="false">No payment method required</option>
            <option value="true">Yes, payment method required</option>
          </select>
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="offer-price-after" className={styles.fieldLabel}>Post-offer renewal price (optional)</label>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              id="offer-billing-currency"
              aria-label="Billing currency"
              value={billingCurrency}
              onChange={(e) => setBillingCurrency(e.target.value.toUpperCase())}
              maxLength={3}
              className={styles.input}
              style={{ width: '76px' }}
            />
            <input
              id="offer-price-after"
              type="number"
              step="0.01"
              min="0"
              value={priceAfterOffer}
              onChange={(e) => setPriceAfterOffer(e.target.value)}
              placeholder="e.g. 199"
              className={styles.input}
            />
          </div>
        </div>

        <div className={`${styles.fieldGroup} ${styles.fullSpan}`}>
          <label htmlFor="offer-renewal-cond" className={styles.fieldLabel}>
            Renewal &amp; cancellation conditions
          </label>
          <input
            id="offer-renewal-cond"
            value={renewalConditions}
            onChange={(e) => setRenewalConditions(e.target.value)}
            placeholder="e.g. Auto-renews after 12 months unless cancelled before billing date"
            className={styles.input}
          />
        </div>

        <div className={`${styles.btnRow} ${styles.fullSpan}`}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.86rem' }}>
            <input
              type="checkbox"
              checked={offerIsCompletelyFree}
              onChange={(e) => setOfferIsCompletelyFree(e.target.checked)}
            />
            Completely free verified tier
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.86rem' }}>
            <input
              type="checkbox"
              checked={paymentCardRequired}
              onChange={(e) => setPaymentCardRequired(e.target.checked)}
            />
            Payment card required
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.86rem' }}>
            <input
              type="checkbox"
              checked={autoRenewal}
              onChange={(e) => setAutoRenewal(e.target.checked)}
            />
            Auto-renews after offer period
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.86rem' }}>
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
            />
            Featured on homepage
          </label>
        </div>

        <div className={`${styles.btnRow} ${styles.fullSpan}`}>
          <button type="submit" disabled={saving} className={styles.primaryBtn}>
            {saving ? 'Saving...' : isEditing ? 'Save offer changes' : 'Create draft offer'}
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel} className={styles.secondaryBtn}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
