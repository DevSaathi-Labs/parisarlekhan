{/* TODO: legal review */}
import Link from 'next/link';
import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import styles from '@/app/static-page.module.css';

export const metadata = buildPageMetadata({
  title: 'Privacy Policy — Parisar Lekhan | DevSaathi Labs',
  description:
    'Read the Parisar Lekhan Privacy Policy: PDF and Smart Assignment files are processed locally inside your browser with zero server uploads.',
  path: '/tools/privacy',
});

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: 'Privacy Policy — Parisar Lekhan',
  url: `${SITE_CONFIG.canonicalUrl}/tools/privacy`,
};

export default function ParisarLekhanPrivacyPage() {
  return (
    <article className={styles.container}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <header className={styles.header}>
        <div className={styles.pill}>Parisar Lekhan · Privacy</div>
        <h1 className={styles.title}>Privacy Policy</h1>
        <p className={styles.subtitle}>
          Last updated: 2026-12-14. Your documents stay on your device. Here is how Parisar Lekhan handles your data.
        </p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>1. Local In-Browser Document Processing</h2>
        <p className={styles.paragraph}>
          Parisar Lekhan processes PDF files, images, and Smart Assignment builds directly inside your web browser. When you open a document tool:
        </p>
        <ul className={styles.bulletList}>
          <li>Files are read and processed locally on your device using browser memory.</li>
          <li>Document contents, text, images, and page data are not uploaded to DevSaathi Labs servers or sent to external processing APIs.</li>
          <li>Temporary processing buffers live in browser memory during your session and are released by your browser when you close or refresh the tab.</li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>2. Browser Storage &amp; Offline App Shell</h2>
        <p className={styles.paragraph}>
          You can use all Parisar Lekhan tools without creating an account. Only two local browser storage mechanisms are used on your device:
        </p>
        <ul className={styles.bulletList}>
          <li>
            <strong>Theme preference:</strong> Your chosen color theme (<code>dark</code>, <code>light</code>, or <code>system</code>) is saved in <code>localStorage</code>.
          </li>
          <li>
            <strong>Smart Assignment profiles:</strong> Optional saved student/academic header presets are stored locally in your browser&rsquo;s <code>localStorage</code> so you do not have to re-type them. Clearing browser site data removes them.
          </li>
          <li>
            <strong>Service worker cache:</strong> Static application shell files (HTML, CSS, JS, and tool icons) may be cached locally by your browser&rsquo;s service worker for offline reliability. User documents are never cached in the service worker.
          </li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>3. Hosting Logs &amp; Parent Company Policy</h2>
        <p className={styles.paragraph}>
          Standard hosting access logs (IP address, browser type, requested page URL, timestamp) may be processed by our hosting provider for delivery and security. [TO CONFIRM: exact hosting provider log retention window]
        </p>
        <p className={styles.paragraph}>
          See also the{' '}
          <Link href="/privacy" className={styles.inlineLink}>
            DevSaathi Labs Privacy Policy
          </Link>{' '}
          and the{' '}
          <Link href="/tools/contact" className={styles.inlineLink}>
            Parisar Lekhan Contact page
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
