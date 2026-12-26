{/* TODO: legal review */}
import Link from 'next/link';
import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import styles from '@/app/static-page.module.css';

export const metadata = buildPageMetadata({
  title: 'Terms — Parisar Lekhan | DevSaathi Labs',
  description:
    'Read the Terms of Use for Parisar Lekhan browser-based PDF tools and Smart Assignment workspace provided by DevSaathi Labs.',
  path: '/tools/terms',
});

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: 'Terms — Parisar Lekhan',
  url: `${SITE_CONFIG.canonicalUrl}/tools/terms`,
};

export default function ParisarLekhanTermsPage() {
  return (
    <article className={styles.container}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <header className={styles.header}>
        <div className={styles.pill}>Parisar Lekhan · Terms</div>
        <h1 className={styles.title}>Terms</h1>
        <p className={styles.subtitle}>
          Last updated: 2026-12-14. Terms governing the use of Parisar Lekhan PDF tools and Smart Assignment.
        </p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>1. Client-Side Tool Scope</h2>
        <p className={styles.paragraph}>
          Parisar Lekhan provides browser-based PDF utilities (merging, splitting, organizing, rotating, compressing, converting, and editing) and the Smart Assignment document builder. Processing runs locally on your device.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>2. Your Files &amp; Responsibility</h2>
        <p className={styles.paragraph}>
          You retain full ownership and responsibility for all files and content you process. Because Parisar Lekhan does not transmit or inspect your files, you are responsible for ensuring you have the right to process those documents and for keeping backups of originals.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>3. Browser Limits &amp; Warranty Disclaimer</h2>
        <p className={styles.paragraph}>
          To help prevent browser memory crashes, Parisar Lekhan enforces client-side size limits (such as 150 MB per file, 300 MB combined batch, and 500 pages per document). Tools are provided &ldquo;AS IS&rdquo; without warranties regarding compatibility with malformed or non-standard third-party PDF files.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>4. Related Links</h2>
        <p className={styles.paragraph}>
          See the{' '}
          <Link href="/terms" className={styles.inlineLink}>
            DevSaathi Labs Terms of Service
          </Link>{' '}
          or reach us via{' '}
          <Link href="/tools/contact" className={styles.inlineLink}>
            Parisar Lekhan Contact
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
