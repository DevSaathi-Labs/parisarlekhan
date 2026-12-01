'use client';

import { useState, useEffect, useRef } from 'react';
import { TOOLS_REGISTRY } from '@/config/tools.js';
import { SITE_CONFIG } from '@/config/site.js';
import { Button } from '@/components/common/button.jsx';
import { Icon } from '@/components/common/icon.jsx';
import {
  FEEDBACK_TEXT_LIMITS,
  EASE_RATINGS,
  USE_AGAIN_OPTIONS,
  ISSUE_CATEGORIES,
  ISSUE_SEVERITIES,
  ISSUE_FREQUENCIES,
  resolvePilotFeedbackUrl,
  buildSupportMailtoHref,
  collectTechnicalContext,
  formatBetaReport,
  executeBetaSubmission,
} from '@/utils/feedback-helpers.js';
import styles from './feedback.module.css';

const INITIAL_FEEDBACK_VALUES = {
  toolUsed: '',
  easeRating: '',
  workedWell: '',
  couldImprove: '',
  wouldUseAgain: '',
  suggestions: '',
  contactEmail: '',
};

const INITIAL_ISSUE_VALUES = {
  toolAffected: '',
  issueCategory: '',
  whatHappened: '',
  expectedBehaviour: '',
  actualBehaviour: '',
  stepsToReproduce: '',
  frequency: '',
  severity: '',
  contactEmail: '',
};

function resolveSelectedToolRoute(toolIdentifier) {
  if (!toolIdentifier) return '/feedback';
  if (toolIdentifier === 'Smart Assignment') return '/smart-assignment';
  if (toolIdentifier === 'General / Website Navigation') return '/tools';
  const match = TOOLS_REGISTRY.find(
    (t) => t.id === toolIdentifier || t.slug === toolIdentifier || t.name === toolIdentifier,
  );
  return match?.route || '/feedback';
}

function getInitialBrowserContext(selectedTool) {
  return collectTechnicalContext({
    appVersion: SITE_CONFIG.version,
    userAgent: '',
    viewportWidth: null,
    viewportHeight: null,
    toolRoute: resolveSelectedToolRoute(selectedTool),
    timestamp: 'Captured on submission',
  });
}

/**
 * Production Beta Feedback & Issue Report interactive workflow.
 * Supports two clear paths ("Share Feedback" and "Report an Issue"), preserves drafts
 * across mode switches, collects strictly non-sensitive technical context, enforces
 * privacy defaults with zero file attachments, and connects to Google Forms or HTTPS endpoints.
 *
 * @param {Object} props
 * @param {string} [props.initialTool='']
 * @param {'feedback' | 'issue' | null} [props.initialPath=null]
 * @param {string | null} [props.feedbackFormUrl=SITE_CONFIG.betaFeedbackUrl]
 * @param {string} [props.supportEmail=SITE_CONFIG.supportEmail]
 * @param {(payload: any, reportText: string) => Promise<any>} [props.onSubmitFeedback=null]
 */
