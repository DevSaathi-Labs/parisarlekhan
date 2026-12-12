'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/common/icon.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { STUDO_BRAND, STUDO_CATEGORIES } from '@/config/offers.js';
import { isSupabaseConfigured } from '@/lib/supabase/client.js';
import { listPublicCategories, listPublicOffers } from '@/lib/offers/repository.js';
import { OfferCard } from '@/components/offers/offer-card.jsx';
import styles from '@/components/offers/offers-pages.module.css';

export function OffersHomeClient({ injectedClient = null }) {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [categories, setCategories] = useState(
    STUDO_CATEGORIES.map((c) => ({ ...c, active_offer_count: 0 })),
  );
  const [featuredOffers, setFeaturedOffers] = useState([]);
  const [recentOffers, setRecentOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [configured, setConfigured] = useState(true);

  const loadOverview = useCallback(async () => {
    const canQuery = Boolean(injectedClient) || isSupabaseConfigured();
    if (!canQuery) {
      setConfigured(false);
      setCategories(
        STUDO_CATEGORIES.map((c) => ({ ...c, active_offer_count: 0 })),
      );
      setLoading(false);
      return;
    }

    setConfigured(true);
    setLoading(true);
    setError(null);

    try {
      const [catData, featuredData, recentData] = await Promise.all([
        listPublicCategories(injectedClient),
        listPublicOffers({ countryCode: 'IN', isFeatured: true, limit: 3 }, injectedClient),
        listPublicOffers({ countryCode: 'IN', sortBy: 'recently_checked', limit: 6 }, injectedClient),
      ]);

      // Merge live real counts with canonical 15 categories; never expose draft candidate totals
      const bySlug = new Map((catData || []).map((c) => [c.slug, c]));
      const mergedCategories = STUDO_CATEGORIES.map((canon) => {
        const live = bySlug.get(canon.slug);
        return live
          ? { ...canon, ...live, active_offer_count: Number(live.active_offer_count || 0) }
          : { ...canon, active_offer_count: 0 };
      });

      setCategories(mergedCategories);
      setFeaturedOffers(featuredData.items || []);
      setRecentOffers(recentData.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load offers right now.');
    } finally {
      setLoading(false);
    }
  }, [injectedClient]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const popularCategories = useMemo(
    () =>
      categories
        .filter((c) => Number(c.active_offer_count || 0) > 0)
        .sort((a, b) => Number(b.active_offer_count) - Number(a.active_offer_count))
        .slice(0, 6),
    [categories],
  );

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const q = searchTerm.trim();
    router.push(q ? `/offers/all?q=${encodeURIComponent(q)}&country=IN` : '/offers/all?country=IN');
  };

  return (
    <div className={styles.pageWrap}>
      <section className={styles.heroBand}>
        <div className={styles.container}>
          <span className={styles.eyebrow}>
            DEVSAATHI LABS · <span className={styles.brandCase}>{STUDO_BRAND.name}</span>
          </span>
          <h1 className={styles.pageTitle}>{STUDO_BRAND.tagline}</h1>
          <p className={styles.pageSubtitle}>{STUDO_BRAND.description}</p>

          <form onSubmit={handleSearchSubmit} className={styles.heroSearchForm} role="search">
            <div className={styles.searchFieldWrap}>
              <Icon name="search" size={18} className={styles.searchIcon} />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by provider, offer, or description (India default)..."
                aria-label="Search Studo student offers"
                className={styles.textInput}
              />
            </div>
            <button type="submit" className={styles.primaryActionBtn}>
              Search India offers
            </button>
          </form>

          <div className={styles.heroQuickLinks}>
            <a href="/offers/all?country=IN" className={styles.inlineTextLink}>
              Browse India offers &rarr;
            </a>
            <a href="/offers/all?country=ALL" className={styles.inlineTextLink}>
              All regions
            </a>
            <a href="/offers/how-we-verify" className={styles.inlineTextLink}>
              How sources are checked
            </a>
            <a href="/offers/report" className={styles.inlineTextLink}>
              Report an issue
            </a>
          </div>

          <p className={styles.disclaimerNote}>
            Studo is a student offer discovery platform by DevSaathi Labs. It does not issue
            discounts, redeem offers on behalf of students, independently verify student identity,
            or guarantee provider approval — providers handle student verification and redemption
            on their official websites without requiring a Studo account.
          </p>
        </div>
      </section>

      <div className={styles.contentBand}>
        <div className={styles.container}>
          {popularCategories.length > 0 && (
            <section aria-labelledby="popular-categories-heading" style={{ marginBottom: '2.5rem' }}>
              <div className={styles.sectionHeaderRow}>
                <div>
                  <h2 id="popular-categories-heading" className={styles.sectionHeading}>
                    Popular categories
                  </h2>
                  <p className={styles.sectionSubtext}>
                    Categories currently carrying the most active verified offers.
                  </p>
                </div>
              </div>
              <div className={styles.categoriesGrid}>
                {popularCategories.map((cat) => (
                  <a
                    key={`popular-${cat.slug}`}
                    href={`/offers/category?slug=${encodeURIComponent(cat.slug)}`}
                    className={styles.categoryCard}
                  >
                    <h3 className={styles.categoryCardTitle}>{cat.name}</h3>
                    <p className={styles.categoryCardDesc}>{cat.description}</p>
                    <div className={styles.categoryMetaRow}>
                      <span className={styles.categoryCount}>
                        {cat.active_offer_count} active{' '}
                        {cat.active_offer_count === 1 ? 'offer' : 'offers'}
                      </span>
                      <span className={styles.categoryCardAction}>Explore &rarr;</span>
                    </div>
                  </a>
                ))}
              </div>
            </section>
          )}

          {featuredOffers.length > 0 && (
            <section aria-labelledby="featured-offers-heading" style={{ marginBottom: '2.75rem' }}>
              <div className={styles.sectionHeaderRow}>
                <div>
                  <h2 id="featured-offers-heading" className={styles.sectionHeading}>
                    Featured active offers (India)
                  </h2>
                  <p className={styles.sectionSubtext}>
                    Reviewed official student benefits currently claimable in India.
                  </p>
                </div>
              </div>
              <div className={styles.offersGrid}>
                {featuredOffers.map((offer) => (
                  <OfferCard key={`feat-${offer.id}`} offer={offer} />
                ))}
              </div>
            </section>
          )}

          {/* 15 Categories Grid */}
          <section aria-labelledby="offers-categories-heading">
            <div className={styles.sectionHeaderRow}>
              <div>
                <h2 id="offers-categories-heading" className={styles.sectionHeading}>
                  Browse all 15 categories
                </h2>
                <p className={styles.sectionSubtext}>
                  Counts reflect only administrator-approved active published offers (draft candidates excluded).
                </p>
              </div>
              <a href="/offers/category" className={styles.secondaryActionBtn}>
                Category filter view
              </a>
            </div>

            {categories.length > 0 && (
              <div className={styles.categoriesGrid}>
                {categories.map((cat) => {
                  const count = Number(cat.active_offer_count || 0);
                  return (
                    <a
                      key={cat.slug}
                      href={`/offers/category?slug=${encodeURIComponent(cat.slug)}`}
                      className={styles.categoryCard}
                    >
                      <h3 className={styles.categoryCardTitle}>{cat.name}</h3>
                      {cat.description && (
                        <p className={styles.categoryCardDesc}>{cat.description}</p>
                      )}
                      <div className={styles.categoryMetaRow}>
                        <span className={styles.categoryCount}>
                          {count === 0
                            ? '0 active offers'
                            : `${count} active ${count === 1 ? 'offer' : 'offers'}`}
                        </span>
                        <span className={styles.categoryCardAction}>View category &rarr;</span>
                      </div>
                    </a>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recently Checked Active Offers Section */}
          <section aria-labelledby="recent-offers-heading">
            <div className={styles.sectionHeaderRow}>
              <div>
                <h2 id="recent-offers-heading" className={styles.sectionHeading}>
                  Recently checked offers
                </h2>
                <p className={styles.sectionSubtext}>
                  Only ACTIVE offers approved for publication with official sources and documented renewal rules appear here.
                </p>
              </div>
              <a href="/offers/all" className={styles.secondaryActionBtn}>
                All offers directory &rarr;
              </a>
            </div>

            {loading && (
              <div className={styles.skeletonGrid} aria-label="Loading student offers">
                <div className={styles.skeletonCard} />
                <div className={styles.skeletonCard} />
                <div className={styles.skeletonCard} />
              </div>
            )}

            {error && !loading && (
              <StatusAlert
                type="error"
                title="Unable to load offers"
                message={error}
                reportHref="/offers/report"
                action={
                  <button type="button" className={styles.secondaryActionBtn} onClick={loadOverview}>
                    Try again
                  </button>
                }
              />
            )}

            {!loading && !error && recentOffers.length > 0 && (
              <div className={styles.offersGrid}>
                {recentOffers.map((offer) => (
                  <OfferCard key={offer.id} offer={offer} />
                ))}
              </div>
            )}

            {!loading && !error && recentOffers.length === 0 && (
              <div className={styles.statePanel} role="status">
                <h3 className={styles.stateTitle}>
                  {configured
                    ? 'No active published student offers yet'
                    : 'Catalog awaiting live database connection'}
                </h3>
                <p className={styles.stateBody}>
                  {configured
                    ? 'Candidate provider offers stay internal (Draft / Source Checked) until administrators verify India eligibility, expiry rules, and payment terms and approve publication.'
                    : 'We never display unverified sample counts or mock discounts. Connect NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to serve approved active records.'}
                </p>
                <a href="/offers/how-we-verify" className={styles.secondaryActionBtn}>
                  Read how we check sources
                </a>
              </div>
            )}
          </section>

          {/* Small Trust Explanation */}
          <section className={styles.trustStrip} aria-labelledby="studo-trust-heading">
            <h2 id="studo-trust-heading" className={styles.infoHeading}>
              How Studo checks sources before listing
            </h2>
            <p className={styles.sectionSubtext}>
              Every active listing links directly to an official provider page or authorised
              verification partner (such as GitHub Education, SheerID, or UNiDAYS). Credit offers,
              card-required free trials, and general free plans are labeled separately so you never
              hit surprise renewals, and overdue or changed offers lose their active listing until
              re-reviewed.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
