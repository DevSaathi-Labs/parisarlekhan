import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import { FeedbackForm } from '@/components/common/feedback-form.jsx';
import styles from '../static-page.module.css';

export const metadata = buildPageMetadata({
  title: `Beta Feedback & Bug Report — ${SITE_CONFIG.name}`,
  description: `Report bugs, unexpected behavior, and usability issues during the ${SITE_CONFIG.name} private beta.`,
  path: '/feedback',
});

export default function FeedbackPage() {
  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.pill}>Student Private Beta</div>
        <h1 className={styles.title}>Help us make it better.</h1>
        <p className={styles.subtitle}>
          Your experience matters. Tell us what worked, what didn&apos;t, and what we should improve.
        </p>
      </header>

      <section className={styles.section}>
        <FeedbackForm />
      </section>
    </article>
  );
}