export function FeedbackForm({
  initialTool = '',
  initialPath = null,
  feedbackFormUrl = SITE_CONFIG.betaFeedbackUrl,
  supportEmail = SITE_CONFIG.supportEmail,
  onSubmitFeedback = null,
}) {
  const [activePath, setActivePath] = useState(initialPath);
  const [feedbackValues, setFeedbackValues] = useState(() => ({
    ...INITIAL_FEEDBACK_VALUES,
    toolUsed: initialTool || '',
  }));
  const [issueValues, setIssueValues] = useState(() => ({
    ...INITIAL_ISSUE_VALUES,
    toolAffected: initialTool || '',
  }));

  const [validationErrors, setValidationErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionState, setSubmissionState] = useState(null);
  const [copiedState, setCopiedState] = useState(false);
  const inFlightRef = useRef(false);

  const selectedTool =
    activePath === 'issue'
      ? issueValues.toolAffected
      : activePath === 'feedback'
        ? feedbackValues.toolUsed
        : initialTool;

  const [technicalContext, setTechnicalContext] = useState(() =>
    getInitialBrowserContext(selectedTool),
  );

  const formDestination = resolvePilotFeedbackUrl(feedbackFormUrl);

  // Read optional query parameters (?tool=..., ?path=...) client-side for static export safety
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const paramTool = params.get('tool');
    const paramPath = params.get('path');

    if (paramTool && !initialTool) {
      setFeedbackValues((prev) => (prev.toolUsed ? prev : { ...prev, toolUsed: paramTool }));
      setIssueValues((prev) => (prev.toolAffected ? prev : { ...prev, toolAffected: paramTool }));
    }

    if ((paramPath === 'feedback' || paramPath === 'issue') && initialPath === null) {
      setActivePath(paramPath);
    }
  }, [initialTool, initialPath]);

  // Populate safe client diagnostic metadata (no filenames, cookies, PDF content, or passwords)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setTechnicalContext(
      collectTechnicalContext({
        appVersion: SITE_CONFIG.version,
        userAgent: window.navigator?.userAgent || '',
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        toolRoute: resolveSelectedToolRoute(selectedTool),
        timestamp: new Date().toISOString(),
      }),
    );
  }, [selectedTool]);

  const currentMode = activePath === 'issue' ? 'issue' : 'feedback';
  const currentValues = activePath === 'issue' ? issueValues : feedbackValues;
  const formattedReport = formatBetaReport(currentMode, currentValues, technicalContext);

  const emailSubject = `[Beta ${activePath === 'issue' ? 'Issue' : 'Feedback'}] ${selectedTool || 'ParisarLekhan'}`;
  const directMailtoHref = buildSupportMailtoHref(supportEmail, emailSubject, formattedReport);
  const simpleMailtoHref = buildSupportMailtoHref(supportEmail, emailSubject);

  const copyTextSafely = async (text) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      setCopiedState(false);
      return false;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedState(true);
      setTimeout(() => setCopiedState(false), 3000);
      return true;
    } catch {
      setCopiedState(false);
      return false;
    }
  };

  const openExternalSafely = (url) => {
    if (typeof window === 'undefined') return false;
    try {
      const popup = window.open(url, '_blank', 'noopener,noreferrer');
      return Boolean(popup);
    } catch {
      return false;
    }
  };

  const updateFeedbackField = (field, value) => {
    setFeedbackValues((prev) => ({ ...prev, [field]: value }));
    if (validationErrors[field]) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const updateIssueField = (field, value) => {
    setIssueValues((prev) => ({ ...prev, [field]: value }));
    if (validationErrors[field]) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSelectPath = (nextPath) => {
    setActivePath(nextPath);
    setValidationErrors({});
    setSubmissionState(null);
  };

  const handleResetAfterSuccess = () => {
    if (activePath === 'issue') {
      setIssueValues({ ...INITIAL_ISSUE_VALUES, toolAffected: initialTool || '' });
    } else {
      setFeedbackValues({ ...INITIAL_FEEDBACK_VALUES, toolUsed: initialTool || '' });
    }
    setValidationErrors({});
    setSubmissionState(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || inFlightRef.current) return;

    setIsSubmitting(true);
    setSubmissionState(null);

    const freshContext =
      typeof window !== 'undefined'
        ? collectTechnicalContext({
            appVersion: SITE_CONFIG.version,
            userAgent: window.navigator?.userAgent || '',
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
            toolRoute: resolveSelectedToolRoute(selectedTool),
            timestamp: new Date().toISOString(),
          })
        : technicalContext;

    setTechnicalContext(freshContext);

    const outcome = await executeBetaSubmission({
      mode: currentMode,
      values: currentValues,
      destination: formDestination,
      context: freshContext,
      onSubmitFeedback,
      copyToClipboard: copyTextSafely,
      openExternalUrl: openExternalSafely,
      inFlightRef,
    });

    setIsSubmitting(false);

    if (outcome.status === 'validation-error') {
      setValidationErrors(outcome.errors || {});
      return;
    }

    setValidationErrors({});
    setSubmissionState(outcome);
  };

  const toolOptions = (
    <>
      <option value="">Select a tool...</option>
      <option value="General / Website Navigation">General / Website Navigation</option>
      <option value="Smart Assignment">Smart Assignment</option>
      {TOOLS_REGISTRY.map((t) => (
        <option key={t.id} value={t.name}>
          {t.name}
        </option>
      ))}
    </>
  );

  const renderFieldError = (fieldName, errorId) => {
    if (!validationErrors[fieldName]) return null;
    return (
      <span id={errorId} className={styles.errorMsg} role="alert">
        <Icon name="alert-circle" size={14} aria-hidden="true" />
        <span>{validationErrors[fieldName]}</span>
      </span>
    );
  };

  return (
    <div className={styles.wrapper} data-testid="beta-feedback-experience">
      {/* Privacy Guarantee & Sensitive Content Reminder */}
      <div className={styles.privacyBanner} role="region" aria-label="Privacy notice">
        <div className={styles.privacyIcon}>
          <Icon name="shield" size={20} aria-hidden="true" />
        </div>
        <div className={styles.privacyContent}>
          <strong>Anonymous by default — Zero documents collected</strong>
          <p>
            No account, name, student ID, phone number, or institution is requested. Files never leave your browser,
            and this page does not accept document uploads. Please don&apos;t include passwords, personal documents or
            sensitive information in your feedback.
          </p>
        </div>
      </div>

      {/* Missing / Malformed Destination Configuration Warning */}
      {!onSubmitFeedback && !formDestination.isConfigured && (
        <div className={styles.warningBanner} role="alert">
          <div className={styles.warningHeader}>
            <Icon name="alert-circle" size={18} aria-hidden="true" />
            <strong>Feedback form destination not configured</strong>
          </div>
          <p className={styles.warningCopy}>
            {formDestination.reason === 'malformed'
              ? 'The configured NEXT_PUBLIC_BETA_FEEDBACK_URL is not a valid https URL.'
              : 'NEXT_PUBLIC_BETA_FEEDBACK_URL is not configured for automated submission yet.'}{' '}
            You can still prepare your notes below, copy the summary, or send a non-anonymous email to the beta team.
          </p>
        </div>
      )}

      {/* Landing Path Selection Cards */}
      {activePath === null && (
        <div className={styles.landingSection}>
          <div className={styles.choiceGrid} role="region" aria-label="Choose feedback type">
            <div className={styles.choiceCard}>
              <div className={styles.choiceBadge}>General Usability</div>
              <h2 className={styles.choiceTitle}>Share Feedback</h2>
              <p className={styles.choiceDescription}>
                Tell us which tool you tried, how easy it felt, what worked well, and what we should polish next.
              </p>
              <ul className={styles.choiceHighlights}>
                <li>Quick 1–5 ease rating</li>
                <li>Works great on phone or laptop</li>
                <li>Anonymous by default</li>
              </ul>
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={() => handleSelectPath('feedback')}
                className={styles.choiceButton}
                data-path-trigger="feedback"
              >
                <span>Share Feedback</span>
                <Icon name="arrow-right" size={18} aria-hidden="true" />
              </Button>
            </div>

            <div className={styles.choiceCard}>
              <div className={`${styles.choiceBadge} ${styles.choiceBadgeIssue}`}>Bug or Glitch</div>
              <h2 className={styles.choiceTitle}>Report an Issue</h2>
              <p className={styles.choiceDescription}>
                Hit an error, unexpected output, or mobile layout bug? Send structured steps and safe browser info.
              </p>
              <ul className={styles.choiceHighlights}>
                <li>Category, frequency &amp; severity</li>
                <li>Auto-captures safe browser &amp; viewport specs</li>
                <li>Never collects your PDF files</li>
              </ul>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => handleSelectPath('issue')}
                className={styles.choiceButton}
                data-path-trigger="issue"
              >
                <span>Report an Issue</span>
                <Icon name="arrow-right" size={18} aria-hidden="true" />
              </Button>
            </div>
          </div>

          {/* Concise Instructions */}
          <div className={styles.instructionsGrid} role="region" aria-label="How to give helpful feedback">
            <div className={styles.instructionCard}>
              <h3 className={styles.instructionTitle}>How to share feedback</h3>
              <ol className={styles.instructionList}>
                <li>Select the tool you used and rate how easy it felt.</li>
                <li>Note what worked smoothly for your workflow.</li>
                <li>Mention anything confusing or worth improving.</li>
                <li>Submit anonymously or add an optional email.</li>
              </ol>
            </div>

            <div className={styles.instructionCard}>
              <h3 className={styles.instructionTitle}>How to report an issue</h3>
              <ol className={styles.instructionList}>
                <li>Pick the affected tool and what kind of issue happened.</li>
                <li>Describe expected vs actual behaviour clearly.</li>
                <li>Add short numbered steps so we can reproduce it.</li>
                <li>Review auto-captured browser specs and send.</li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* Active Form Workspace ("feedback" or "issue") */}
      {activePath !== null && (
        <div className={styles.workspaceSection}>
          <div className={styles.workspaceTopBar}>
            <button
              type="button"
              className={styles.backButton}
              onClick={() => handleSelectPath(null)}
            >
              &larr; Back to options
            </button>

            <div className={styles.pathTabs} role="tablist" aria-label="Switch form path">
              <button
                type="button"
                role="tab"
                aria-selected={activePath === 'feedback'}
                className={`${styles.pathTab} ${activePath === 'feedback' ? styles.pathTabActive : ''}`}
                onClick={() => handleSelectPath('feedback')}
              >
                Share Feedback
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activePath === 'issue'}
                className={`${styles.pathTab} ${activePath === 'issue' ? styles.pathTabActive : ''}`}
                onClick={() => handleSelectPath('issue')}
              >
                Report an Issue
              </button>
            </div>
          </div>

          {/* Compact Guide for Active Path */}
          <div className={styles.inlineGuide}>
            <Icon name="info" size={16} aria-hidden="true" />
            {activePath === 'feedback' ? (
              <span>
                <strong>How to share feedback:</strong> Pick a tool, rate ease of use, share what worked or felt
                confusing, and submit anonymously or with optional email.
              </span>
            ) : (
              <span>
                <strong>How to report an issue:</strong> Pick the tool, explain what happened vs what you expected, list
                quick steps, and review the safe browser specs below.
              </span>
            )}
          </div>

          {/* Endpoint Confirmed Success View */}
          {submissionState?.status === 'submitted' && (
            <div className={styles.successCard} role="status" aria-live="polite">
              <div className={styles.successHeader}>
                <Icon name="check" size={20} aria-hidden="true" />
                <h2>
                  {activePath === 'issue'
                    ? 'Thank you — your issue report was sent.'
                    : 'Thank you — your feedback was sent.'}
                </h2>
              </div>
              <p className={styles.successCopy}>
                We appreciate you helping test ParisarLekhan for your fellow students.
              </p>
              <div className={styles.successActions}>
                <Button type="button" variant="primary" size="md" onClick={handleResetAfterSuccess}>
                  {activePath === 'issue' ? 'Report another issue' : 'Share more feedback'}
                </Button>
                <Button type="button" variant="outline" size="md" onClick={() => handleSelectPath(null)}>
                  Back to feedback options
                </Button>
              </div>
            </div>
          )}

          {/* Form */}
          {submissionState?.status !== 'submitted' && (
            <form className={styles.form} onSubmit={handleSubmit} noValidate>
              {activePath === 'feedback' ? (
                <>
                  <div className={styles.formRow}>
                    <div className={styles.fieldGroup}>
                      <label htmlFor="feedback-tool-used" className={styles.label}>
                        Tool used <span className={styles.required} aria-hidden="true">*</span>
                      </label>
                      <select
                        id="feedback-tool-used"
                        className={`${styles.select} ${validationErrors.toolUsed ? styles.inputError : ''}`}
                        value={feedbackValues.toolUsed}
                        onChange={(e) => updateFeedbackField('toolUsed', e.target.value)}
                        aria-invalid={Boolean(validationErrors.toolUsed)}
                        aria-describedby={validationErrors.toolUsed ? 'feedback-tool-error' : undefined}
                      >
                        {toolOptions}
                      </select>
                      {renderFieldError('toolUsed', 'feedback-tool-error')}
                    </div>

                    <fieldset className={styles.fieldset}>
                      <legend className={styles.label}>
                        Would you use this tool again? <span className={styles.required} aria-hidden="true">*</span>
                      </legend>
                      <div className={styles.segmentedGrid} role="radiogroup" aria-describedby={validationErrors.wouldUseAgain ? 'feedback-again-error' : undefined}>
                        {USE_AGAIN_OPTIONS.map((opt) => (
                          <label
                            key={opt.value}
                            htmlFor={`use-again-${opt.value}`}
                            className={`${styles.choiceChip} ${
                              feedbackValues.wouldUseAgain === opt.value ? styles.choiceChipSelected : ''
                            }`}
                          >
                            <input
                              id={`use-again-${opt.value}`}
                              type="radio"
                              name="wouldUseAgain"
                              value={opt.value}
                              checked={feedbackValues.wouldUseAgain === opt.value}
                              onChange={(e) => updateFeedbackField('wouldUseAgain', e.target.value)}
                              className={styles.srOnlyInput}
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                      {renderFieldError('wouldUseAgain', 'feedback-again-error')}
                    </fieldset>
                  </div>

                  <fieldset className={styles.fieldset}>
                    <legend className={styles.label}>
                      Ease-of-use rating (1 to 5) <span className={styles.required} aria-hidden="true">*</span>
                    </legend>
                    <div
                      className={styles.ratingGrid}
                      role="radiogroup"
                      aria-describedby={validationErrors.easeRating ? 'feedback-rating-error' : undefined}
                    >
                      {EASE_RATINGS.map((rating) => (
                        <label
                          key={rating.value}
                          htmlFor={`ease-rating-${rating.value}`}
                          className={`${styles.ratingChip} ${
                            feedbackValues.easeRating === rating.value ? styles.ratingChipSelected : ''
                          }`}
                        >
                          <input
                            id={`ease-rating-${rating.value}`}
                            type="radio"
                            name="easeRating"
                            value={rating.value}
                            checked={feedbackValues.easeRating === rating.value}
                            onChange={(e) => updateFeedbackField('easeRating', e.target.value)}
                            className={styles.srOnlyInput}
                          />
                          <span className={styles.ratingNum}>{rating.value}</span>
                          <span className={styles.ratingText}>{rating.label}</span>
                        </label>
                      ))}
                    </div>
                    {renderFieldError('easeRating', 'feedback-rating-error')}
                  </fieldset>

                  <div className={styles.fieldGroup}>
                    <div className={styles.labelRow}>
                      <label htmlFor="feedback-worked-well" className={styles.label}>
                        What worked well <span className={styles.required} aria-hidden="true">*</span>
                      </label>
                      <span className={styles.charCount}>
                        {feedbackValues.workedWell.length} / {FEEDBACK_TEXT_LIMITS.longTextMax}
                      </span>
                    </div>
                    <textarea
                      id="feedback-worked-well"
                      rows={3}
                      maxLength={FEEDBACK_TEXT_LIMITS.longTextMax}
                      className={`${styles.textarea} ${validationErrors.workedWell ? styles.inputError : ''}`}
                      placeholder="e.g., Merging lecture PDFs finished fast without uploading anywhere..."
                      value={feedbackValues.workedWell}
                      onChange={(e) => updateFeedbackField('workedWell', e.target.value)}
                      aria-invalid={Boolean(validationErrors.workedWell)}
                      aria-describedby={validationErrors.workedWell ? 'feedback-worked-error' : undefined}
                    />
                    {renderFieldError('workedWell', 'feedback-worked-error')}
                  </div>

                  <div className={styles.fieldGroup}>
                    <div className={styles.labelRow}>
                      <label htmlFor="feedback-could-improve" className={styles.label}>
                        What could be improved
                      </label>
                      <span className={styles.charCount}>
                        {feedbackValues.couldImprove.length} / {FEEDBACK_TEXT_LIMITS.longTextMax}
                      </span>
                    </div>
                    <textarea
                      id="feedback-could-improve"
                      rows={3}
                      maxLength={FEEDBACK_TEXT_LIMITS.longTextMax}
                      className={`${styles.textarea} ${validationErrors.couldImprove ? styles.inputError : ''}`}
                      placeholder="e.g., Button spacing on mobile felt slightly tight when rotating pages..."
                      value={feedbackValues.couldImprove}
                      onChange={(e) => updateFeedbackField('couldImprove', e.target.value)}
                      aria-invalid={Boolean(validationErrors.couldImprove)}
                      aria-describedby={validationErrors.couldImprove ? 'feedback-improve-error' : undefined}
                    />
                    {renderFieldError('couldImprove', 'feedback-improve-error')}
                  </div>

                  <div className={styles.fieldGroup}>
                    <div className={styles.labelRow}>
                      <label htmlFor="feedback-suggestions" className={styles.label}>
                        Optional suggestions or missing tools
                      </label>
                      <span className={styles.charCount}>
                        {feedbackValues.suggestions.length} / {FEEDBACK_TEXT_LIMITS.longTextMax}
                      </span>
                    </div>
                    <textarea
                      id="feedback-suggestions"
                      rows={2}
                      maxLength={FEEDBACK_TEXT_LIMITS.longTextMax}
                      className={`${styles.textarea} ${validationErrors.suggestions ? styles.inputError : ''}`}
                      placeholder="Any workflow shortcuts or tools that would save time for assignments..."
                      value={feedbackValues.suggestions}
                      onChange={(e) => updateFeedbackField('suggestions', e.target.value)}
                      aria-invalid={Boolean(validationErrors.suggestions)}
                    />
                    {renderFieldError('suggestions', 'feedback-suggestions-error')}
                  </div>
                </>
              ) : (
                <>
                  <div className={styles.formRow}>
                    <div className={styles.fieldGroup}>
                      <label htmlFor="issue-tool-affected" className={styles.label}>
                        Tool affected <span className={styles.required} aria-hidden="true">*</span>
                      </label>
                      <select
                        id="issue-tool-affected"
                        className={`${styles.select} ${validationErrors.toolAffected ? styles.inputError : ''}`}
                        value={issueValues.toolAffected}
                        onChange={(e) => updateIssueField('toolAffected', e.target.value)}
                        aria-invalid={Boolean(validationErrors.toolAffected)}
                        aria-describedby={validationErrors.toolAffected ? 'issue-tool-error' : undefined}
                      >
                        {toolOptions}
                      </select>
                      {renderFieldError('toolAffected', 'issue-tool-error')}
                    </div>

                    <div className={styles.fieldGroup}>
                      <label htmlFor="issue-category" className={styles.label}>
                        Issue category <span className={styles.required} aria-hidden="true">*</span>
                      </label>
                      <select
                        id="issue-category"
                        className={`${styles.select} ${validationErrors.issueCategory ? styles.inputError : ''}`}
                        value={issueValues.issueCategory}
                        onChange={(e) => updateIssueField('issueCategory', e.target.value)}
                        aria-invalid={Boolean(validationErrors.issueCategory)}
                        aria-describedby={validationErrors.issueCategory ? 'issue-category-error' : undefined}
                      >
                        <option value="">Select category...</option>
                        {ISSUE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                      {renderFieldError('issueCategory', 'issue-category-error')}
                    </div>
                  </div>

                  <div className={styles.formRow}>
                    <div className={styles.fieldGroup}>
                      <label htmlFor="issue-frequency" className={styles.label}>
                        Frequency of occurrence
                      </label>
                      <select
                        id="issue-frequency"
                        className={`${styles.select} ${validationErrors.frequency ? styles.inputError : ''}`}
                        value={issueValues.frequency}
                        onChange={(e) => updateIssueField('frequency', e.target.value)}
                        aria-invalid={Boolean(validationErrors.frequency)}
                        aria-describedby={validationErrors.frequency ? 'issue-frequency-error' : undefined}
                      >
                        <option value="">Select frequency...</option>
                        {ISSUE_FREQUENCIES.map((freq) => (
                          <option key={freq} value={freq}>
                            {freq}
                          </option>
                        ))}
                      </select>
                      {renderFieldError('frequency', 'issue-frequency-error')}
                    </div>

                    <fieldset className={styles.fieldset}>
                      <legend className={styles.label}>
                        Severity <span className={styles.required} aria-hidden="true">*</span>
                      </legend>
                      <div
                        className={styles.severityGrid}
                        role="radiogroup"
                        aria-describedby={validationErrors.severity ? 'issue-severity-error' : undefined}
                      >
                        {ISSUE_SEVERITIES.map((sev) => (
                          <label
                            key={sev.value}
                            htmlFor={`severity-${sev.value}`}
                            title={sev.description}
                            className={`${styles.choiceChip} ${
                              issueValues.severity === sev.value ? styles.choiceChipSelected : ''
                            }`}
                          >
                            <input
                              id={`severity-${sev.value}`}
                              type="radio"
                              name="severity"
                              value={sev.value}
                              checked={issueValues.severity === sev.value}
                              onChange={(e) => updateIssueField('severity', e.target.value)}
                              className={styles.srOnlyInput}
                            />
                            <span>{sev.label}</span>
                          </label>
                        ))}
                      </div>
                      {renderFieldError('severity', 'issue-severity-error')}
                    </fieldset>
                  </div>

                  <div className={styles.fieldGroup}>
                    <div className={styles.labelRow}>
                      <label htmlFor="issue-what-happened" className={styles.label}>
                        Description of what happened <span className={styles.required} aria-hidden="true">*</span>
                      </label>
                      <span className={styles.charCount}>
                        {issueValues.whatHappened.length} / {FEEDBACK_TEXT_LIMITS.longTextMax}
                      </span>
                    </div>
                    <textarea
                      id="issue-what-happened"
                      rows={3}
                      maxLength={FEEDBACK_TEXT_LIMITS.longTextMax}
                      className={`${styles.textarea} ${validationErrors.whatHappened ? styles.inputError : ''}`}
                      placeholder="Summarize what you were trying to do and where it broke (do not paste document text or filenames)..."
                      value={issueValues.whatHappened}
                      onChange={(e) => updateIssueField('whatHappened', e.target.value)}
                      aria-invalid={Boolean(validationErrors.whatHappened)}
                      aria-describedby={validationErrors.whatHappened ? 'issue-happened-error' : undefined}
                    />
                    {renderFieldError('whatHappened', 'issue-happened-error')}
                  </div>

                  <div className={styles.formRow}>
                    <div className={styles.fieldGroup}>
                      <div className={styles.labelRow}>
                        <label htmlFor="issue-expected" className={styles.label}>
                          Expected behaviour
                        </label>
                        <span className={styles.charCount}>
                          {issueValues.expectedBehaviour.length} / {FEEDBACK_TEXT_LIMITS.longTextMax}
                        </span>
                      </div>
                      <textarea
                        id="issue-expected"
                        rows={2}
                        maxLength={FEEDBACK_TEXT_LIMITS.longTextMax}
                        className={`${styles.textarea} ${validationErrors.expectedBehaviour ? styles.inputError : ''}`}
                        placeholder="What did you expect to happen?"
                        value={issueValues.expectedBehaviour}
                        onChange={(e) => updateIssueField('expectedBehaviour', e.target.value)}
                      />
                      {renderFieldError('expectedBehaviour', 'issue-expected-error')}
                    </div>

                    <div className={styles.fieldGroup}>
                      <div className={styles.labelRow}>
                        <label htmlFor="issue-actual" className={styles.label}>
                          Actual behaviour
                        </label>
                        <span className={styles.charCount}>
                          {issueValues.actualBehaviour.length} / {FEEDBACK_TEXT_LIMITS.longTextMax}
                        </span>
                      </div>
                      <textarea
                        id="issue-actual"
                        rows={2}
                        maxLength={FEEDBACK_TEXT_LIMITS.longTextMax}
                        className={`${styles.textarea} ${validationErrors.actualBehaviour ? styles.inputError : ''}`}
                        placeholder="What happened instead?"
                        value={issueValues.actualBehaviour}
                        onChange={(e) => updateIssueField('actualBehaviour', e.target.value)}
                      />
                      {renderFieldError('actualBehaviour', 'issue-actual-error')}
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <div className={styles.labelRow}>
                      <label htmlFor="issue-steps" className={styles.label}>
                        Steps to reproduce
                      </label>
                      <span className={styles.charCount}>
                        {issueValues.stepsToReproduce.length} / {FEEDBACK_TEXT_LIMITS.longTextMax}
                      </span>
                    </div>
                    <textarea
                      id="issue-steps"
                      rows={3}
                      maxLength={FEEDBACK_TEXT_LIMITS.longTextMax}
                      className={`${styles.textarea} ${validationErrors.stepsToReproduce ? styles.inputError : ''}`}
                      placeholder="1. Open tool... 2. Select 3-page PDF... 3. Tap Download..."
                      value={issueValues.stepsToReproduce}
                      onChange={(e) => updateIssueField('stepsToReproduce', e.target.value)}
                    />
                    {renderFieldError('stepsToReproduce', 'issue-steps-error')}
                  </div>
                </>
              )}

              {/* Optional Contact Email */}
              <div className={styles.contactCard}>
                <div className={styles.fieldGroup}>
                  <label htmlFor={`${activePath}-contact-email`} className={styles.label}>
                    Optional contact email (leave blank to stay anonymous)
                  </label>
                  <input
                    id={`${activePath}-contact-email`}
                    type="email"
                    maxLength={FEEDBACK_TEXT_LIMITS.emailMax}
                    className={`${styles.input} ${validationErrors.contactEmail ? styles.inputError : ''}`}
                    placeholder="you@example.com (optional)"
                    value={currentValues.contactEmail}
                    onChange={(e) =>
                      activePath === 'issue'
                        ? updateIssueField('contactEmail', e.target.value)
                        : updateFeedbackField('contactEmail', e.target.value)
                    }
                    aria-invalid={Boolean(validationErrors.contactEmail)}
                    aria-describedby={`${activePath}-email-hint`}
                  />
                  <span id={`${activePath}-email-hint`} className={styles.helperText}>
                    Adding an email makes this submission non-anonymous and is only used if we need clarification on your feedback.
                  </span>
                  {renderFieldError('contactEmail', `${activePath}-email-error`)}
                </div>
              </div>

              {/* Automatic Minimal Technical Context Preview */}
              <div className={styles.contextPanel} role="region" aria-label="Technical context included">
                <div className={styles.contextHeader}>
                  <Icon name="eye" size={16} aria-hidden="true" />
                  <strong>Automatic diagnostic context (visible, zero files)</strong>
                </div>
                <p className={styles.contextSubtitle}>
                  Included automatically to help diagnose device and browser bugs. No document filenames, PDF text,
                  passwords, or cookies are collected.
                </p>
                <dl className={styles.contextGrid}>
                  <div className={styles.contextItem}>
                    <dt>App Version</dt>
                    <dd>{technicalContext.appVersion}</dd>
                  </div>
                  <div className={styles.contextItem}>
                    <dt>Browser</dt>
                    <dd>{technicalContext.browser}</dd>
                  </div>
                  <div className={styles.contextItem}>
                    <dt>OS</dt>
                    <dd>{technicalContext.osCategory}</dd>
                  </div>
                  <div className={styles.contextItem}>
                    <dt>Device</dt>
                    <dd>{technicalContext.deviceCategory}</dd>
                  </div>
                  <div className={styles.contextItem}>
                    <dt>Viewport</dt>
                    <dd>{technicalContext.viewport}</dd>
                  </div>
                  <div className={styles.contextItem}>
                    <dt>Tool Route</dt>
                    <dd>{technicalContext.toolRoute}</dd>
                  </div>
                  <div className={styles.contextItem}>
                    <dt>Timestamp</dt>
                    <dd>{technicalContext.timestamp}</dd>
                  </div>
                </dl>
              </div>

              {/* Friendly Submission Error Banner */}
              {submissionState?.status === 'error' && (
                <div className={styles.errorBanner} role="alert">
                  <Icon name="alert-circle" size={18} aria-hidden="true" />
                  <div>
                    <strong>{submissionState.errorMessage || "We couldn't submit your feedback. Please try again."}</strong>
                    <p>Your entered notes were kept safely above. You can retry sending or copy the summary below.</p>
                  </div>
                </div>
              )}

              {/* Primary Submit Controls */}
              <div className={styles.actionsBar}>
                <div className={styles.primaryAction}>
                  {(onSubmitFeedback || formDestination.isConfigured) ? (
                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      disabled={isSubmitting}
                    >
                      <span>
                        {isSubmitting
                          ? activePath === 'issue'
                            ? 'Sending issue report...'
                            : 'Sending feedback...'
                          : activePath === 'issue'
                            ? 'Send issue report'
                            : 'Send feedback'}
                      </span>
                      <Icon name="arrow-right" size={18} aria-hidden="true" />
                    </Button>
                  ) : (
                    <a href={directMailtoHref || simpleMailtoHref} className={styles.mailtoPrimary}>
                      <span>Email Beta Team (not anonymous)</span>
                      <Icon name="arrow-right" size={18} aria-hidden="true" />
                    </a>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={() => copyTextSafely(formattedReport)}
                  >
                    <Icon name={copiedState ? 'check' : 'file'} size={16} aria-hidden="true" />
                    <span>{copiedState ? 'Summary copied' : 'Copy summary'}</span>
                  </Button>
                </div>

                {/* External Google Form Honest Hand-off Notice */}
                {submissionState?.status === 'external-opened' && formDestination.url && (
                  <div className={styles.handoffBox} role="status" aria-live="polite">
                    <strong>
                      Google Form opened in a new tab{submissionState.copied ? ' (summary copied to clipboard)' : ''}.
                    </strong>
                    <p>
                      To complete your submission, paste any details needed and press <strong>Submit</strong> inside the
                      Google Form tab. If it didn&apos;t appear, use{' '}
                      <a
                        href={formDestination.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.inlineLink}
                      >
                        Open Google Form
                      </a>
                      .
                    </p>
                  </div>
                )}

                {submissionState?.status === 'external-blocked' && formDestination.url && (
                  <div className={styles.handoffBox} role="alert">
                    <strong>
                      Your browser blocked opening the new tab
                      {submissionState.copied ? ', so your summary was copied to the clipboard.' : '.'}
                    </strong>
                    <p>
                      Click{' '}
                      <a
                        href={formDestination.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.inlineLink}
                      >
                        Open Google Form
                      </a>{' '}
                      directly to finish submitting.
                    </p>
                  </div>
                )}

                {formDestination.mode === 'external-form' && !onSubmitFeedback && !submissionState && (
                  <p className={styles.destinationHint}>
                    Submitting copies your summary and opens our anonymous beta Google Form in a new tab.
                  </p>
                )}
              </div>
            </form>
          )}

          {/* Clearly Labeled Non-Anonymous Email Fallback */}
          {supportEmail && (
            <div className={styles.fallbackSection}>
              <h3 className={styles.fallbackTitle}>Alternative Contact (Non-Anonymous)</h3>
              <p className={styles.fallbackDesc}>
                If you cannot access the form link or prefer email, write to <code>{supportEmail}</code>. Please note:
                email reveals your sender address and is not anonymous.
              </p>
              <a href={directMailtoHref || simpleMailtoHref} className={styles.mailtoLink}>
                <span>Contact the team by email (not anonymous)</span>
                <Icon name="arrow-right" size={16} aria-hidden="true" />
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
