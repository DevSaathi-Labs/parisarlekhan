'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { Icon } from '@/components/common/icon.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import {
  STUDO_BRAND,
  STUDO_CATEGORIES,
  OFFER_COUNTRIES,
  OFFER_SORT_OPTIONS,
  OFFER_TYPES,
  VERIFICATION_METHODS,
} from '@/config/offers.js';
import { isSupabaseConfigured } from '@/lib/supabase/client.js';
import { listPublicCategories, listPublicOffers } from '@/lib/offers/repository.js';
import { formatOfferType } from '@/lib/offers/formatters.js';
import { OfferCard } from '@/components/offers/offer-card.jsx';
import styles from '@/components/offers/offers-pages.module.css';

const PAGE_LIMIT = 24;

const SORT_LABELS = Object.freeze({
  recently_checked: 'Recently checked',
  recently_added: 'Recently added',
  expiry_date: 'Expiry date (soonest)',
});

const VERIFICATION_METHOD_LABELS = Object.freeze({
  college_email: 'College email',
  document_upload: 'Document / ID upload',
  sheerid: 'SheerID',
  unidays: 'UNiDAYS',
  student_beans: 'Student Beans',
  github_pack: 'GitHub Student Pack',
  institution_sso: 'Institution SSO',
  bank_kyc: 'Bank KYC',
});

