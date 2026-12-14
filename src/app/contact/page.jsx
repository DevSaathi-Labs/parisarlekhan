{/* TODO: legal review */}
import Link from 'next/link';
import { buildPageMetadata } from '@/config/site.js';
import { EmailContactCard } from '@/components/common/email-contact-card.jsx';
import styles from '../static-page.module.css';

export const metadata = buildPageMetadata({
  title: 'Contact — DevSaathi Labs',
  description:
    'Contact DevSaathi Labs directly by email for general inquiries, product feedback, or support for Parisar Lekhan and Studo.',
  path: '/contact',
});

export default function ContactPage() {
  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.pill}>DevSaathi Labs · Contact</div>
        <h1 className={styles.title}>Contact</h1>
        <p className={styles.subtitle}>
          Have a question, idea, or feedback? Write directly to the DevSaathi Labs team.
        </p>
      </header>

      <section className={styles.section}>
        <EmailContactCard
          subjectPrefix="[DevSaathi Labs] "
          heading="General &amp; Company Inquiries"
          description="Use the email address below to reach the DevSaathi Labs team directly."
          note="Response times vary depending on inquiry volume. [TO CONFIRM: expected support response time]"
        />
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Product-Specific Contact</h2>
        <ul className={styles.bulletList}>
          <li>
            <Link href="/tools/contact" className={styles.inlineLink}>
              Contact Parisar Lekhan
            </Link>{' '}
            — PDF tools and Smart Assignment support.
          </li>
          <li>
            <Link href="/offers/contact" className={styles.inlineLink}>
              Contact Studo
            </Link>{' '}
            — Student offer listings and directory feedback.
          </li>
        </ul>
      </section>
    </article>
  );
}
