{/* TODO: legal review */}
import Link from 'next/link';
import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import { EmailContactCard } from '@/components/common/email-contact-card.jsx';
import styles from '@/app/static-page.module.css';

export const metadata = buildPageMetadata({
  title: 'Contact — Parisar Lekhan | DevSaathi Labs',
  description:
    'Contact the Parisar Lekhan team at DevSaathi Labs for PDF tool questions, Smart Assignment support, or bug reports by email.',
  path: '/tools/contact',
});

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'ContactPage',
  name: 'Contact — Parisar Lekhan',
  url: `${SITE_CONFIG.canonicalUrl}/tools/contact`,
};

export default function ParisarLekhanContactPage() {
  return (
    <article className={styles.container}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <header className={styles.header}>
        <div className={styles.pill}>Parisar Lekhan · Contact</div>
        <h1 className={styles.title}>Contact</h1>
        <p className={styles.subtitle}>
          Need help with a PDF tool or Smart Assignment? Write directly to the Parisar Lekhan team.
        </p>
      </header>

      <section className={styles.section}>
        <EmailContactCard
          subjectPrefix="[Parisar Lekhan] "
          heading="Parisar Lekhan Support"
          description="Email us for bug reports, browser compatibility issues, or feature suggestions."
          note="Because Parisar Lekhan processes files locally without uploads, never attach confidential documents or student records to support emails."
        />
      </section>

      <section className={styles.section}>
        <p className={styles.paragraph}>
          For company-wide inquiries, visit the{' '}
          <Link href="/contact" className={styles.inlineLink}>
            DevSaathi Labs Contact page
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
