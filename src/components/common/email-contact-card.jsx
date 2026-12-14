'use client';

import { useState } from 'react';
import { SITE_CONFIG } from '@/config/site.js';
import styles from './email-contact-card.module.css';

export function EmailContactCard({
  subjectPrefix = '[DevSaathi Labs] ',
  heading = 'Write directly to us',
  description = 'Questions, feedback, or corrections? Email the team directly.',
  note,
}) {
  const [copied, setCopied] = useState(false);
  const email = SITE_CONFIG.supportEmail;
  const mailtoHref = `mailto:${email}?subject=${encodeURIComponent(subjectPrefix)}`;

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
    <div className={styles.card}>
      <h2 className={styles.heading}>{heading}</h2>
      <p className={styles.description}>{description}</p>
      <div className={styles.actionRow}>
        <a href={mailtoHref} className={styles.emailLink}>
          {email}
        </a>
        <button
          type="button"
          onClick={handleCopy}
          className={styles.copyBtn}
          aria-live="polite"
        >
          {copied ? 'Copied' : 'Copy email'}
        </button>
      </div>
      {note && <p className={styles.note}>{note}</p>}
    </div>
  );
}
