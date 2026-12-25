import Link from 'next/link';
import styles from './studo-static-guide.module.css';

export function StudoStaticGuide({
  heading = 'How Studo student offer discovery works',
  intro = 'Studo helps college and university students discover software plans, developer credits, and education discounts from official company programs, with India as the default country view.',
}) {
  return (
    <section className={styles.sectionBand} aria-label="About Studo student offers">
      <div className={styles.container}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>{heading}</h2>
          <p className={styles.sectionSubtitle}>{intro}</p>
        </div>

        <div className={styles.gridTwo}>
          <div className={styles.infoCard}>
            <h3 className={styles.cardTitle}>Eligibility, verification &amp; redemption</h3>
            <p className={styles.cardText}>
              Each listing links to the official provider page. Third-party providers set and update their own eligibility rules, country availability, student ID or academic email verification, and redemption steps.
            </p>
            <p className={styles.cardText}>
              Not every offer is free or available in every country, and Studo does not verify student identity or guarantee activation.
            </p>
          </div>

          <div className={styles.infoCard}>
            <h3 className={styles.cardTitle}>Explore Studo pages</h3>
            <p className={styles.cardText}>
              Browse the full directory, filter by discipline, or read our verification standards before claiming an offer.
            </p>
            <nav aria-label="Studo navigation" className={styles.inlineLinkRow}>
              <Link href="/offers/all" className={styles.inlineLink}>
                All student offers
              </Link>
              <Link href="/offers/category" className={styles.inlineLink}>
                Browse by category
              </Link>
              <Link href="/offers/how-we-verify" className={styles.inlineLink}>
                How we verify offers
              </Link>
              <Link href="/offers/privacy" className={styles.inlineLink}>
                Studo privacy
              </Link>
              <Link href="/offers/terms" className={styles.inlineLink}>
                Studo terms
              </Link>
              <Link href="/offers/contact" className={styles.inlineLink}>
                Contact Studo
              </Link>
            </nav>
          </div>
        </div>
      </div>
    </section>
  );
}
