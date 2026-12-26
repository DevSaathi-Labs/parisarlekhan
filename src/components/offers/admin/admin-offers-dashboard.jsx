'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  OFFER_PUBLICATION_STATUSES,
  OFFER_VERIFICATION_STATUSES,
  REVIEW_STATUSES,
} from '@/config/offers.js';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { OfferStatusBadge } from '@/components/offers/offer-status-badge.jsx';
import {
  formatAvailabilityStatus,
  formatDisplayDate,
  formatReviewStatus,
} from '@/lib/offers/formatters.js';
import { canPublishOffer } from '@/lib/offers/validators.js';
import {
  adminListAuditLogs,
  adminListOffers,
  adminListReports,
  adminSetOfferPublicationStatus,
  adminTriggerScheduledRecheck,
  listPublicBrands,
  listPublicCategories,
} from '@/lib/offers/repository.js';
import { AdminAuthGate } from './admin-auth-gate.jsx';
import { AdminOfferForm } from './admin-offer-form.jsx';
import { AdminVerificationPanel } from './admin-verification-panel.jsx';
import { AdminTaxonomyPanel } from './admin-taxonomy-panel.jsx';
import { AdminReportsPanel } from './admin-reports-panel.jsx';
import styles from './admin-offers.module.css';

function isReviewDue(offer, now = new Date()) {
  if (!offer?.next_review_at) return false;
  const dueMs = new Date(offer.next_review_at).getTime();
  return !Number.isNaN(dueMs) && dueMs <= now.getTime();
}

