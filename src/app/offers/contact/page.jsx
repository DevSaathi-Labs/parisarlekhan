{/* TODO: legal review */}
import Link from 'next/link';
import { buildPageMetadata } from '@/config/site.js';
import { EmailContactCard } from '@/components/common/email-contact-card.jsx';
import styles from '@/app/static-page.module.css';

export const metadata = buildPageMetadata({
  title: 'Contact — Studo | DevSaathi Labs',
  description:
    'Contact the Studo team at DevSaathi Labs for student offer questions, eligibility corrections, or directory feedback by email.',
  path: '/offers/contact',
});

export default function StudoContactPage() {
  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.pill}>Studo · Contact</div>
        <h1 className={styles.title}>Contact</h1>
        <p className={styles.subtitle}>
          Found an outdated offer or have a question about Studo? Write directly to our team.
        </p>
      </header>

      <section className={styles.section}>
        <EmailContactCard
          subjectPrefix="[Studo] "
          heading="Studo Directory Contact"
          description="Email us with questions, provider corrections, or new student offer suggestions."
          note="Student verification and account eligibility are handled directly by each offer provider."
        />
      </section>

      <section className={styles.section}>
        <p className={styles.paragraph}>
          To flag a specific listing directly in the catalog, you can also use{' '}
          <Link href="/offers/report" className={styles.inlineLink}>
            Report an offer issue
          </Link>{' '}
          or visit the{' '}
          <Link href="/contact" className={styles.inlineLink}>
            DevSaathi Labs Contact page
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
