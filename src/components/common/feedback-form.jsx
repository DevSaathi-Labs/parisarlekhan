'use client';

import { useState } from 'react';
import { TOOLS_REGISTRY } from '@/config/tools.js';
import { SITE_CONFIG } from '@/config/site.js';
import { Button } from '@/components/common/button.jsx';
import { Icon } from '@/components/common/icon.jsx';
import styles from './feedback.module.css';

export function FeedbackForm({ initialTool = '' }) {
  const [toolUsed, setToolUsed] = useState(initialTool || '');
  const [deviceEnvironment, setDeviceEnvironment] = useState('');
  const [expectedBehavior, setExpectedBehavior] = useState('');
  const [actualBehavior, setActualBehavior] = useState('');
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Auto-detect browser/platform helper for user convenience
  const handleAutoDetectDevice = () => {
    if (typeof window !== 'undefined' && window.navigator) {
      const ua = window.navigator.userAgent;
      const screenRes = `${window.screen.width}x${window.screen.height}`;
      setDeviceEnvironment(`${ua} (${screenRes})`);
    }
  };

  const formattedLogText = `### ParisarLekhan Beta Feedback Report
- **Date**: ${new Date().toISOString()}
- **Tool Used**: ${toolUsed || 'General / None'}
- **Browser & Device**: ${deviceEnvironment || 'Not specified'}
- **What was expected**:
${expectedBehavior || 'N/A'}

- **What actually happened**:
${actualBehavior || 'N/A'}

- **Additional Description**:
${additionalDetails || 'N/A'}

*Note: No document files or sensitive academic/financial records are attached.*`;

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(formattedLogText);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 3000);
    } catch {
      // Fallback if clipboard API is restricted
      setIsCopied(false);
    }
  };

  const handleMailtoSubmit = (e) => {
    e.preventDefault();
    const subject = encodeURIComponent(`[Beta Feedback] ${toolUsed || 'General'} Issue Report`);
    const body = encodeURIComponent(formattedLogText);
    window.location.href = `mailto:${SITE_CONFIG.supportEmail}?subject=${subject}&body=${body}`;
    setIsSubmitted(true);
  };

  return (
    <div className={styles.container}>
      <div className={styles.securityBanner} role="note">
        <Icon name="shield" size={18} className={styles.securityIcon} />
        <div>
          <strong>Privacy Safeguard:</strong> Please do <strong>not</strong> share personal document files, private student or academic work, financial sheets, or passwords. This form only logs interface and tool execution behavior.
        </div>
      </div>

      {isSubmitted ? (
        <div className={styles.successCard} role="status">
          <div className={styles.successIcon}>
            <Icon name="check" size={28} />
          </div>
          <h2 className={styles.successTitle}>Thank you for your feedback!</h2>
          <p className={styles.successDesc}>
            Your email client has been prepared with your structured report. If your email client did not open automatically, you can copy the report below and send it to <code>{SITE_CONFIG.supportEmail}</code>.
          </p>
          <div className={styles.actionRow}>
            <Button variant="secondary" onClick={handleCopyReport}>
              {isCopied ? 'Copied to Clipboard!' : 'Copy Formatted Report'}
            </Button>
            <Button variant="primary" href="/tools">
              Return to Tools
            </Button>
          </div>
        </div>
      ) : (
        <form className={styles.form} onSubmit={handleMailtoSubmit}>
          <div className={styles.fieldGroup}>
            <label htmlFor="toolUsed" className={styles.label}>
              Tool Used <span className={styles.required}>*</span>
            </label>
            <select
              id="toolUsed"
              className={styles.select}
              value={toolUsed}
              onChange={(e) => setToolUsed(e.target.value)}
              required
            >
              <option value="">Select a tool...</option>
              {TOOLS_REGISTRY.map((t) => (
                <option key={t.id} value={t.name}>
                  {t.name} {t.status !== 'available' ? `(${t.status})` : ''}
                </option>
              ))}
              <option value="General Navigation / File Intake">General File Intake / UI</option>
            </select>
          </div>

          <div className={styles.fieldGroup}>
            <div className={styles.labelRow}>
              <label htmlFor="deviceEnv" className={styles.label}>
                Browser &amp; Operating System <span className={styles.required}>*</span>
              </label>
              <button
                type="button"
                className={styles.detectBtn}
                onClick={handleAutoDetectDevice}
              >
                Auto-fill device details
              </button>
            </div>
            <input
              id="deviceEnv"
              type="text"
              className={styles.input}
              placeholder="e.g. Chrome 122 on Windows 11, or Safari on iPhone"
              value={deviceEnvironment}
              onChange={(e) => setDeviceEnvironment(e.target.value)}
              required
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="expected" className={styles.label}>
              What did you expect to happen? <span className={styles.required}>*</span>
            </label>
            <textarea
              id="expected"
              rows={3}
              className={styles.textarea}
              placeholder="e.g. I expected the 3 selected pages to extract into a single clean PDF."
              value={expectedBehavior}
              onChange={(e) => setExpectedBehavior(e.target.value)}
              required
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="actual" className={styles.label}>
              What actually happened? <span className={styles.required}>*</span>
            </label>
            <textarea
              id="actual"
              rows={3}
              className={styles.textarea}
              placeholder="e.g. The split operation showed an error 'Page limit exceeded' even though my document had 4 pages."
              value={actualBehavior}
              onChange={(e) => setActualBehavior(e.target.value)}
              required
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="details" className={styles.label}>
              Additional Context or Error Code (Optional)
            </label>
            <textarea
              id="details"
              rows={2}
              className={styles.textarea}
              placeholder="Any error code shown, steps to reproduce, or notes on document type (e.g. scanned exam paper, syllabus PDF)."
              value={additionalDetails}
              onChange={(e) => setAdditionalDetails(e.target.value)}
            />
          </div>

          <div className={styles.buttonRow}>
            <Button type="submit" variant="primary" size="lg">
              Send via Email ({SITE_CONFIG.supportEmail})
            </Button>
            <Button type="button" variant="secondary" size="lg" onClick={handleCopyReport}>
              {isCopied ? 'Copied to Clipboard!' : 'Copy Formatted Report'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
