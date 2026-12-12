import { Suspense } from 'react';
import { buildPageMetadata } from '@/config/site.js';
import { OffersDirectoryClient } from '@/components/offers/offers-directory-client.jsx';
import styles from '@/components/offers/offers-pages.module.css';

export const metadata = {
  ...buildPageMetadata({
    title: 'All Offers — Studo | DevSaathi Labs',
    description:
      'Search and filter Studo student offers by brand, category, country availability, and benefit type. Read eligibility terms before claiming officially.',
    path: '/offers/all',
  }),
  title: {
    absolute: 'All Offers — Studo | DevSaathi Labs',
  },
};

function AllOffersFallback() {
  return (
    <div className={styles.pageWrap}>
      <section className={styles.heroBand}>
        <div className={styles.container}>
          <span className={styles.eyebrow}>
            <span className={styles.brandCase}>Studo</span> · DIRECTORY
          </span>
          <h1 className={styles.pageTitle}>All student offers</h1>
          <p className={styles.pageSubtitle}>
            Loading verified student discounts, free plans, and filter controls.
          </p>
        </div>
      </section>
      <div className={styles.contentBand}>
        <div className={styles.container}>
          <h2 className={styles.sectionHeading}>Browse published offers</h2>
        </div>
      </div>
    </div>
  );
}

export default function AllOffersPage() {
  return (
    <Suspense fallback={<AllOffersFallback />}>
      <OffersDirectoryClient mode="all" />
    </Suspense>
  );
}
