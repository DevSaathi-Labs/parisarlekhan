import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import styles from '../static-page.module.css';

export const metadata = buildPageMetadata({
  title: 'Contact & Support',
  description: 'Contact DevSaathi Labs for support, questions, or feedback about ParisarLekhan browser-local PDF and document tools.',
  path: '/contact',
});

export default function ContactPage() {
  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.pill}>Get in Touch</div>
        <h1 className={styles.title}>Contact &amp; Support</h1>
        <p className={styles.subtitle}>
          Have feedback, question, or need assistance? Reach out to the ParisarLekhan team.
        </p>
      </header>

      <section className={styles.section}>
        <div className={styles.contactCard}>
          <h2 className={styles.sectionTitle}>Support Inquiries</h2>
          <p className={styles.paragraph}>
            For general questions, bug reports, and browser compatibility inquiries, you can reach out via our designated contact channel:
          </p>
          <div className={styles.contactDetails}>
            <span className={styles.contactLabel}>Contact the team by email (not anonymous):</span>
            <a href={`mailto:${SITE_CONFIG.supportEmail}`} className={styles.inlineLink}>
              {SITE_CONFIG.supportEmail}
            </a>
          </div>
          <div className={styles.contactDetails} style={{ marginTop: '0.5rem' }}>
            <span className={styles.contactLabel}>Anonymous Pilot Feedback:</span>
            <a href="/feedback" className={styles.inlineLink}>Open Pilot Feedback Form</a>
          </div>
          <p className={styles.contactNote}>
            Note: Emailing us exposes your email address and is not anonymous. As ParisarLekhan runs locally in your browser without file uploads, never attach confidential documents or student records to support emails.
          </p>
        </div>
      </section>
    </article>
  );
}
