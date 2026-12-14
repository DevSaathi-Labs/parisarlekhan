{/* TODO: legal review */}
import Link from 'next/link';
import { buildPageMetadata } from '@/config/site.js';
import styles from '@/app/static-page.module.css';

export const metadata = buildPageMetadata({
  title: 'Privacy Policy — Studo | DevSaathi Labs',
  description:
    'Read the Studo Privacy Policy: how Studo handles public student offer browsing, filter preferences, and outbound provider links.',
  path: '/offers/privacy',
});

export default function StudoPrivacyPage() {
  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.pill}>Studo · Privacy</div>
        <h1 className={styles.title}>Privacy Policy</h1>
        <p className={styles.subtitle}>
          Last updated: 2026-12-14. How Studo handles browsing data, issue reports, and outbound links.
        </p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>1. Public Browsing Without an Account</h2>
        <p className={styles.paragraph}>
          Studo is a student-offer discovery directory. You can search, filter, and read offer details without creating an account, signing in, or submitting student ID documents to DevSaathi Labs.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>2. Catalog Queries &amp; Issue Reports</h2>
        <p className={styles.paragraph}>
          When you browse Studo, your browser queries our read-only offer catalog hosted on Supabase (<code>supabase.co</code>) to load published listings, categories, and verification metadata. Search terms and filter selections may appear in URL query parameters (such as <code>?q=</code>, <code>?country=</code>, or <code>?page=</code>) in your browser.
        </p>
        <p className={styles.paragraph}>
          If you submit an offer correction via{' '}
          <Link href="/offers/report" className={styles.inlineLink}>
            Report an issue
          </Link>
          , the report text and offer reference you provide are stored so our team can review the listing.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>3. Outbound Links to Official Providers</h2>
        <p className={styles.paragraph}>
          When you click a claim link to visit an official provider website, you leave Studo. Any student verification (such as college email, document upload, SheerID, UNiDAYS, Student Beans, or GitHub Education) is handled directly by that provider under their own privacy policy and terms.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>4. Parent Company Policy</h2>
        <p className={styles.paragraph}>
          Read the{' '}
          <Link href="/privacy" className={styles.inlineLink}>
            DevSaathi Labs Privacy Policy
          </Link>{' '}
          for website-wide hosting logs and theme preference details, or visit{' '}
          <Link href="/offers/contact" className={styles.inlineLink}>
            Studo Contact
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
