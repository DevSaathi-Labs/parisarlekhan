'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
import { buildCanonicalUrl } from '@/lib/seo.js';
import { OffersPagination } from '@/components/offers/offers-pagination.jsx';
import styles from '@/components/offers/offers-pages.module.css';

const PAGE_LIMIT = 24;

function parsePageParam(rawValue) {
  if (!rawValue) return 1;
  const parsed = Number.parseInt(String(rawValue), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return parsed;
}

const SORT_LABELS = Object.freeze({
  recently_checked: 'Recently checked',
  recently_added: 'Recently added',
  expiry_date: 'Expiring soon',
});

const ELIGIBILITY_OPTIONS = Object.freeze([
  { value: 'all', label: 'All eligibility modes' },
  { value: 'completely_free', label: 'Free / No payment method' },
  { value: 'institution', label: 'Institution-dependent access' },
  { value: 'college_email', label: 'College email required' },
  { value: 'document_upload', label: 'Document / ID upload' },
]);

const VERIFICATION_METHOD_LABELS = Object.freeze({
  sheerid: 'SheerID',
  unidays: 'UNiDAYS',
  student_beans: 'Student Beans',
  github_pack: 'GitHub Student Pack',
  college_email: 'College email',
  document_upload: 'Document / ID upload',
  institution_sso: 'Institution SSO',
  bank_kyc: 'Bank KYC',
});

function FilterFieldsGroup({
  idPrefix,
  country,
  category,
  offerType,
  eligibility,
  verification,
  categories,
  onCountryChange,
  onCategoryChange,
  onOfferTypeChange,
  onEligibilityChange,
  onVerificationChange,
}) {
  return (
    <div className={styles.filterFieldsStack}>
      <div className={styles.fieldGroup}>
        <label htmlFor={`${idPrefix}-country`} className={styles.fieldLabel}>
          Country
        </label>
        <div className={styles.selectWrap}>
          <select
            id={`${idPrefix}-country`}
            value={country}
            onChange={(e) => onCountryChange(e.target.value)}
            className={`${styles.selectInput} ${styles.selectControl} ${country !== 'IN' ? styles.selectControlActive : ''}`}
          >
            {OFFER_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
            <option value="ALL">All regions</option>
          </select>
          <Icon name="chevron-down" size={15} className={styles.selectChevron} aria-hidden="true" />
        </div>
      </div>

      <div className={styles.fieldGroup}>
        <label htmlFor={`${idPrefix}-category-select`} className={styles.fieldLabel}>
          Category
        </label>
        <div className={styles.selectWrap}>
          <select
            id={`${idPrefix}-category-select`}
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
            className={`${styles.selectInput} ${styles.selectControl} ${category !== 'all' ? styles.selectControlActive : ''}`}
          >
            <option value="all">All 15 categories</option>
            {categories.map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {cat.name} ({cat.active_offer_count ?? 0})
              </option>
            ))}
          </select>
          <Icon name="chevron-down" size={15} className={styles.selectChevron} aria-hidden="true" />
        </div>
      </div>

      <div className={styles.fieldGroup}>
        <label htmlFor={`${idPrefix}-type`} className={styles.fieldLabel}>
          Offer type
        </label>
        <div className={styles.selectWrap}>
          <select
            id={`${idPrefix}-type`}
            value={offerType}
            onChange={(e) => onOfferTypeChange(e.target.value)}
            className={`${styles.selectInput} ${styles.selectControl} ${offerType !== 'all' ? styles.selectControlActive : ''}`}
          >
            <option value="all">All offer types</option>
            {OFFER_TYPES.map((type) => (
              <option key={type} value={type}>
                {formatOfferType(type)}
              </option>
            ))}
          </select>
          <Icon name="chevron-down" size={15} className={styles.selectChevron} aria-hidden="true" />
        </div>
      </div>

      <div className={styles.fieldGroup}>
        <label htmlFor={`${idPrefix}-eligibility`} className={styles.fieldLabel}>
          Eligibility
        </label>
        <div className={styles.selectWrap}>
          <select
            id={`${idPrefix}-eligibility`}
            value={eligibility}
            onChange={(e) => onEligibilityChange(e.target.value)}
            className={`${styles.selectInput} ${styles.selectControl} ${eligibility !== 'all' ? styles.selectControlActive : ''}`}
          >
            {ELIGIBILITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <Icon name="chevron-down" size={15} className={styles.selectChevron} aria-hidden="true" />
        </div>
      </div>

      <div className={styles.fieldGroup}>
        <label htmlFor={`${idPrefix}-verify-method`} className={styles.fieldLabel}>
          Verification method
        </label>
        <div className={styles.selectWrap}>
          <select
            id={`${idPrefix}-verify-method`}
            value={verification}
            onChange={(e) => onVerificationChange(e.target.value)}
            className={`${styles.selectInput} ${styles.selectControl} ${verification !== 'all' ? styles.selectControlActive : ''}`}
          >
            <option value="all">Any verification method</option>
            {VERIFICATION_METHODS.map((method) => (
              <option key={method} value={method}>
                {VERIFICATION_METHOD_LABELS[method] || method}
              </option>
            ))}
          </select>
          <Icon name="chevron-down" size={15} className={styles.selectChevron} aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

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
  const initialCountry = searchParams?.get('country') || STUDO_BRAND.defaultCountry;
  const initialOfferType = searchParams?.get('offerType') || 'all';
  const initialEligibility = searchParams?.get('mode') || 'all';
  const initialVerification = searchParams?.get('verify') || 'all';
  const initialSort = OFFER_SORT_OPTIONS.includes(searchParams?.get('sort'))
    ? searchParams.get('sort')
    : 'recently_checked';
  const initialPage = parsePageParam(searchParams?.get('page'));

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(paramCategory);
  const [selectedCountry, setSelectedCountry] = useState(initialCountry);
  const [selectedOfferType, setSelectedOfferType] = useState(initialOfferType);
  const [selectedEligibility, setSelectedEligibility] = useState(initialEligibility);
  const [selectedVerification, setSelectedVerification] = useState(initialVerification);
  const [sortBy, setSortBy] = useState(initialSort);
  const [pageIndex, setPageIndex] = useState(initialPage - 1);
  const categoryRailRef = useRef(null);
  const resultsGridRef = useRef(null);
  const searchInputRef = useRef(null);
  const shouldFocusGridRef = useRef(false);
  const hasLoadedOnceRef = useRef(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);
  const filterPopoverRef = useRef(null);
  const searchExpanded = isSearchOpen || searchQuery.length > 0;
  const basePath = mode === 'category' ? '/offers/category' : '/offers/all';

  useEffect(() => {
    if (searchExpanded) {
      searchInputRef.current?.focus();
    }
  }, [searchExpanded]);

  useEffect(() => {
    if (!filterPopoverOpen) return undefined;
    const handlePointerDown = (event) => {
      if (filterPopoverRef.current && !filterPopoverRef.current.contains(event.target)) {
        setFilterPopoverOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setFilterPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [filterPopoverOpen]);

  const scrollCategoryRail = (delta) => {
    if (categoryRailRef.current && typeof categoryRailRef.current.scrollBy === 'function') {
      categoryRailRef.current.scrollBy({ left: delta, behavior: 'smooth' });
    }
  };

  // Mobile drawer state (buffered until Apply filters or cleared directly)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState({
    country: initialCountry,
    category: paramCategory,
    offerType: initialOfferType,
    eligibility: initialEligibility,
    verification: initialVerification,
  });

  const [categories, setCategories] = useState(
    STUDO_CATEGORIES.map((c) => ({ ...c, active_offer_count: 0 })),
  );
  const [offers, setOffers] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [configured, setConfigured] = useState(true);

  const buildOffersHref = useCallback(
    (targetPage = 1) => {
      const params = new URLSearchParams(
        typeof window !== 'undefined' ? window.location.search : searchParams?.toString() || '',
      );
      if (debouncedQuery.trim()) {
        params.set('q', debouncedQuery.trim());
      } else {
        params.delete('q');
      }
      if (mode === 'category') {
        if (selectedCategory !== 'all') params.set('slug', selectedCategory);
        else params.delete('slug');
        params.delete('category');
      } else {
        if (selectedCategory !== 'all') params.set('category', selectedCategory);
        else params.delete('category');
      }
      if (selectedCountry && selectedCountry !== STUDO_BRAND.defaultCountry) {
        params.set('country', selectedCountry);
      } else {
        params.delete('country');
      }
      if (selectedOfferType !== 'all') params.set('offerType', selectedOfferType);
      else params.delete('offerType');
      if (selectedEligibility !== 'all') params.set('mode', selectedEligibility);
      else params.delete('mode');
      if (selectedVerification !== 'all') params.set('verify', selectedVerification);
      else params.delete('verify');
      if (sortBy !== 'recently_checked') params.set('sort', sortBy);
      else params.delete('sort');

      if (targetPage > 1) {
        params.set('page', String(targetPage));
      } else {
        params.delete('page');
      }
      const qs = params.toString();
      return qs ? `${basePath}?${qs}` : basePath;
    },
    [
      basePath,
      debouncedQuery,
      mode,
      searchParams,
      selectedCategory,
      selectedCountry,
      selectedEligibility,
      selectedOfferType,
      selectedVerification,
      sortBy,
    ],
  );

  const syncPageUrl = useCallback(
    (targetPage, method = 'pushState') => {
      if (typeof window === 'undefined' || !window.history?.[method]) return;
      const nextUrl = buildOffersHref(targetPage);
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (nextUrl !== currentUrl) {
        window.history[method]({ page: targetPage }, '', nextUrl);
      }
    },
    [buildOffersHref],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery((prev) => {
        if (prev !== searchQuery) {
          setPageIndex(0);
          if (typeof window !== 'undefined' && window.history?.replaceState) {
            const params = new URLSearchParams(window.location.search);
            const trimmed = searchQuery.trim();
            if (trimmed) params.set('q', trimmed);
            else params.delete('q');
            params.delete('page');
            const qs = params.toString();
            const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
            window.history.replaceState(null, '', nextUrl);
          }
        }
        return searchQuery;
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Global "/" shortcut to focus search input when not typing in another field
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onGlobalKeyDown = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
      setIsSearchOpen(true);
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  useEffect(() => {
    const nextCat =
      mode === 'category'
        ? searchParams?.get('slug') || 'all'
        : searchParams?.get('category') || 'all';
    const nextQ = searchParams?.get('q') || '';
    const nextCountry = searchParams?.get('country');
    const nextPage = parsePageParam(searchParams?.get('page'));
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
    setPageIndex(nextPage - 1);
  }, [mode, searchParams]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setPageIndex(parsePageParam(params.get('page')) - 1);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (pageIndex === 0 && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.has('page')) {
        params.delete('page');
        const qs = params.toString();
        const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
        window.history.replaceState(null, '', nextUrl);
      }
    }
  }, [pageIndex]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const effectiveQuickFilter =
    selectedEligibility === 'completely_free' || selectedEligibility === 'institution'
      ? selectedEligibility
      : 'all';

  const effectiveVerificationMethod =
    selectedVerification !== 'all'
      ? selectedVerification
      : selectedEligibility === 'college_email' || selectedEligibility === 'document_upload'
        ? selectedEligibility
        : 'all';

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
            quickFilter: effectiveQuickFilter,
            verificationMethod: effectiveVerificationMethod,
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
      hasLoadedOnceRef.current = true;
    } catch {
      setError("Offers couldn't be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [
    injectedClient,
    selectedCategory,
    selectedCountry,
    selectedOfferType,
    effectiveQuickFilter,
    effectiveVerificationMethod,
    sortBy,
    debouncedQuery,
    pageIndex,
  ]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  // Studo URL hygiene: noindex,follow + base canonical for ?q= or filtered views;
  // self-canonical for page=2+, base canonical for page 1.
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const hasSearchOrFilter = Boolean(
      debouncedQuery.trim() ||
        params.has('q') ||
        params.has('country') ||
        params.has('offerType') ||
        params.has('eligibility') ||
        params.has('verification') ||
        (mode !== 'category' && params.has('category')),
    );

    const basePath = window.location.pathname || '/offers/all';
    const baseCanonical = buildCanonicalUrl(basePath);
    const targetCanonical =
      !hasSearchOrFilter && pageIndex >= 1
        ? `${baseCanonical}?page=${pageIndex + 1}`
        : baseCanonical;

    let canonicalEl = document.querySelector('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute('href', targetCanonical);

    let robotsEl = document.querySelector('meta[name="robots"]');
    if (!robotsEl) {
      robotsEl = document.createElement('meta');
      robotsEl.setAttribute('name', 'robots');
      document.head.appendChild(robotsEl);
    }
    robotsEl.setAttribute('content', hasSearchOrFilter ? 'noindex, follow' : 'index, follow');
  }, [
    debouncedQuery,
    pageIndex,
    mode,
    selectedCategory,
    selectedCountry,
    selectedEligibility,
    selectedOfferType,
    selectedVerification,
    sortBy,
  ]);

  const activeCategoryObj = useMemo(
    () => categories.find((c) => c.slug === selectedCategory) || null,
    [categories, selectedCategory],
  );

  const activeChips = useMemo(() => {
    const chips = [];
    if (searchQuery.trim()) {
      chips.push({
        key: 'search',
        label: `Search: "${searchQuery.trim()}"`,
        clear: () => {
          setSearchQuery('');
          setDebouncedQuery('');
          setPageIndex(0);
        },
      });
    }
    if (selectedCountry !== STUDO_BRAND.defaultCountry) {
      const countryLabel =
        selectedCountry === 'ALL'
          ? 'All regions'
          : OFFER_COUNTRIES.find((c) => c.code === selectedCountry)?.label || selectedCountry;
      chips.push({
        key: 'country',
        label: `Country: ${countryLabel}`,
        clear: () => {
          setSelectedCountry(STUDO_BRAND.defaultCountry);
          setPageIndex(0);
        },
      });
    }
    if (selectedCategory !== 'all') {
      chips.push({
        key: 'category',
        label: activeCategoryObj?.name || selectedCategory,
        clear: () => {
          setSelectedCategory('all');
          setPageIndex(0);
        },
      });
    }
    if (selectedOfferType !== 'all') {
      chips.push({
        key: 'offerType',
        label: formatOfferType(selectedOfferType),
        clear: () => {
          setSelectedOfferType('all');
          setPageIndex(0);
        },
      });
    }
    if (selectedEligibility !== 'all') {
      const optLabel =
        ELIGIBILITY_OPTIONS.find((o) => o.value === selectedEligibility)?.label ||
        selectedEligibility;
      chips.push({
        key: 'eligibility',
        label: optLabel,
        clear: () => {
          setSelectedEligibility('all');
          setPageIndex(0);
        },
      });
    }
    if (selectedVerification !== 'all') {
      chips.push({
        key: 'verification',
        label: VERIFICATION_METHOD_LABELS[selectedVerification] || selectedVerification,
        clear: () => {
          setSelectedVerification('all');
          setPageIndex(0);
        },
      });
    }
    return chips;
  }, [
    searchQuery,
    selectedCountry,
    selectedCategory,
    activeCategoryObj,
    selectedOfferType,
    selectedEligibility,
    selectedVerification,
  ]);

  const activeFilterCount = activeChips.length;
  const hasActiveFilters = activeFilterCount > 0;

  const resetFilters = () => {
    setSearchQuery('');
    setDebouncedQuery('');
    setSelectedCategory('all');
    setSelectedCountry(STUDO_BRAND.defaultCountry);
    setSelectedOfferType('all');
    setSelectedEligibility('all');
    setSelectedVerification('all');
    setSortBy('recently_checked');
    setPageIndex(0);
    setDraftFilters({
      country: STUDO_BRAND.defaultCountry,
      category: 'all',
      offerType: 'all',
      eligibility: 'all',
      verification: 'all',
    });
  };

  const openMobileDrawer = () => {
    setDraftFilters({
      country: selectedCountry,
      category: selectedCategory,
      offerType: selectedOfferType,
      eligibility: selectedEligibility,
      verification: selectedVerification,
    });
    setDrawerOpen(true);
  };

  const applyMobileFilters = () => {
    setSelectedCountry(draftFilters.country);
    setSelectedCategory(draftFilters.category);
    setSelectedOfferType(draftFilters.offerType);
    setSelectedEligibility(draftFilters.eligibility);
    setSelectedVerification(draftFilters.verification);
    setPageIndex(0);
    setDrawerOpen(false);
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const currentPage = pageIndex + 1;

  useEffect(() => {
    if (!loading && hasLoadedOnceRef.current && total > 0 && pageIndex + 1 > totalPages) {
      setPageIndex(totalPages - 1);
      syncPageUrl(totalPages, 'replaceState');
    }
  }, [loading, total, pageIndex, totalPages, syncPageUrl]);

  useEffect(() => {
    if (!loading && offers.length > 0 && shouldFocusGridRef.current && resultsGridRef.current) {
      shouldFocusGridRef.current = false;
      const reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      resultsGridRef.current.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
      if (typeof resultsGridRef.current.focus === 'function') {
        resultsGridRef.current.focus({ preventScroll: true });
      }
    }
  }, [loading, offers]);

  const handlePageChange = useCallback(
    (targetPage) => {
      const clamped = Math.min(Math.max(1, targetPage), totalPages);
      shouldFocusGridRef.current = true;
      setPageIndex(clamped - 1);
      syncPageUrl(clamped, 'pushState');
    },
    [totalPages, syncPageUrl],
  );

  // Empty state resolution following exact Phase 10 messaging
  const getEmptyStateInfo = () => {
    if (!configured) {
      return {
        title: 'Live offers catalog not yet connected',
        body: 'Connect public Supabase credentials to query published student offers.',
        actionLabel: 'How sources are verified',
        actionHref: '/offers/how-we-verify',
      };
    }
    if (searchQuery.trim()) {
      return {
        title: 'No offers match your search.',
        body: 'Try another tool name, provider, or clear the active search query.',
        onAction: () => {
          setSearchQuery('');
          setDebouncedQuery('');
          setPageIndex(0);
        },
        actionLabel: 'Clear search',
      };
    }
    if (selectedCategory !== 'all') {
      return {
        title: 'No active offers in this category yet.',
        body: 'Published offers for this category will appear once checked against official sources.',
        onAction: () => {
          setSelectedCategory('all');
          setPageIndex(0);
        },
        actionLabel: 'View all categories',
      };
    }
    if (selectedCountry !== 'ALL') {
      return {
        title: 'No offers found for the selected country.',
        body: 'Try switching regions to All regions or clearing your active filters.',
        onAction: () => {
          setSelectedCountry('ALL');
          setPageIndex(0);
        },
        actionLabel: 'Show all regions',
      };
    }
    return {
      title: 'No offers match your search.',
      body: 'Adjust your active filters or clear them to browse all published offers.',
      onAction: resetFilters,
      actionLabel: 'Clear all filters',
    };
  };

  const headingTitle =
    mode === 'category' && activeCategoryObj
      ? activeCategoryObj.name
      : 'Studo where students find offers worth claiming.';
  const headingSubtitle =
    mode === 'category' && activeCategoryObj?.description
      ? activeCategoryObj.description
      : null;

  return (
    <div className={styles.pageWrap}>
      {/* Compact Header, Search & Scrollable Category Rail */}
      <section className={styles.heroBand}>
        <div className={styles.container}>
          <div className={styles.heroHeaderGrid}>
            <div className={styles.heroCopyCol}>
              <h1 className={styles.pageTitle}>{headingTitle}</h1>
              {headingSubtitle && (
                <p className={styles.pageSubtitle}>{headingSubtitle}</p>
              )}
            </div>

            <div className={styles.heroSearchCol}>
              <div className={styles.heroActionsRow}>
                {searchExpanded ? (
                  <form
                    className={styles.searchBarForm}
                    role="search"
                    aria-label="Search offers"
                    onSubmit={(e) => {
                      e.preventDefault();
                      setDebouncedQuery(searchQuery);
                      setPageIndex(0);
                      if (typeof window !== 'undefined' && window.history?.replaceState) {
                        const params = new URLSearchParams(window.location.search);
                        const trimmed = searchQuery.trim();
                        if (trimmed) params.set('q', trimmed);
                        else params.delete('q');
                        params.delete('page');
                        const qs = params.toString();
                        const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
                        window.history.replaceState(null, '', nextUrl);
                      }
                    }}
                  >
                    <div className={styles.searchFieldWrap}>
                      <label htmlFor="offers-search" className={styles.srOnly}>
                        Search offers
                      </label>
                      <Icon name="search" size={16} className={styles.searchIcon} aria-hidden="true" />
                      <input
                        ref={searchInputRef}
                        id="offers-search"
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onBlur={() => {
                          if (searchQuery.trim() === '') {
                            setIsSearchOpen(false);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            setSearchQuery('');
                            setDebouncedQuery('');
                            setPageIndex(0);
                            setIsSearchOpen(false);
                            if (typeof window !== 'undefined' && window.history?.replaceState) {
                              const params = new URLSearchParams(window.location.search);
                              params.delete('q');
                              params.delete('page');
                              const qs = params.toString();
                              const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
                              window.history.replaceState(null, '', nextUrl);
                            }
                          }
                        }}
                        placeholder="Search offers or companies..."
                        aria-controls="offers-results-grid"
                        className={styles.textInput}
                      />
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setSearchQuery('');
                          setDebouncedQuery('');
                          setPageIndex(0);
                          setIsSearchOpen(false);
                          if (typeof window !== 'undefined' && window.history?.replaceState) {
                            const params = new URLSearchParams(window.location.search);
                            params.delete('q');
                            params.delete('page');
                            const qs = params.toString();
                            const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
                            window.history.replaceState(null, '', nextUrl);
                          }
                        }}
                        aria-label="Close search"
                        className={styles.clearSearchBtn}
                      >
                        <Icon name="close" size={16} />
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    className={styles.searchIconBtn}
                    onClick={() => {
                      setFilterPopoverOpen(false);
                      setIsSearchOpen(true);
                    }}
                    aria-label="Search offers"
                    aria-expanded="false"
                    title="Search offers"
                  >
                    <Icon name="search" size={18} aria-hidden="true" />
                  </button>
                )}

                <div className={styles.filterPopoverAnchor} ref={filterPopoverRef}>
                  <button
                    type="button"
                    className={`${styles.filterToggleBtn} ${filterPopoverOpen || activeFilterCount > 0 ? styles.filterToggleBtnActive : ''}`}
                    aria-expanded={filterPopoverOpen}
                    aria-controls="offers-filter-popover"
                    onClick={() => setFilterPopoverOpen((prev) => !prev)}
                  >
                    <Icon name="sliders-horizontal" size={16} aria-hidden="true" />
                    <span>Filters</span>
                    {activeFilterCount > 0 && (
                      <span className={styles.filterBadgeCount}>{activeFilterCount}</span>
                    )}
                  </button>

                  <div
                    id="offers-filter-popover"
                    className={styles.filterPopover}
                    role="region"
                    aria-label="Offer filters"
                    hidden={!filterPopoverOpen}
                  >
                    <div className={styles.sidebarHeader}>
                      <div className={styles.sidebarTitleGroup}>
                        <h2 className={styles.sidebarTitle}>Filters</h2>
                        {activeFilterCount > 0 && (
                          <span className={styles.sidebarActiveBadge}>{activeFilterCount}</span>
                        )}
                      </div>
                      {hasActiveFilters && (
                        <button type="button" onClick={resetFilters} className={styles.textClearBtn}>
                          Reset
                        </button>
                      )}
                    </div>

                    <FilterFieldsGroup
                      idPrefix="offers"
                      country={selectedCountry}
                      category={selectedCategory}
                      offerType={selectedOfferType}
                      eligibility={selectedEligibility}
                      verification={selectedVerification}
                      categories={categories}
                      onCountryChange={(val) => {
                        setSelectedCountry(val);
                        setPageIndex(0);
                      }}
                      onCategoryChange={(val) => {
                        setSelectedCategory(val);
                        setPageIndex(0);
                      }}
                      onOfferTypeChange={(val) => {
                        setSelectedOfferType(val);
                        setPageIndex(0);
                      }}
                      onEligibilityChange={(val) => {
                        setSelectedEligibility(val);
                        setPageIndex(0);
                      }}
                      onVerificationChange={(val) => {
                        setSelectedVerification(val);
                        setPageIndex(0);
                      }}
                    />

                    <div className={styles.filterPopoverFooter}>
                      <button
                        type="button"
                        className={styles.filterDoneBtn}
                        onClick={() => setFilterPopoverOpen(false)}
                      >
                        Done
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Smooth Horizontal Category Rail (zero visible native scrollbar) */}
          <div className={styles.categoryRailWrap}>
            <button
              type="button"
              className={styles.railScrollBtn}
              aria-label="Scroll categories left"
              onClick={() => scrollCategoryRail(-260)}
            >
              <Icon name="chevron-left" size={16} />
            </button>

            <div
              ref={categoryRailRef}
              className={styles.categoryStrip}
              role="group"
              aria-label="Filter by category"
            >
              <button
                type="button"
                aria-pressed={selectedCategory === 'all'}
                onClick={() => {
                  setSelectedCategory('all');
                  setPageIndex(0);
                }}
                className={`${styles.categoryStripItem} ${
                  selectedCategory === 'all' ? styles.categoryStripItemActive : ''
                }`}
              >
                <span>All categories</span>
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
                  className={`${styles.categoryStripItem} ${
                    selectedCategory === cat.slug ? styles.categoryStripItemActive : ''
                  }`}
                >
                  <span>{cat.name}</span>
                  <span className={styles.stripCount}>{cat.active_offer_count ?? 0}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              className={styles.railScrollBtn}
              aria-label="Scroll categories right"
              onClick={() => scrollCategoryRail(260)}
            >
              <Icon name="chevron-right" size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* Main Two-Column Discovery Workspace */}
      <div className={styles.contentBand}>
        <div className={styles.container}>
          <div className={styles.directoryLayout}>
            {/* Results Toolbar + Full-Width Cards Grid */}
            <div className={styles.resultsColumn}>
              <div className={styles.resultsToolbar}>
                <div className={styles.toolbarTopRow}>
                  <span className={styles.resultsCountText} aria-live="polite">
                    {loading
                      ? 'Loading offers...'
                      : `${total} ${total === 1 ? 'offer' : 'offers'}${
                          debouncedQuery.trim() ? ` for "${debouncedQuery.trim()}"` : ''
                        }`}
                  </span>

                  <div className={styles.toolbarControlsRow}>
                    <button
                      type="button"
                      className={styles.mobileFilterBtn}
                      onClick={openMobileDrawer}
                      aria-expanded={drawerOpen}
                      aria-controls="mobile-filter-drawer"
                    >
                      <span>Filters</span>
                      {activeFilterCount > 0 && (
                        <span className={styles.filterBadgeCount}>{activeFilterCount}</span>
                      )}
                    </button>

                    <div className={styles.sortWrap}>
                      <label htmlFor="offers-sort" className={styles.sortLabel}>
                        Sort
                      </label>
                      <div className={styles.selectWrap}>
                        <select
                          id="offers-sort"
                          value={sortBy}
                          onChange={(e) => {
                            setSortBy(e.target.value);
                            setPageIndex(0);
                          }}
                          className={`${styles.selectInput} ${styles.sortSelect}`}
                        >
                          {OFFER_SORT_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {SORT_LABELS[opt] || opt}
                            </option>
                          ))}
                        </select>
                        <Icon name="chevron-down" size={14} className={styles.selectChevron} aria-hidden="true" />
                      </div>
                    </div>
                  </div>
                </div>

                {activeChips.length > 0 && (
                  <div className={styles.activeChipsRow}>
                    {activeChips.map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={chip.clear}
                        className={styles.filterChip}
                        aria-label={`Remove filter ${chip.label}`}
                      >
                        <span>{chip.label}</span>
                        <span aria-hidden="true">&times;</span>
                      </button>
                    ))}
                    <button type="button" onClick={resetFilters} className={styles.textClearBtn}>
                      Clear all filters
                    </button>
                  </div>
                )}
              </div>

              {loading && (
                <div className={styles.skeletonGrid} aria-label="Loading offers">
                  {[0, 1, 2].map((idx) => (
                    <div key={idx} className={styles.skeletonCard}>
                      <div className={styles.skeletonBand} />
                      <div className={styles.skeletonBody}>
                        <div className={styles.skeletonLine} style={{ width: '70%' }} />
                        <div className={styles.skeletonLine} style={{ width: '92%' }} />
                        <div className={styles.skeletonLine} style={{ width: '55%' }} />
                      </div>
                      <div className={styles.skeletonFooter} />
                    </div>
                  ))}
                </div>
              )}

              {error && !loading && (
                <StatusAlert
                  type="error"
                  title="Unable to load offers"
                  message={error}
                  reportHref="/offers/report"
                  action={
                    <button type="button" className={styles.secondaryActionBtn} onClick={loadDirectory}>
                      Try again
                    </button>
                  }
                />
              )}

              {!loading && !error && offers.length > 0 && (
                <>
                  <div
                    ref={resultsGridRef}
                    tabIndex={-1}
                    id="offers-results-grid"
                    className={`${styles.offersGrid} ${styles.resultsGridAnchor}`}
                  >
                    {offers.map((offer) => (
                      <OfferCard key={offer.id} offer={offer} />
                    ))}
                  </div>

                  <OffersPagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    buildHref={buildOffersHref}
                    onPageChange={handlePageChange}
                  />
                </>
              )}

              {!loading && !error && offers.length === 0 && (() => {
                if (debouncedQuery.trim()) {
                  return (
                    <div className={styles.emptySearchPlain} role="status">
                      <p className={styles.emptySearchText}>
                        No offers match &ldquo;{debouncedQuery.trim()}&rdquo;.
                      </p>
                      <button
                        type="button"
                        className={styles.textClearBtn}
                        onClick={() => {
                          setSearchQuery('');
                          setDebouncedQuery('');
                          setPageIndex(0);
                          if (typeof window !== 'undefined' && window.history?.replaceState) {
                            const params = new URLSearchParams(window.location.search);
                            params.delete('q');
                            params.delete('page');
                            const qs = params.toString();
                            const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
                            window.history.replaceState(null, '', nextUrl);
                          }
                          searchInputRef.current?.focus();
                        }}
                      >
                        Clear search
                      </button>
                    </div>
                  );
                }
                const empty = getEmptyStateInfo();
                return (
                  <div className={styles.statePanel} role="status">
                    <h2 className={styles.stateTitle}>{empty.title}</h2>
                    <p className={styles.stateBody}>{empty.body}</p>
                    {empty.onAction ? (
                      <button
                        type="button"
                        onClick={empty.onAction}
                        className={styles.primaryActionBtn}
                      >
                        {empty.actionLabel}
                      </button>
                    ) : (
                      <a href={empty.actionHref} className={styles.secondaryActionBtn}>
                        {empty.actionLabel}
                      </a>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Slide-Over Filter Drawer */}
      {drawerOpen && (
        <div
          id="mobile-filter-drawer"
          className={styles.drawerBackdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-filter-title"
        >
          <div className={styles.drawerPanel}>
            <div className={styles.drawerHeader}>
              <h2 id="mobile-filter-title" className={styles.drawerTitle}>
                Filter offers
              </h2>
              <button
                type="button"
                className={styles.drawerCloseBtn}
                onClick={() => setDrawerOpen(false)}
                aria-label="Close filters"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className={styles.drawerBody}>
              <FilterFieldsGroup
                idPrefix="mobile-offers"
                country={draftFilters.country}
                category={draftFilters.category}
                offerType={draftFilters.offerType}
                eligibility={draftFilters.eligibility}
                verification={draftFilters.verification}
                categories={categories}
                onCountryChange={(country) => setDraftFilters((prev) => ({ ...prev, country }))}
                onCategoryChange={(category) => setDraftFilters((prev) => ({ ...prev, category }))}
                onOfferTypeChange={(offerType) =>
                  setDraftFilters((prev) => ({ ...prev, offerType }))
                }
                onEligibilityChange={(eligibility) =>
                  setDraftFilters((prev) => ({ ...prev, eligibility }))
                }
                onVerificationChange={(verification) =>
                  setDraftFilters((prev) => ({ ...prev, verification }))
                }
              />
            </div>

            <div className={styles.drawerFooter}>
              <button
                type="button"
                className={styles.secondaryActionBtn}
                onClick={() => {
                  resetFilters();
                  setDrawerOpen(false);
                }}
              >
                Clear all filters
              </button>
              <button
                type="button"
                className={styles.primaryActionBtn}
                onClick={applyMobileFilters}
              >
                Apply filters
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
