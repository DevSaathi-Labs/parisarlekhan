{/* TODO: legal review */}
import Link from 'next/link';
import { buildPageMetadata } from '@/config/site.js';
import styles from '@/app/static-page.module.css';

export const metadata = buildPageMetadata({
  title: 'Terms — Studo | DevSaathi Labs',
  description:
    'Read the Studo Terms of Use: Studo is an independent student-offer discovery directory and providers handle verification directly.',
  path: '/offers/terms',
});

export default function StudoTermsPage() {
  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.pill}>Studo · Terms</div>
        <h1 className={styles.title}>Terms</h1>
        <p className={styles.subtitle}>
          Last updated: 2026-12-14. Terms governing the use of Studo student offer discovery.
        </p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>1. Independent Discovery Directory</h2>
        <p className={styles.paragraph}>
          Studo helps students discover company-provided student discounts, credits, and educational plans. DevSaathi Labs does not issue discounts, verify student identity, process payments, or guarantee offer availability.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>2. Provider Terms &amp; Eligibility</h2>
        <p className={styles.paragraph}>
          All eligibility criteria, regional restrictions, renewal pricing, and verification methods are controlled solely by the respective provider. Always review the provider&rsquo;s official terms page before claiming an offer or entering payment details.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>3. Accuracy &amp; Disclaimer</h2>
        <p className={styles.paragraph}>
          While we review official sources periodically (described on{' '}
          <Link href="/offers/how-we-verify" className={styles.inlineLink}>
            How we verify
          </Link>
          ), third-party offers can change or expire without notice. Studo is provided &ldquo;AS IS&rdquo; without warranties of accuracy or continued availability.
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
          <Link href="/offers/contact" className={styles.inlineLink}>
            Studo Contact
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
