{/* TODO: legal review */}
import Link from 'next/link';
import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import styles from '../static-page.module.css';

export const metadata = buildPageMetadata({
  title: 'Terms of Service — DevSaathi Labs',
  description:
    'Review the DevSaathi Labs Terms of Service for our parent website and product-specific terms for Parisar Lekhan and Studo.',
  path: '/terms',
});

export default function TermsPage() {
  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.pill}>DevSaathi Labs · Terms</div>
        <h1 className={styles.title}>Terms of Service</h1>
        <p className={styles.subtitle}>
          Last updated: 2026-12-14. General terms for DevSaathi Labs websites and products.
        </p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>1. Scope &amp; Product Terms</h2>
        <p className={styles.paragraph}>
          These terms apply to the DevSaathi Labs website. Product-specific rules also apply when you use our individual tools:
        </p>
        <ul className={styles.bulletList}>
          <li>
            <Link href="/tools/terms" className={styles.inlineLink}>
              Parisar Lekhan Terms
            </Link>{' '}
            — browser-side PDF utilities and Smart Assignment.
          </li>
          <li>
            <Link href="/offers/terms" className={styles.inlineLink}>
              Studo Terms
            </Link>{' '}
            — student-offer discovery directory and external provider links.
          </li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>2. Acceptable Use</h2>
        <p className={styles.paragraph}>
          You agree to use DevSaathi Labs websites lawfully and not to attempt automated abuse, unauthorized access, or disruption of hosting infrastructure.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>3. Disclaimer &amp; Governing Law</h2>
        <p className={styles.paragraph}>
          All DevSaathi Labs websites and tools are provided on an &ldquo;AS IS&rdquo; and &ldquo;AS AVAILABLE&rdquo; basis without warranties of any kind. [TO CONFIRM: legal entity name and governing jurisdiction]
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>4. Contact</h2>
        <p className={styles.paragraph}>
          Questions about these terms may be sent to{' '}
          <a
            href={`mailto:${SITE_CONFIG.supportEmail}?subject=${encodeURIComponent('[DevSaathi Labs] ')}`}
            className={styles.inlineLink}
          >
            {SITE_CONFIG.supportEmail}
          </a>{' '}
          or via our{' '}
          <Link href="/contact" className={styles.inlineLink}>
            contact page
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
