import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import styles from '../static-page.module.css';

export const metadata = buildPageMetadata({
  title: 'About',
  description: 'Learn about DevSaathi Labs engineering principles, zero-upload local PDF architecture, and browser-first document utilities.',
  path: '/about',
});

export default function AboutPage() {
  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.pill}>About the Platform</div>
        <h1 className={styles.title}>Engineered for Local Performance</h1>
        <p className={styles.subtitle}>
          ParisarLekhan is a browser-first document utility platform designed to perform common PDF tasks fast, reliably, and without cloud transmission.
        </p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Why Browser-First?</h2>
        <p className={styles.paragraph}>
          Most online PDF converters transmit your sensitive documents, financial reports, or personal IDs to remote application servers for processing. Even when services claim to delete files immediately, your confidential data is exposed to network transfer, third-party hosting, and remote storage disks.
        </p>
        <p className={styles.paragraph}>
          ParisarLekhan uses standard client-side technologies (the HTML5 File API and browser canvas engines) to execute operations directly in your browser. Your documents never leave your device.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Engineering Principles</h2>
        <div className={styles.principlesGrid}>
          <div className={styles.principleCard}>
            <h3 className={styles.cardTitle}>Client-Side Processing</h3>
            <p className={styles.cardText}>
              All document parsing, page reordering, merging, and image extraction execute locally in memory.
            </p>
          </div>
          <div className={styles.principleCard}>
            <h3 className={styles.cardTitle}>Data Immutability</h3>
            <p className={styles.cardText}>
              Input files are treated as read-only buffers. Every operation yields a new, isolated Blob without mutating the original.
            </p>
          </div>
          <div className={styles.principleCard}>
            <h3 className={styles.cardTitle}>No Accounts or Tracking</h3>
            <p className={styles.cardText}>
              We do not track user activity, maintain databases, require logins, or profile documents.
            </p>
          </div>
          <div className={styles.principleCard}>
            <h3 className={styles.cardTitle}>Honest Capabilities</h3>
            <p className={styles.cardText}>
              We present accurate limitations: compression checks verify actual byte savings, and tools under development remain disabled.
            </p>
          </div>
        </div>
      </section>
    </article>
  );
}
