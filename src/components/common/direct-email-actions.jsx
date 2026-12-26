'use client';

import { useState } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import styles from './direct-email-actions.module.css';

/**
 * Direct-email contact actions that work seamlessly whether or not a user
 * has a default desktop mail app configured:
 * - Primary circular low-opacity Momentum Orange pill triggers `mailto:`
 * - Email address triggers `mailto:`
 * - Subtle secondary links open Gmail Web compose or copy the address in 1 click
 *
 * @param {{ email: string, subject?: string }} props
 */
export function DirectEmailActions({
  email,
  subject = 'Hello DevSaathi Labs',
}) {
  const [copied, setCopied] = useState(false);

  const encodedSubject = encodeURIComponent(subject);
  const mailtoHref = `mailto:${email}?subject=${encodedSubject}`;
  const gmailHref = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodedSubject}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className={styles.wrapper}>
      <a
        href={mailtoHref}
        className={styles.primaryPill}
        aria-label={`Open your email app to write directly to ${email}`}
        suppressHydrationWarning
      >
        <span>Write directly to us</span>
        <span className={styles.arrow} aria-hidden="true">
          &rarr;
        </span>
      </a>

      <a
        href={mailtoHref}
        className={styles.emailLink}
        aria-label={`Email ${email}`}
        suppressHydrationWarning
      >
        {email}
      </a>

      <div className={styles.helperRow}>
        <a
          href={gmailHref}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.helperLink}
        >
          Open in Gmail
        </a>
        <span className={styles.dot} aria-hidden="true">
          ·
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className={styles.helperButton}
          aria-live="polite"
          suppressHydrationWarning
        >
          {copied ? (
            <>
              <Icon name="check" size={13} aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            'Copy email'
          )}
        </button>
      </div>
    </div>
  );
}
