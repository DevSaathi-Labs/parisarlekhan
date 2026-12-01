'use client';

import { Icon } from '@/components/common/icon.jsx';
import { CHECK_STATUS } from '@/operations/smart-assignment-health.js';
import styles from './smart-assignment-details-checks.module.css';

function renderCheckGroup(title, groupClass, items, pillClass, pillLabel, onNavigateToStep) {
  if (items.length === 0) return null;

  return (
    <section className={styles.checkGroupSection} aria-label={title}>
      <h3 className={`${styles.groupHeading} ${groupClass}`}>
        {title} ({items.length})
      </h3>
      <div className={styles.checksList}>
        {items.map((check) => (
          <div key={check.id} className={styles.checkCard}>
            <div className={styles.checkHeader}>
              <span className={styles.checkName}>{check.name}</span>
              <span className={`${styles.statusPill} ${pillClass}`}>{pillLabel}</span>
            </div>

            <div className={styles.checkMeasurements}>
              <div>
                <span>Measured: </span>
                <span className={styles.measuredSpan}>{check.measured}</span>
              </div>
              <div>
                <span>Target: </span>
                <span className={styles.configuredSpan}>{check.configured}</span>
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
                        if (check.id === 'checklist_status' || check.id === 'filename_pattern' || check.id === 'page_size_match') {
                          onNavigateToStep(4);
                        } else {
                          onNavigateToStep(3);
                        }
                      }}
                    >
                      Go back to{' '}
                      {check.id === 'checklist_status' || check.id === 'filename_pattern' || check.id === 'page_size_match'
                        ? 'Details (Step 4)'
                        : 'Pages (Step 3)'}{' '}
                      &rarr;
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Step 5: Document Checks Report Component.
 * Separates Errors, Warnings, Passed checks, and Not Checked optional criteria honestly.
 */
export function SmartAssignmentChecks({ healthReport, onNavigateToStep }) {
  if (!healthReport) {
    return (
      <div className={styles.sectionWrapper}>
        <div className={styles.card}>
          <p className={styles.cardDescription}>Running document checks...</p>
        </div>
      </div>
    );
  }

  const { overallStatus, metrics, checks } = healthReport;

  const failedChecks = checks.filter((c) => c.status === CHECK_STATUS.FAILED);
  const warningChecks = checks.filter((c) => c.status === CHECK_STATUS.WARNING);
  const passedChecks = checks.filter((c) => c.status === CHECK_STATUS.PASSED);
  const notChecked = checks.filter((c) => c.status === CHECK_STATUS.NOT_CHECKED);

  const bannerClass =
    overallStatus === CHECK_STATUS.PASSED
      ? styles.bannerPassed
      : overallStatus === CHECK_STATUS.FAILED
        ? styles.bannerFailed
        : styles.bannerWarning;

  const bannerIcon = overallStatus === CHECK_STATUS.PASSED ? 'check' : 'alert-circle';

  const bannerTitle =
    overallStatus === CHECK_STATUS.PASSED
      ? 'All measured checks passed'
      : overallStatus === CHECK_STATUS.FAILED
        ? 'Action needed before downloading'
        : 'Passed with warnings to review';

  const bannerSubtitle =
    overallStatus === CHECK_STATUS.PASSED
      ? 'Your PDF matches the formatting and size checks below.'
      : overallStatus === CHECK_STATUS.FAILED
        ? 'At least one required check failed. Review the highlighted items below.'
        : 'Warnings do not block downloading, but you may want to inspect the items below first.';

  return (
    <div className={styles.sectionWrapper}>
      {/* High-Level Summary Status Banner */}
      <div className={`${styles.summaryBanner} ${bannerClass}`} role="status">
        <div className={styles.summaryContent}>
          <Icon name={bannerIcon} size={24} aria-hidden="true" />
          <div>
            <h2 className={styles.summaryTitle}>{bannerTitle}</h2>
            <p className={styles.summarySubtitle}>{bannerSubtitle}</p>
          </div>
        </div>
      </div>

      {/* Measured Document Metrics */}
      <div className={styles.metricsGrid}>
        <div className={styles.metricTile}>
          <span className={styles.metricLabel}>File size</span>
          <span className={styles.metricValue}>{metrics.sizeMB} MB</span>
        </div>
        <div className={styles.metricTile}>
          <span className={styles.metricLabel}>Pages</span>
          <span className={styles.metricValue}>{metrics.pageCount}</span>
        </div>
        <div className={styles.metricTile}>
          <span className={styles.metricLabel}>Page sizes</span>
          <span className={styles.metricValueSmall}>
            {Array.from(new Set(metrics.pages.map((p) => p.recognizedPreset))).join(', ') || 'N/A'}
          </span>
        </div>
        <div className={styles.metricTile}>
          <span className={styles.metricLabel}>Orientations</span>
          <span className={styles.metricValueSmall}>
            {Array.from(new Set(metrics.pages.map((p) => p.orientation))).join(', ') || 'N/A'}
          </span>
        </div>
      </div>

      {/* Grouped Results: Errors, Warnings, Passed, Optional */}
      {renderCheckGroup('Errors', styles.groupError, failedChecks, styles.pillFailed, 'Error', onNavigateToStep)}
      {renderCheckGroup('Warnings', styles.groupWarning, warningChecks, styles.pillWarning, 'Warning', onNavigateToStep)}
      {renderCheckGroup('Passed checks', styles.groupPassed, passedChecks, styles.pillPassed, 'Passed', onNavigateToStep)}
      {renderCheckGroup('Optional limits not set', styles.groupMuted, notChecked, styles.pillNotChecked, 'Not set', onNavigateToStep)}

      {/* Honest Boundaries Notice */}
      <div className={styles.limitationsNotice}>
        <strong>What these checks do and do not verify:</strong>
        <p className={styles.limitationsCopy}>
          These checks measure PDF validity, page count, dimensions, orientation, and file size inside your browser.
          ParisarLekhan does not check handwriting legibility, blank sheets automatically, or academic correctness, and
          cannot guarantee acceptance by any school or college portal.
        </p>
      </div>
    </div>
  );
}
