'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  OFFER_SOURCE_TYPES,
  VERIFICATION_TRANSITIONS,
} from '@/config/offers.js';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import {
  formatDisplayDate,
  formatSourceType,
  getVerificationDisplay,
} from '@/lib/offers/formatters.js';
import {
  adminAddOfferSource,
  adminListOfferSources,
  adminListVerificationLogs,
  adminRecordVerification,
  adminTriggerScheduledRecheck,
} from '@/lib/offers/repository.js';
import { OfferStatusBadge } from '@/components/offers/offer-status-badge.jsx';
import styles from './admin-offers.module.css';

export function AdminVerificationPanel({ offer, reviewerEmail, supabase, onUpdated }) {
  const allowedNextStatuses = useMemo(
    () => VERIFICATION_TRANSITIONS[offer.verification_status || 'unconfirmed'] || [],
    [offer.verification_status]
  );

  const [sources, setSources] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  // Add source form
  const [srcUrl, setSrcUrl] = useState(offer.official_source_url || '');
  const [srcType, setSrcType] = useState('official_offer_page');
  const [srcNote, setSrcNote] = useState('');
  const [srcPublic, setSrcPublic] = useState(true);
  const [addingSource, setAddingSource] = useState(false);

  // Verification transition form
  const [nextStatus, setNextStatus] = useState(allowedNextStatuses[0] || 'official_source_checked');
  const [verifySourceUrl, setVerifySourceUrl] = useState(offer.official_source_url || '');
  const [verifySourceType, setVerifySourceType] = useState('official_offer_page');
  const [whatWasChecked, setWhatWasChecked] = useState('');
  const [eligibilityConditions, setEligibilityConditions] = useState(
    offer.eligibility_conditions || '',
  );
  const [countryText, setCountryText] = useState(
    Array.isArray(offer.country_availability) ? offer.country_availability.join(', ') : 'GLOBAL',
  );
  const [evidenceNotes, setEvidenceNotes] = useState('');
  const [nextReviewDate, setNextReviewDate] = useState(
    offer.next_review_at ? String(offer.next_review_at).slice(0, 10) : '',
  );
  const [checkFindings, setCheckFindings] = useState({
    source_page_exists: false,
    offer_described_on_source: false,
    claim_url_working: false,
    eligibility_changed: false,
    countries_changed: false,
    expiry_passed: false,
    offer_withdrawn: false,
  });
  const [verifying, setVerifying] = useState(false);
  const [probing, setProbing] = useState(false);

  useEffect(() => {
    setNextStatus(allowedNextStatuses[0] || 'official_source_checked');
  }, [offer.id, offer.verification_status, allowedNextStatuses]);

  const loadAuditData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [srcRows, logRows] = await Promise.all([
        adminListOfferSources(offer.id, supabase),
        adminListVerificationLogs(offer.id, supabase),
      ]);
      setSources(srcRows);
      setLogs(logRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load verification history.');
    } finally {
      setLoading(false);
    }
  }, [offer.id, supabase]);

  useEffect(() => {
    loadAuditData();
  }, [loadAuditData]);

  const handleAddSource = async (event) => {
    event.preventDefault();
    setAddingSource(true);
    setError(null);
    setNotice(null);

    try {
      await adminAddOfferSource(
        {
          offer_id: offer.id,
          source_url: srcUrl,
          source_type: srcType,
          evidence_note: srcNote,
          is_public: srcPublic,
        },
        supabase,
      );
      setSrcNote('');
      setNotice('Official source evidence recorded.');
      await loadAuditData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add source evidence.');
    } finally {
      setAddingSource(false);
    }
  };

  const handleRecordVerification = async (event) => {
    event.preventDefault();
    setVerifying(true);
    setError(null);
    setNotice(null);

    try {
      const result = await adminRecordVerification(
        {
          offer_id: offer.id,
          previous_status: offer.verification_status,
          new_status: nextStatus,
          official_source_url: verifySourceUrl,
          source_type: verifySourceType,
          what_was_checked: whatWasChecked,
          eligibility_conditions: eligibilityConditions,
          country_availability: countryText
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean),
          check_findings: checkFindings,
          notes: evidenceNotes,
          next_review_at: nextReviewDate ? `${nextReviewDate}T00:00:00Z` : null,
          is_public_summary: true,
        },
        supabase,
      );
      setWhatWasChecked('');
      setEvidenceNotes('');
      setNotice(`Verification logged (${offer.verification_status} -> ${nextStatus}).`);
      await loadAuditData();
      if (onUpdated) onUpdated(result.offer);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record verification.');
    } finally {
      setVerifying(false);
    }
  };

  const handleManualProbe = async () => {
    setProbing(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminTriggerScheduledRecheck(offer.id, supabase);
      const first = res?.results?.[0];
      setNotice(
        first
          ? `Automated source probe outcome: ${first.outcome} — ${first.summary}`
          : 'Automated probe completed (no changes queued).',
      );
      await loadAuditData();
      if (onUpdated) onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Automated source probe failed.');
    } finally {
      setProbing(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {error && <StatusAlert type="error" message={error} reportHref={null} />}
      {notice && <StatusAlert type="info" message={notice} />}

      {/* Current Offer State Summary */}
      <div className={styles.panelCard}>
        <div className={styles.btnRow} style={{ justifyContent: 'space-between' }}>
          <div>
            <h2 className={styles.panelHeading}>Verification workflow: {offer.name}</h2>
            <p className={styles.mutedText}>
              Reviewer: <strong>{reviewerEmail}</strong> · Last checked:{' '}
              {formatDisplayDate(offer.last_checked_at) || 'Never checked'}
            </p>
            {offer.flag_reason && (
              <p className={styles.dueTag} style={{ marginTop: '6px' }}>
                Flagged for review: {offer.flag_reason}
              </p>
            )}
          </div>
          <div className={styles.btnRow}>
            <button
              type="button"
              onClick={handleManualProbe}
              disabled={probing}
              className={styles.secondaryBtn}
            >
              {probing ? 'Running source probe...' : 'Run conservative source check'}
            </button>
            <OfferStatusBadge offer={offer} />
          </div>
        </div>
      </div>

      {/* Record Controlled Verification Step */}
      <div className={styles.panelCard}>
        <h3 className={styles.panelHeading}>Record verification check (append-only audit log)</h3>
        <form onSubmit={handleRecordVerification} className={styles.formGrid}>
          <div className={styles.fieldGroup}>
            <label htmlFor="verify-next-status" className={styles.fieldLabel}>
              Next verification status *
            </label>
            <select
              id="verify-next-status"
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value)}
              className={styles.select}
            >
              {allowedNextStatuses.map((status) => (
                <option key={status} value={status}>
                  {getVerificationDisplay({ verification_status: status }).label} ({status})
                </option>
              ))}
            </select>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="verify-source-type" className={styles.fieldLabel}>Source type *</label>
            <select
              id="verify-source-type"
              value={verifySourceType}
              onChange={(e) => setVerifySourceType(e.target.value)}
              className={styles.select}
            >
              {OFFER_SOURCE_TYPES.map((type) => (
                <option key={type} value={type}>{formatSourceType(type)}</option>
              ))}
            </select>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="verify-source-url" className={styles.fieldLabel}>
              Official source URL *
            </label>
            <input
              id="verify-source-url"
              type="url"
              required
              value={verifySourceUrl}
              onChange={(e) => setVerifySourceUrl(e.target.value)}
              className={styles.input}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="verify-countries" className={styles.fieldLabel}>
              Country availability *
            </label>
            <input
              id="verify-countries"
              required
              value={countryText}
              onChange={(e) => setCountryText(e.target.value)}
              className={styles.input}
            />
          </div>

          <div className={`${styles.fieldGroup} ${styles.fullSpan}`}>
            <label htmlFor="verify-what-checked" className={styles.fieldLabel}>
              What was checked *
            </label>
            <input
              id="verify-what-checked"
              required
              value={whatWasChecked}
              onChange={(e) => setWhatWasChecked(e.target.value)}
              placeholder="e.g. Confirmed active pricing terms, HTTP 200 on education claim portal, and .edu eligibility requirement"
              className={styles.input}
            />
          </div>

          <div className={`${styles.fieldGroup} ${styles.fullSpan}`}>
            <label htmlFor="verify-eligibility" className={styles.fieldLabel}>
              Verified eligibility conditions *
            </label>
            <textarea
              id="verify-eligibility"
              required
              value={eligibilityConditions}
              onChange={(e) => setEligibilityConditions(e.target.value)}
              className={styles.textarea}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="verify-notes" className={styles.fieldLabel}>Evidence notes *</label>
            <textarea
              id="verify-notes"
              required
              value={evidenceNotes}
              onChange={(e) => setEvidenceNotes(e.target.value)}
              className={styles.textarea}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="verify-next-review" className={styles.fieldLabel}>
              Next review due date (optional)
            </label>
            <input
              id="verify-next-review"
              type="date"
              value={nextReviewDate}
              onChange={(e) => setNextReviewDate(e.target.value)}
              className={styles.input}
            />
          </div>

          <fieldset className={`${styles.fieldGroup} ${styles.fullSpan}`} style={{ border: '1px solid var(--ds-border)', borderRadius: '8px', padding: '12px' }}>
            <legend className={styles.fieldLabel}>Structured 7-point verification checks *</legend>
            <p className={styles.mutedText} style={{ marginBottom: '8px' }}>
              Automated checks only flag records. Confirm each observation below before setting status.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '8px' }}>
              {[
                ['source_page_exists', 'Source page still exists (not 404/removed)'],
                ['offer_described_on_source', 'Offer is still clearly described on source'],
                ['claim_url_working', 'Official claim URL works cleanly'],
                ['eligibility_changed', 'Eligibility conditions changed since prior check'],
                ['countries_changed', 'Country restrictions changed since prior check'],
                ['expiry_passed', 'Confirmed expiry date has passed'],
                ['offer_withdrawn', 'Provider has withdrawn this offer'],
              ].map(([key, label]) => (
                <label key={key} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.86rem' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(checkFindings[key])}
                    onChange={(e) =>
                      setCheckFindings((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className={styles.fullSpan}>
            <button type="submit" disabled={verifying} className={styles.primaryBtn}>
              {verifying ? 'Recording verification...' : 'Record verification & append history'}
            </button>
          </div>
        </form>
      </div>

      {/* Supporting Source Evidence Management */}
      <div className={styles.panelCard}>
        <h3 className={styles.panelHeading}>Source URL &amp; evidence records ({sources.length})</h3>
        <form onSubmit={handleAddSource} className={styles.formGrid}>
          <div className={styles.fieldGroup}>
            <label htmlFor="add-src-url" className={styles.fieldLabel}>Source URL (HTTPS) *</label>
            <input
              id="add-src-url"
              type="url"
              required
              value={srcUrl}
              onChange={(e) => setSrcUrl(e.target.value)}
              className={styles.input}
            />
          </div>
          <div className={styles.fieldGroup}>
            <label htmlFor="add-src-type" className={styles.fieldLabel}>Source type *</label>
            <select
              id="add-src-type"
              value={srcType}
              onChange={(e) => setSrcType(e.target.value)}
              className={styles.select}
            >
              {OFFER_SOURCE_TYPES.map((type) => (
                <option key={type} value={type}>{formatSourceType(type)}</option>
              ))}
            </select>
          </div>
          <div className={`${styles.fieldGroup} ${styles.fullSpan}`}>
            <label htmlFor="add-src-note" className={styles.fieldLabel}>Evidence note</label>
            <input
              id="add-src-note"
              value={srcNote}
              onChange={(e) => setSrcNote(e.target.value)}
              className={styles.input}
            />
          </div>
          <div className={`${styles.btnRow} ${styles.fullSpan}`}>
            <label className={styles.mutedText} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <input
                type="checkbox"
                checked={srcPublic}
                onChange={(e) => setSrcPublic(e.target.checked)}
              />
              Show on public offer details page
            </label>
            <button type="submit" disabled={addingSource} className={styles.secondaryBtn}>
              {addingSource ? 'Adding source...' : 'Add source evidence'}
            </button>
          </div>
        </form>

        {sources.length > 0 && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>URL</th>
                  <th>Note</th>
                  <th>Public</th>
                  <th>Captured</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((s) => (
                  <tr key={s.id}>
                    <td>{formatSourceType(s.source_type)}</td>
                    <td>
                      <a href={s.source_url} target="_blank" rel="noopener noreferrer" className={styles.inlineLink}>
                        {s.source_url}
                      </a>
                    </td>
                    <td>{s.evidence_note || '—'}</td>
                    <td>{s.is_public ? 'Yes' : 'Internal'}</td>
                    <td>{formatDisplayDate(s.reviewed_at || s.captured_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Immutable Verification History */}
      <div className={styles.panelCard}>
        <h3 className={styles.panelHeading}>Verification history ({logs.length})</h3>
        {loading ? (
          <p className={styles.mutedText}>Loading verification logs...</p>
        ) : logs.length === 0 ? (
          <p className={styles.mutedText}>No verification checks recorded yet for this offer.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Transition</th>
                  <th>What was checked</th>
                  <th>Reviewer</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDisplayDate(entry.checked_at) || entry.checked_at}</td>
                    <td>
                      {entry.previous_status || 'unconfirmed'} &rarr; <strong>{entry.new_status}</strong>
                    </td>
                    <td>{entry.what_was_checked || entry.check_method}</td>
                    <td>{entry.reviewer_label || entry.checked_by || 'System'}</td>
                    <td>{entry.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
