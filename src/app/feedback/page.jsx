import { SITE_CONFIG } from '@/config/site.js';
import { FeedbackForm } from '@/components/common/feedback-form.jsx';
import styles from '../static-page.module.css';

export const metadata = {
  title: `Beta Feedback & Bug Report — ${SITE_CONFIG.name}`,
  description: `Report bugs, unexpected behavior, and usability issues during the ${SITE_CONFIG.name} private beta.`,
};

export default function FeedbackPage() {
  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.pill}>Controlled Private Beta</div>
        <h1 className={styles.title}>Beta Feedback &amp; Issue Report</h1>
        <p className={styles.subtitle}>
          Help us test real-world usability and reliability across student workflows. Zero document files required.
        </p>
      </header>

      <section className={styles.section}>
        <FeedbackForm />
      </section>
    </article>
  );
}
