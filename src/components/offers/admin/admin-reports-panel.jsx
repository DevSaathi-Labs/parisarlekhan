'use client';

import { useState } from 'react';
import { OFFER_REPORT_TRIAGE_STATUSES } from '@/config/offers';
import { formatDisplayDate } from '@/lib/offers/formatters';
import { adminResolveReport } from '@/lib/offers/repository';
import styles from './admin-offers.module.css';

export function AdminReportsPanel({
  reports = [],
  auditLogs = [],
  supabase,
  onRefresh,
}) {
  const [notesById, setNotesById] = useState({});
  const [statusById, setStatusById] = useState({});
  const [busyId, setBusyId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const handleResolve = async (report) => {
    setBusyId(report.id);
    setErrorMsg('');
    setStatusMsg('');

    try {
      const nextStatus = statusById[report.id] || 'resolved';
      const note = notesById[report.id] ?? report.resolution_note ?? '';
      await adminResolveReport(
        report.id,
        {
          triage_status: nextStatus,
          resolution_note: note,
        },
        supabase
      );
      setStatusMsg('Report triage status updated.');
      if (onRefresh) await onRefresh();
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to update report.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <section className={styles.panelCard}>
        <h2 className={styles.panelHeading}>User-Submitted Reports</h2>
        {errorMsg && (
          <p className={styles.dangerBtn} role="alert" style={{ padding: '8px 12px', borderRadius: '6px', marginBottom: '12px' }}>
            {errorMsg}
          </p>
        )}
        {statusMsg && (
          <p className={styles.mutedText} role="status" style={{ marginBottom: '12px' }}>
            {statusMsg}
          </p>
        )}

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Offer</th>
                <th>Reason & Details</th>
                <th>Status</th>
                <th>Resolution Note</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {reports.length === 0 ? (
                <tr>
                  <td colSpan={5} className={styles.mutedText}>
                    No user reports queued.
                  </td>
                </tr>
              ) : (
                reports.map((report) => {
                  const selectedStatus =
                    statusById[report.id] || report.triage_status || 'open';
                  const noteValue =
                    notesById[report.id] !== undefined
                      ? notesById[report.id]
                      : report.resolution_note || '';
                  return (
                    <tr key={report.id}>
                      <td>
                        <strong>{report.offers?.name || 'General issue'}</strong>
                        <div className={styles.mutedText}>
                          {formatDisplayDate(report.created_at) || 'Recent'}
                        </div>
                      </td>
                      <td>
                        <strong>{report.reason}</strong>
                        <div className={styles.mutedText}>{report.details}</div>
                      </td>
                      <td>
                        <select
                          aria-label={`Triage status for report ${report.id}`}
                          className={styles.select}
                          value={selectedStatus}
                          onChange={(e) =>
                            setStatusById((prev) => ({
                              ...prev,
                              [report.id]: e.target.value,
                            }))
                          }
                        >
                          {OFFER_REPORT_TRIAGE_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          aria-label={`Resolution note for report ${report.id}`}
                          className={styles.input}
                          value={noteValue}
                          onChange={(e) =>
                            setNotesById((prev) => ({
                              ...prev,
                              [report.id]: e.target.value,
                            }))
                          }
                          placeholder="Internal review note"
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className={styles.primaryBtn}
                          disabled={busyId === report.id}
                          onClick={() => handleResolve(report)}
                        >
                          {busyId === report.id ? 'Saving...' : 'Update'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.panelCard}>
        <h2 className={styles.panelHeading}>Recent Admin Audit Logs</h2>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Entity</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className={styles.mutedText}>
                    No admin actions recorded yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td>{formatDisplayDate(log.created_at) || log.created_at}</td>
                    <td>{log.actor_email || log.actor_user_id}</td>
                    <td>{log.action}</td>
                    <td>
                      {log.entity_type}
                      {log.entity_id ? ` (${log.entity_id.slice(0, 8)})` : ''}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