export function OffersDirectoryClient({
  mode = 'all',
  injectedClient = null,
}) {
  const searchParams = useSearchParams();
  const initialQuery = searchParams?.get('q') || '';
  const paramCategory =
    mode === 'category'
      ? searchParams?.get('slug') || 'all'
      : searchParams?.get('category') || 'all';
  // Phase 8 India-first default unless visitor explicitly chooses another region
  const initialCountry = searchParams?.get('country') || STUDO_BRAND.defaultCountry;
  const initialOfferType = searchParams?.get('offerType') || 'all';
  const initialQuickFilter = searchParams?.get('mode') || 'all';
  const initialVerification = searchParams?.get('verify') || 'all';
  const initialSort = OFFER_SORT_OPTIONS.includes(searchParams?.get('sort'))
    ? searchParams.get('sort')
    : 'recently_checked';

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(paramCategory);
  const [selectedCountry, setSelectedCountry] = useState(initialCountry);
  const [selectedOfferType, setSelectedOfferType] = useState(initialOfferType);
  const [selectedQuickFilter, setSelectedQuickFilter] = useState(initialQuickFilter);
  const [selectedVerification, setSelectedVerification] = useState(initialVerification);
  const [sortBy, setSortBy] = useState(initialSort);
  const [pageIndex, setPageIndex] = useState(0);

  const [categories, setCategories] = useState(
    STUDO_CATEGORIES.map((c) => ({ ...c, active_offer_count: 0 })),
  );
  const [offers, setOffers] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [configured, setConfigured] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setPageIndex(0);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const nextCat =
      mode === 'category'
        ? searchParams?.get('slug') || 'all'
        : searchParams?.get('category') || 'all';
    const nextQ = searchParams?.get('q') || '';
    const nextCountry = searchParams?.get('country');
    if (searchParams?.get('slug') || searchParams?.get('category')) {
      setSelectedCategory(nextCat);
    }
    if (nextQ) {
      setSearchQuery(nextQ);
      setDebouncedQuery(nextQ);
    }
    if (nextCountry) {
      setSelectedCountry(nextCountry);
    }
  }, [mode, searchParams]);

  const loadDirectory = useCallback(async () => {
    const canQuery = Boolean(injectedClient) || isSupabaseConfigured();
    if (!canQuery) {
      setConfigured(false);
      setLoading(false);
      return;
    }

    setConfigured(true);
    setLoading(true);
    setError(null);

    try {
      const [cats, offersRes] = await Promise.all([
        listPublicCategories(injectedClient),
        listPublicOffers(
          {
            categorySlug: selectedCategory,
            countryCode: selectedCountry,
            offerType: selectedOfferType,
            quickFilter: selectedQuickFilter,
            verificationMethod: selectedVerification,
            sortBy,
            searchQuery: debouncedQuery,
            limit: PAGE_LIMIT,
            offset: pageIndex * PAGE_LIMIT,
          },
          injectedClient,
        ),
      ]);

      const bySlug = new Map((cats || []).map((c) => [c.slug, c]));
      setCategories(
        STUDO_CATEGORIES.map((canon) => {
          const live = bySlug.get(canon.slug);
          return live ? { ...canon, ...live } : { ...canon, active_offer_count: 0 };
        }),
      );
      setOffers(offersRes.items || []);
      setTotal(offersRes.total || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load student offers.');
    } finally {
      setLoading(false);
    }
  }, [
    injectedClient,
    selectedCategory,
    selectedCountry,
    selectedOfferType,
    selectedQuickFilter,
    selectedVerification,
    sortBy,
    debouncedQuery,
    pageIndex,
  ]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory) || null;
  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'all' ||
    selectedCountry !== STUDO_BRAND.defaultCountry ||
    selectedOfferType !== 'all' ||
    selectedQuickFilter !== 'all' ||
    selectedVerification !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setDebouncedQuery('');
    setSelectedCategory('all');
    setSelectedCountry(STUDO_BRAND.defaultCountry);
    setSelectedOfferType('all');
    setSelectedQuickFilter('all');
    setSelectedVerification('all');
    setSortBy('recently_checked');
    setPageIndex(0);
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div className={styles.pageWrap}>
      <section className={styles.heroBand}>
        <div className={styles.container}>
          <span className={styles.eyebrow}>
            <span className={styles.brandCase}>Studo</span> ·{' '}
            {mode === 'category' ? 'CATEGORY VIEW' : 'OFFERS DIRECTORY'}
          </span>
          <h1 className={styles.pageTitle}>
            {activeCategoryObj
              ? activeCategoryObj.name
              : mode === 'category'
                ? 'Offers by category'
                : 'All active student offers'}
          </h1>
          <p className={styles.pageSubtitle}>
            {activeCategoryObj?.description ||
              'Filter active published student benefits by provider, category, India or global availability, benefit model, and verification method.'}
          </p>
        </div>
      </section>

      <div className={styles.contentBand}>
        <div className={styles.container}>
          {/* Real Query Controls */}
          <div className={styles.controlsPanel} role="search" aria-label="Filter student offers">
            <div className={styles.filterRow}>
              <div className={styles.fieldGroup}>
                <label htmlFor="offers-search" className={styles.fieldLabel}>
                  Search provider, offer, or description
                </label>
                <div className={styles.searchFieldWrap}>
                  <Icon name="search" size={16} className={styles.searchIcon} />
                  <input
                    id="offers-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search provider, benefit, or terms..."
                    className={styles.textInput}
                  />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="offers-country" className={styles.fieldLabel}>
                  Country availability (India default)
                </label>
                <select
                  id="offers-country"
                  value={selectedCountry}
                  onChange={(e) => {
                    setSelectedCountry(e.target.value);
                    setPageIndex(0);
                  }}
                  className={styles.selectInput}
                >
                  {OFFER_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                  <option value="ALL">All regions</option>
                </select>
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="offers-sort" className={styles.fieldLabel}>
                  Sort by
                </label>
                <select
                  id="offers-sort"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPageIndex(0);
                  }}
                  className={styles.selectInput}
                >
                  {OFFER_SORT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {SORT_LABELS[opt] || opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={styles.filterRowSecondary}>
              <div className={styles.fieldGroup}>
                <label htmlFor="offers-type" className={styles.fieldLabel}>
                  Offer type
                </label>
                <select
                  id="offers-type"
                  value={selectedOfferType}
                  onChange={(e) => {
                    setSelectedOfferType(e.target.value);
                    setPageIndex(0);
                  }}
                  className={styles.selectInput}
                >
                  <option value="all">All offer types</option>
                  {OFFER_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {formatOfferType(type)}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="offers-quick-filter" className={styles.fieldLabel}>
                  Cost &amp; access mode
                </label>
                <select
                  id="offers-quick-filter"
                  value={selectedQuickFilter}
                  onChange={(e) => {
                    setSelectedQuickFilter(e.target.value);
                    setPageIndex(0);
                  }}
                  className={styles.selectInput}
                >
                  <option value="all">All pricing &amp; access</option>
                  <option value="completely_free">Completely free tiers</option>
                  <option value="credits">Free credits</option>
                  <option value="discount">Student discounts</option>
                  <option value="free_trial">Free trials</option>
                  <option value="institution">Institution-dependent access</option>
                </select>
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="offers-verify-method" className={styles.fieldLabel}>
                  Verification method
                </label>
                <select
                  id="offers-verify-method"
                  value={selectedVerification}
                  onChange={(e) => {
                    setSelectedVerification(e.target.value);
                    setPageIndex(0);
                  }}
                  className={styles.selectInput}
                >
                  <option value="all">Any verification method</option>
                  {VERIFICATION_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {VERIFICATION_METHOD_LABELS[method] || method}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="offers-category-select" className={styles.fieldLabel}>
                  Category
                </label>
                <select
                  id="offers-category-select"
                  value={selectedCategory}
                  onChange={(e) => {
                    setSelectedCategory(e.target.value);
                    setPageIndex(0);
                  }}
                  className={styles.selectInput}
                >
                  <option value="all">All 15 categories</option>
                  {categories.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {cat.name} ({cat.active_offer_count ?? 0})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={styles.categoryTabRow} role="group" aria-label="Filter by category">
              <button
                type="button"
                aria-pressed={selectedCategory === 'all'}
                onClick={() => {
                  setSelectedCategory('all');
                  setPageIndex(0);
                }}
                className={`${styles.tabBtn} ${selectedCategory === 'all' ? styles.tabBtnActive : ''}`}
              >
                All categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  aria-pressed={selectedCategory === cat.slug}
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                    setPageIndex(0);
                  }}
                  className={`${styles.tabBtn} ${selectedCategory === cat.slug ? styles.tabBtnActive : ''}`}
                >
                  {cat.name} ({cat.active_offer_count ?? 0})
                </button>
              ))}
            </div>
          </div>

          <div className={styles.resultsBar}>
            <span>
              {loading
                ? 'Loading active published offers...'
                : `Showing ${offers.length} of ${total} active offer${total === 1 ? '' : 's'} (${selectedCountry === 'ALL' ? 'All regions' : selectedCountry})`}
            </span>
            {hasActiveFilters && (
              <button type="button" onClick={resetFilters} className={styles.secondaryActionBtn}>
                Clear all filters
              </button>
            )}
          </div>

          {loading && (
            <div className={styles.skeletonGrid} aria-label="Loading offers">
              <div className={styles.skeletonCard} />
              <div className={styles.skeletonCard} />
              <div className={styles.skeletonCard} />
            </div>
          )}

          {error && !loading && (
            <StatusAlert
              type="error"
              title="Unable to query offers"
              message={error}
              reportHref="/offers/report"
              action={
                <button type="button" className={styles.secondaryActionBtn} onClick={loadDirectory}>
                  Retry
                </button>
              }
            />
          )}

          {!loading && !error && offers.length > 0 && (
            <>
              <div className={styles.offersGrid}>
                {offers.map((offer) => (
                  <OfferCard key={offer.id} offer={offer} />
                ))}
              </div>

              {total > PAGE_LIMIT && (
                <nav className={styles.paginationBar} aria-label="Offers pagination">
                  <button
                    type="button"
                    className={styles.secondaryActionBtn}
                    disabled={pageIndex === 0}
                    onClick={() => {
                      setPageIndex((p) => Math.max(0, p - 1));
                      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    &larr; Previous page
                  </button>
                  <span className={styles.categoryCount}>
                    Page {pageIndex + 1} of {totalPages}
                  </span>
                  <button
                    type="button"
                    className={styles.secondaryActionBtn}
                    disabled={pageIndex + 1 >= totalPages}
                    onClick={() => {
                      setPageIndex((p) => p + 1);
                      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    Next page &rarr;
                  </button>
                </nav>
              )}
            </>
          )}

          {!loading && !error && offers.length === 0 && (
            <div className={styles.statePanel} role="status">
              <h2 className={styles.stateTitle}>
                {configured
                  ? hasActiveFilters
                    ? 'No matching active offers found'
                    : 'No active offers published in this view yet'
                  : 'Live offers catalog not yet connected'}
              </h2>
              <p className={styles.stateBody}>
                {configured
                  ? hasActiveFilters
                    ? 'Try switching regions to All regions, clearing filters, or checking another category. Only administrator-approved ACTIVE offers appear publicly.'
                    : 'Only reviewed, administrator-approved ACTIVE offers appear here. Imported candidate records remain internal until verified.'
                  : 'Configure public Supabase credentials to query published student offers.'}
              </p>
              {hasActiveFilters ? (
                <button type="button" onClick={resetFilters} className={styles.primaryActionBtn}>
                  Clear all filters
                </button>
              ) : (
                <a href="/offers/how-we-verify" className={styles.secondaryActionBtn}>
                  Learn how Studo verifies offers
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
