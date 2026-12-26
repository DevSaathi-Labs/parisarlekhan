'use client';

import { useId, useState } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import { SITE_CONFIG } from '@/config/site.js';
import styles from './email-contact-card.module.css';

const DEFAULT_TOPICS = Object.freeze(['Bug report', 'Question', 'Suggestion']);

export function EmailContactCard({
  subjectPrefix = '[DevSaathi Labs] ',
  heading = 'Write directly to us',
  description = 'Questions or feedback? Email the team directly.',
  topics = DEFAULT_TOPICS,
  subjectPlaceholder = 'Brief summary (optional)',
  messagePlaceholder = 'Describe your issue or question...',
  note,
}) {
  const idPrefix = useId();
  const [selectedTopic, setSelectedTopic] = useState(topics[0] || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const email = SITE_CONFIG.supportEmail;

  const trimmedSubject = subject.trim();
  const trimmedMessage = message.trim();
  const composedSubject = [
    subjectPrefix.trim(),
    selectedTopic ? `[${selectedTopic}]` : '',
    trimmedSubject || 'Support request',
  ]
    .filter(Boolean)
    .join(' ');
  const mailtoHref = `mailto:${email}?subject=${encodeURIComponent(composedSubject)}${
    trimmedMessage ? `&body=${encodeURIComponent(trimmedMessage)}` : ''
  }`;
  const gmailHref = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(composedSubject)}${
    trimmedMessage ? `&body=${encodeURIComponent(trimmedMessage)}` : ''
  }`;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!trimmedMessage) {
      setStatusNote('Please write a short description before sending.');
      return;
    }
    setStatusNote('Opening your email app. If nothing opens, copy the message or email below.');
    if (typeof window !== 'undefined') {
      window.location.href = mailtoHref;
    }
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  const handleCopyMessage = async () => {
    const fullText = `To: ${email}\nSubject: ${composedSubject}\n\n${trimmedMessage || ''}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedMsg(true);
      setStatusNote('Copied to clipboard. Paste it into any email app to send.');
      setTimeout(() => setCopiedMsg(false), 2400);
    } catch {
      setCopiedMsg(false);
    }
  };

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={styles.heading}>{heading}</h2>
        <p className={styles.description}>{description}</p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {topics.length > 0 && (
          <div className={styles.fieldGroup}>
            <span className={styles.label}>Topic</span>
            <div className={styles.topicRow} role="radiogroup" aria-label="Message topic">
              {topics.map((topic) => {
                const active = selectedTopic === topic;
                return (
                  <button
                    key={topic}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`${styles.topicPill} ${active ? styles.topicPillActive : ''}`}
                    onClick={() => setSelectedTopic(topic)}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className={styles.fieldGroup}>
          <label htmlFor={`${idPrefix}-subject`} className={styles.label}>
            Subject
          </label>
          <input
            id={`${idPrefix}-subject`}
            type="text"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              if (statusNote) setStatusNote('');
            }}
            placeholder={subjectPlaceholder}
            className={styles.input}
            maxLength={140}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor={`${idPrefix}-message`} className={styles.label}>
            Message
          </label>
          <textarea
            id={`${idPrefix}-message`}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (statusNote) setStatusNote('');
            }}
            placeholder={messagePlaceholder}
            className={styles.textarea}
            rows={4}
            required
          />
        </div>

        <div className={styles.submitRow}>
          <button type="submit" className={styles.primaryBtn}>
            Send message
          </button>
          <a
            href={gmailHref}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.secondaryBtn}
          >
            Open in Gmail
          </a>
          <button
            type="button"
            onClick={handleCopyMessage}
            className={styles.secondaryBtn}
            aria-live="polite"
          >
            {copiedMsg ? (
              <>
                <Icon name="check" size={14} aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              'Copy message'
            )}
          </button>
        </div>

        {statusNote && (
          <p className={styles.statusNote} role="status" aria-live="polite">
            {statusNote}
          </p>
        )}
      </form>

      <div className={styles.divider} />

      <div className={styles.directBar}>
        <div className={styles.directInfo}>
          <span className={styles.directLabel}>Or email directly</span>
          <a href={`mailto:${email}?subject=${encodeURIComponent(subjectPrefix)}`} className={styles.emailLink}>
            {email}
          </a>
        </div>
        <button
          type="button"
          onClick={handleCopyEmail}
          className={styles.copyBtn}
          aria-live="polite"
        >
          {copied ? (
            <>
              <Icon name="check" size={14} aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            'Copy email'
          )}
        </button>
      </div>

      {note && <p className={styles.note}>{note}</p>}
    </div>
  );
}
