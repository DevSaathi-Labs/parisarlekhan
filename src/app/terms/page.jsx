import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import styles from '../static-page.module.css';

export const metadata = buildPageMetadata({
  title: 'Terms of Service',
  description: 'Review the Terms of Service governing your use of DevSaathi Labs and ParisarLekhan client-side browser PDF utilities.',
  path: '/terms',
});

export default function TermsPage() {
  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.pill}>Terms of Use</div>
        <h1 className={styles.title}>Terms of Service</h1>
        <p className={styles.subtitle}>
          Guidelines and terms governing your use of the ParisarLekhan website and browser tools.
        </p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>1. Nature of the Service</h2>
        <p className={styles.paragraph}>
          ParisarLekhan provides browser-based, client-side document processing tools (including PDF merging, splitting, reordering, resizing, and conversion). All document parsing, manipulation, and output generation execute solely within your browser using local device memory.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>2. User Responsibility &amp; Input Ownership</h2>
        <p className={styles.paragraph}>
          You retain full ownership, copyright, and responsibility for all files and content processed using ParisarLekhan. Because the platform does not transmit, store, or inspect your documents, you are solely responsible for ensuring you have the legal right to view, modify, merge, or convert the documents you supply.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>3. Local Memory &amp; Platform Boundaries</h2>
        <p className={styles.paragraph}>
          To maintain browser responsiveness and prevent memory crashes, ParisarLekhan enforces local processing thresholds (e.g. 50 MB per file, 100 MB combined batch, and 300 pages per document). You acknowledge that browser memory is governed by your device hardware and operating system constraints.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>4. Disclaimer of Warranty</h2>
        <p className={styles.paragraph}>
          ParisarLekhan is provided on an &quot;AS IS&quot; and &quot;AS AVAILABLE&quot; basis without warranties of any kind, whether express or implied. While tools are engineered with defensive validation and immutability checks, we do not warrant that operation will be uninterrupted, error-free, or compatible with corrupt or non-standard third-party PDF files. Always maintain original backups of your critical documents.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>5. Contact &amp; Inquiries</h2>
        <p className={styles.paragraph}>
          Questions or inquiries regarding these terms may be directed through our <a href="/contact" className={styles.inlineLink}>contact page</a> or sent to <code>{SITE_CONFIG.supportEmail}</code>.
        </p>
      </section>
    </article>
  );
}
