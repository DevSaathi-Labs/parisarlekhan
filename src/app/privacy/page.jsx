{/* TODO: legal review */}
import Link from 'next/link';
import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import styles from '../static-page.module.css';

export const metadata = buildPageMetadata({
  title: 'Privacy Policy — DevSaathi Labs',
  description:
    'Read the DevSaathi Labs Privacy Policy covering our company website and product-specific privacy practices for Parisar Lekhan and Studo.',
  path: '/privacy',
});

export default function PrivacyPage() {
  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.pill}>DevSaathi Labs · Privacy</div>
        <h1 className={styles.title}>Privacy Policy</h1>
        <p className={styles.subtitle}>
          Last updated: 2026-12-14. How DevSaathi Labs handles information across our website and products.
        </p>
        <p className={styles.headerIntro}>
          DevSaathi Labs builds focused digital tools for students and professionals, including Parisar Lekhan and Studo. Each product handles data differently depending on what it does.
        </p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>1. Product-Specific Privacy Policies</h2>
        <p className={styles.paragraph}>
          Please read the policy for the specific product you use:
        </p>
        <ul className={styles.bulletList}>
          <li>
            <Link href="/tools/privacy" className={styles.inlineLink}>
              Parisar Lekhan Privacy Policy
            </Link>{' '}
            — browser-local PDF tools and Smart Assignment processing with zero server uploads.
          </li>
          <li>
            <Link href="/offers/privacy" className={styles.inlineLink}>
              Studo Privacy Policy
            </Link>{' '}
            — public student-offer browsing, issue reporting, and outbound links to official provider sites.
          </li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>2. Website &amp; Infrastructure Logs</h2>
        <p className={styles.paragraph}>
          We do not run third-party advertising trackers or behavioral analytics scripts on DevSaathi Labs websites.
        </p>
        <p className={styles.paragraph}>
          When you request pages or assets, our hosting and infrastructure providers may automatically process standard technical request data such as IP address, browser user-agent, requested URL, and timestamp for delivery, security, and reliability. [TO CONFIRM: exact hosting provider log retention window]
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>3. Browser Preferences</h2>
        <p className={styles.paragraph}>
          We store your chosen theme preference (<code>dark</code>, <code>light</code>, or <code>system</code>) in browser <code>localStorage</code> so your setting persists across visits.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>4. Contact</h2>
        <p className={styles.paragraph}>
          For privacy questions across DevSaathi Labs, email{' '}
          <a
            href={`mailto:${SITE_CONFIG.supportEmail}?subject=${encodeURIComponent('[DevSaathi Labs] ')}`}
            className={styles.inlineLink}
          >
            {SITE_CONFIG.supportEmail}
          </a>{' '}
          or visit our{' '}
          <Link href="/contact" className={styles.inlineLink}>
            contact page
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
