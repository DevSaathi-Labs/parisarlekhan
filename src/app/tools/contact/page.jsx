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
        <h1 className={styles.title}>Contact</h1>
        <p className={styles.subtitle}>
          Need help with a PDF tool or Smart Assignment? Write directly to the Parisar Lekhan team.
        </p>
      </header>

      <section className={styles.section}>
        <EmailContactCard
          subjectPrefix="[Parisar Lekhan] "
          heading="Report an issue or send a message"
          description="Pick a topic and write to the team directly. Your email app opens pre-filled with your message."
          topics={['Bug report', 'Browser issue', 'Feature idea', 'Tool question']}
          subjectPlaceholder="e.g. Merge PDF issue on Chrome"
          messagePlaceholder="Tell us which tool you used, what happened, and what you expected..."
          note="Because Parisar Lekhan processes files locally without uploads, never attach confidential documents or student records."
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
