'use client';

import { Icon } from '@/components/common/icon.jsx';
import { CHECK_STATUS } from '@/operations/smart-assignment-health.js';
import styles from './smart-assignment-details-checks.module.css';

/**
 * Step 5: Document Health Checks & Pre-Flight Verification Report Component.
 *
 * Clearly displays measured facts vs. configured requirements, actionable remediation,
 * and transparent limitations (no OCR, no handwriting claims, no fake passed states).
 */
export function SmartAssignmentChecks({ healthReport, onNavigateToStep }) {
  if (!healthReport) {
    return (
      <div className={styles.sectionWrapper}>
        <div className={styles.card}>
          <p className={styles.cardDescription}>
            Running pre-flight document checks...
          </p>
        </div>
      </div>
    );
  }

  const { overallStatus, metrics, checks } = healthReport;

  // Banner status class mapping
  const bannerClass =
    overallStatus === CHECK_STATUS.PASSED
      ? styles.bannerPassed
      : overallStatus === CHECK_STATUS.FAILED
      ? styles.bannerFailed
      : styles.bannerWarning;

  const bannerIcon =
    overallStatus === CHECK_STATUS.PASSED
      ? 'check'
      : overallStatus === CHECK_STATUS.FAILED
      ? 'alert-circle'
      : 'alert-circle';

  const bannerTitle =
    overallStatus === CHECK_STATUS.PASSED
      ? 'All Automated Checks Passed'
      : overallStatus === CHECK_STATUS.FAILED
      ? 'Submission Checks Require Attention'
      : 'Submission Warnings Identified';

  const bannerSubtitle =
    overallStatus === CHECK_STATUS.PASSED
      ? 'The compiled PDF meets all configured measurable criteria.'
      : overallStatus === CHECK_STATUS.FAILED
      ? 'One or more required limits were not met. Review details below before submitting.'
      : 'Review advisory warnings below to ensure your document conforms to portal guidelines.';

  return (
    <div className={styles.sectionWrapper}>
      {/* High-Level Summary Status Banner */}
      <div className={`${styles.summaryBanner} ${bannerClass}`} role="status">
        <div className={styles.summaryContent}>
          <Icon name={bannerIcon} size={28} />
          <div>
            <h2 className={styles.summaryTitle}>{bannerTitle}</h2>
            <p className={styles.summarySubtitle}>{bannerSubtitle}</p>
          </div>
        </div>
      </div>

      {/* Measured Document Metrics Grid */}
      <div className={styles.metricsGrid}>
        <div className={styles.metricTile}>
          <span className={styles.metricLabel}>Total File Size</span>
          <span className={styles.metricValue}>{metrics.sizeMB} MB</span>
        </div>
        <div className={styles.metricTile}>
          <span className={styles.metricLabel}>Total Pages</span>
          <span className={styles.metricValue}>{metrics.pageCount}</span>
        </div>
        <div className={styles.metricTile}>
          <span className={styles.metricLabel}>Recognized Sizes</span>
          <span className={styles.metricValue} style={{ fontSize: '1rem' }}>
            {Array.from(new Set(metrics.pages.map((p) => p.recognizedPreset))).join(', ') || 'N/A'}
          </span>
        </div>
        <div className={styles.metricTile}>
          <span className={styles.metricLabel}>Orientations</span>
          <span className={styles.metricValue} style={{ fontSize: '1rem' }}>
            {Array.from(new Set(metrics.pages.map((p) => p.orientation))).join(', ') || 'N/A'}
          </span>
        </div>
      </div>

      {/* Individual Checks Breakdown */}
      <div className={styles.checksList}>
        {checks.map((check) => {
          let pillStyle = styles.pillNotChecked;
          let pillText = 'Not Checked';

          if (check.status === CHECK_STATUS.PASSED) {
            pillStyle = styles.pillPassed;
            pillText = 'Passed';
          } else if (check.status === CHECK_STATUS.WARNING) {
            pillStyle = styles.pillWarning;
            pillText = 'Warning';
          } else if (check.status === CHECK_STATUS.FAILED) {
            pillStyle = styles.pillFailed;
            pillText = 'Failed';
          }

          return (
            <div key={check.id} className={styles.checkCard}>
              <div className={styles.checkHeader}>
                <div className={styles.checkNameGroup}>
                  <span className={styles.checkName}>{check.name}</span>
                </div>
                <span className={`${styles.statusPill} ${pillStyle}`}>{pillText}</span>
              </div>

              <div className={styles.checkMeasurements}>
                <div>
                  <span>Measured: </span>
                  <span className={styles.measuredSpan}>{check.measured}</span>
                </div>
                <div>
                  <span>Target / Limit: </span>
                  <span style={{ color: '#94a3b8' }}>{check.configured}</span>
                </div>
              </div>

              <p className={styles.checkExplanation}>{check.explanation}</p>

              {check.remediation && (
                <div className={styles.remediationAlert}>
                  <strong>How to fix: </strong>
                  <span>{check.remediation}</span>
                  {onNavigateToStep && (
                    <div>
                      <button
                        type="button"
                        className={styles.remediationLink}
                        onClick={() => {
                          if (check.id === 'checklist_status' || check.id === 'filename_pattern') {
                            onNavigateToStep(4);
                          } else {
                            onNavigateToStep(3);
                          }
                        }}
                      >
                        Go to {check.id === 'checklist_status' || check.id === 'filename_pattern' ? 'Step 4' : 'Step 3'} &rarr;
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Honest Limitations Transparency Notice */}
      <div className={styles.limitationsNotice}>
        <strong>Verification Boundaries &amp; Limitations:</strong>
        <p style={{ margin: '0.4rem 0 0 0' }}>
          Document checks are strictly deterministic technical measurements of PDF metadata and file size.
          ParisarLekhan cannot inspect handwriting legibility, evaluate academic correctness, or guarantee college
          acceptance. Profiles and checklists are personal user preferences, not college-verified guidelines.
        </p>
      </div>
    </div>
  );
}