function DashboardWorkspace({ adminSession, userEmail, onSignOut, supabase }) {
  const [activeTab, setActiveTab] = useState('offers');
  const [offers, setOffers] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [reports, setReports] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [sourceCounts, setSourceCounts] = useState({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busyOfferId, setBusyOfferId] = useState('');
  const [recheckingDue, setRecheckingDue] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [pubFilter, setPubFilter] = useState('all');
  const [verifFilter, setVerifFilter] = useState('all');
  const [reviewFilter, setReviewFilter] = useState('all');
  const [dueOnly, setDueOnly] = useState(false);

  // Active editor / verification drawer panels
  const [editingOffer, setEditingOffer] = useState(null);
  const [verifyingOffer, setVerifyingOffer] = useState(null);

  const loadWorkspaceData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [offerList, brandList, categoryList, reportList, logList, sourcesRes] = await Promise.all([
        adminListOffers({}, supabase),
        listPublicBrands(supabase),
        listPublicCategories(supabase),
        adminListReports(undefined, supabase),
        adminListAuditLogs(30, supabase),
        supabase.from('offer_sources').select('offer_id'),
      ]);

      const counts = {};
      for (const row of sourcesRes?.data || []) {
        if (row.offer_id) {
          counts[row.offer_id] = (counts[row.offer_id] || 0) + 1;
        }
      }

      setOffers(offerList || []);
      setBrands(brandList || []);
      setCategories(categoryList || []);
      setReports(reportList || []);
      setAuditLogs(logList || []);
      setSourceCounts(counts);
    } catch (err) {
      setError(err?.message || 'Failed to load administrative workspace.');
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  const filteredOffers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return offers.filter((offer) => {
      if (pubFilter !== 'all' && offer.publication_status !== pubFilter) return false;
      if (verifFilter !== 'all' && offer.verification_status !== verifFilter) return false;
      if (reviewFilter !== 'all' && (offer.review_status || 'DRAFT') !== reviewFilter) return false;
      if (dueOnly && !isReviewDue(offer)) return false;
      if (q) {
        const matchesName = offer.name?.toLowerCase().includes(q);
        const matchesBrand = (offer.provider_name || offer.brands?.name)?.toLowerCase().includes(q);
        const matchesSlug = offer.slug?.toLowerCase().includes(q);
        if (!matchesName && !matchesBrand && !matchesSlug) return false;
      }
      return true;
    });
  }, [offers, pubFilter, verifFilter, reviewFilter, dueOnly, searchQuery]);

  const handlePublicationChange = async (offer, nextPubStatus) => {
    setBusyOfferId(offer.id);
    setError(null);
    setNotice(null);

    try {
      await adminSetOfferPublicationStatus(offer.id, nextPubStatus, supabase);
      setNotice(`Updated "${offer.name}" publication status to ${nextPubStatus}.`);
      await loadWorkspaceData();
    } catch (err) {
      setError(err?.message || `Unable to set publication status to ${nextPubStatus}.`);
    } finally {
      setBusyOfferId('');
    }
  };

  const handleRunDueRechecks = async () => {
    setRecheckingDue(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminTriggerScheduledRecheck(null, supabase);
      setNotice(
        `Scheduled recheck finished: processed ${res?.processed ?? 0} due offer(s). Any drifted, broken, or gated sources were flagged for human review.`,
      );
      await loadWorkspaceData();
    } catch (err) {
      setError(err?.message || 'Unable to run scheduled recheck batch.');
    } finally {
      setRecheckingDue(false);
    }
  };

  const openNewOffer = () => {
    setEditingOffer(null);
    setVerifyingOffer(null);
    setActiveTab('create');
  };

  const openEditOffer = (offer) => {
    setVerifyingOffer(null);
    setEditingOffer(offer);
    setActiveTab('edit');
  };

  const openVerifyOffer = (offer) => {
    setEditingOffer(null);
    setVerifyingOffer(offer);
    setActiveTab('verify');
  };

  const openReportsCount = reports.filter(
    (r) => r.triage_status === 'open' || r.triage_status === 'in_review',
  ).length;

  return (
    <div className={styles.pageWrap}>
      <div className={styles.container}>
        <header className={styles.headerBar}>
          <div>
            <p className={styles.eyebrow}>
              DEVSAATHI LABS · <span style={{ textTransform: 'none' }}>Studo</span> ADMIN
            </p>
            <h1 className={styles.title}>Studo Offer Review Console</h1>
            <p className={styles.subtitle}>
              Review official provider sources, enforce cost &amp; expiry rules, manage India availability, and control ACTIVE publication.
            </p>
          </div>
          <div className={styles.accountBox}>
            <span className={styles.roleChip}>
              {adminSession?.role || 'admin'} · {userEmail}
            </span>
            <button type="button" onClick={onSignOut} className={styles.secondaryBtn}>
              Sign out
            </button>
          </div>
        </header>

        <nav className={styles.tabsRow} aria-label="Admin workspace sections">
          <button
            type="button"
            className={`${styles.tabBtn} ${activeTab === 'offers' ? styles.tabBtnActive : ''}`}
            onClick={() => setActiveTab('offers')}
          >
            Offers ({offers.length})
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${activeTab === 'create' ? styles.tabBtnActive : ''}`}
            onClick={openNewOffer}
          >
            + Create Offer
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${activeTab === 'taxonomy' ? styles.tabBtnActive : ''}`}
            onClick={() => setActiveTab('taxonomy')}
          >
            Brands & Categories
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${activeTab === 'reports' ? styles.tabBtnActive : ''}`}
            onClick={() => setActiveTab('reports')}
          >
            Reports & Audit Logs ({openReportsCount} open)
          </button>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={handleRunDueRechecks}
            disabled={recheckingDue}
          >
            {recheckingDue ? 'Checking due offers...' : 'Run due rechecks'}
          </button>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={loadWorkspaceData}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </nav>

        {error && <StatusAlert type="error" message={error} reportHref={null} />}
        {notice && <StatusAlert type="info" message={notice} />}

        {activeTab === 'offers' && (
          <section className={styles.panelCard}>
            <h2 className={styles.panelHeading}>Offer Inventory & Verification Status</h2>
            <div className={styles.formGrid} style={{ marginBottom: '18px' }}>
              <div className={styles.fieldGroup}>
                <label htmlFor="admin-filter-search" className={styles.fieldLabel}>
                  Search offer or brand
                </label>
                <input
                  id="admin-filter-search"
                  className={styles.input}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by offer name, brand, or slug"
                />
              </div>
              <div className={styles.fieldGroup}>
                <label htmlFor="admin-filter-pub" className={styles.fieldLabel}>
                  Publication
                </label>
                <select
                  id="admin-filter-pub"
                  className={styles.select}
                  value={pubFilter}
                  onChange={(e) => setPubFilter(e.target.value)}
                >
                  <option value="all">All publication states</option>
                  {OFFER_PUBLICATION_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.fieldGroup}>
                <label htmlFor="admin-filter-verif" className={styles.fieldLabel}>
                  Verification
                </label>
                <select
                  id="admin-filter-verif"
                  className={styles.select}
                  value={verifFilter}
                  onChange={(e) => setVerifFilter(e.target.value)}
                >
                  <option value="all">All verification states</option>
                  {OFFER_VERIFICATION_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.fieldGroup}>
                <label htmlFor="admin-filter-review" className={styles.fieldLabel}>
                  Studo review status
                </label>
                <select
                  id="admin-filter-review"
                  className={styles.select}
                  value={reviewFilter}
                  onChange={(e) => setReviewFilter(e.target.value)}
                >
                  <option value="all">All review statuses</option>
                  {REVIEW_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {formatReviewStatus(status)} ({status})
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>Review schedule</span>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', minHeight: '40px', fontSize: '0.88rem' }}>
                  <input
                    type="checkbox"
                    checked={dueOnly}
                    onChange={(e) => setDueOnly(e.target.checked)}
                  />
                  Due / overdue review only
                </label>
              </div>
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Offer & Brand</th>
                    <th>Verification</th>
                    <th>Publication</th>
                    <th>Review Due</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && offers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className={styles.mutedText}>
                        Loading offers...
                      </td>
                    </tr>
                  ) : filteredOffers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className={styles.mutedText}>
                        No offers match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredOffers.map((offer) => {
                      const publishCheck = canPublishOffer(offer, sourceCounts[offer.id] || 0);
                      const due = isReviewDue(offer);
                      const isBusy = busyOfferId === offer.id;

                      return (
                        <tr key={offer.id}>
                          <td>
                            <strong>{offer.name}</strong>
                            <div className={styles.mutedText}>
                              {offer.brands?.name || 'Brand'} · {offer.categories?.name || 'Category'}
                            </div>
                          </td>
                          <td>
                            <OfferStatusBadge offer={offer} />
                            <div className={styles.mutedText} style={{ marginTop: '4px' }}>
                              Last checked:{' '}
                              {formatDisplayDate(offer.last_checked_at || offer.last_verified_at) ||
                                'Never'}
                            </div>
                            {offer.flag_reason && (
                              <div className={styles.dueTag} style={{ marginTop: '4px' }}>
                                Flagged: {offer.flag_reason}
                              </div>
                            )}
                          </td>
                          <td>
                            <strong>{offer.review_status || offer.publication_status}</strong>
                            <div className={styles.mutedText}>
                              {formatAvailabilityStatus(offer.availability_status || 'UNKNOWN')}
                            </div>
                          </td>
                          <td>
                            {offer.next_review_at ? (
                              <span className={due ? styles.dueTag : styles.mutedText}>
                                {formatDisplayDate(offer.next_review_at)}
                                {due ? ' (Due)' : ''}
                              </span>
                            ) : (
                              <span className={styles.mutedText}>Not scheduled</span>
                            )}
                          </td>
                          <td>
                            <div className={styles.btnRow}>
                              <button
                                type="button"
                                className={styles.secondaryBtn}
                                onClick={() => openEditOffer(offer)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className={styles.secondaryBtn}
                                onClick={() => openVerifyOffer(offer)}
                              >
                                Verify & Evidence
                              </button>
                              {offer.publication_status !== 'published' ? (
                                <button
                                  type="button"
                                  className={styles.primaryBtn}
                                  disabled={isBusy || !publishCheck.allowed}
                                  title={
                                    publishCheck.allowed
                                      ? 'Publish offer'
                                      : publishCheck.reason
                                  }
                                  onClick={() => handlePublicationChange(offer, 'published')}
                                >
                                  Publish
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className={styles.secondaryBtn}
                                  disabled={isBusy}
                                  onClick={() => handlePublicationChange(offer, 'draft')}
                                >
                                  Unpublish
                                </button>
                              )}
                              {offer.publication_status !== 'archived' && (
                                <button
                                  type="button"
                                  className={styles.dangerBtn}
                                  disabled={isBusy}
                                  onClick={() => handlePublicationChange(offer, 'archived')}
                                >
                                  Archive
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {(activeTab === 'create' || (activeTab === 'edit' && editingOffer)) && (
          <AdminOfferForm
            offer={activeTab === 'edit' ? editingOffer : null}
            brands={brands}
            categories={categories}
            supabase={supabase}
            onSaved={async () => {
              await loadWorkspaceData();
              setEditingOffer(null);
              setActiveTab('offers');
            }}
            onCancel={() => {
              setEditingOffer(null);
              setActiveTab('offers');
            }}
          />
        )}

        {activeTab === 'verify' && verifyingOffer && (
          <div style={{ display: 'grid', gap: '16px' }}>
            <div>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => {
                  setVerifyingOffer(null);
                  setActiveTab('offers');
                }}
              >
                ← Back to offers list
              </button>
            </div>
            <AdminVerificationPanel
              offer={
                offers.find((item) => item.id === verifyingOffer.id) || verifyingOffer
              }
              reviewerEmail={userEmail}
              supabase={supabase}
              onUpdated={loadWorkspaceData}
            />
          </div>
        )}

        {activeTab === 'taxonomy' && (
          <AdminTaxonomyPanel
            brands={brands}
            categories={categories}
            supabase={supabase}
            onChanged={loadWorkspaceData}
          />
        )}

        {activeTab === 'reports' && (
          <AdminReportsPanel
            reports={reports}
            auditLogs={auditLogs}
            supabase={supabase}
            onRefresh={loadWorkspaceData}
          />
        )}
      </div>
    </div>
  );
}

export function AdminOffersDashboard({ injectedClient = null }) {
  return (
    <AdminAuthGate injectedClient={injectedClient}>
      {({ adminSession, userEmail, onSignOut, supabase }) => (
        <DashboardWorkspace
          adminSession={adminSession}
          userEmail={userEmail}
          onSignOut={onSignOut}
          supabase={supabase}
        />
      )}
    </AdminAuthGate>
  );
}
