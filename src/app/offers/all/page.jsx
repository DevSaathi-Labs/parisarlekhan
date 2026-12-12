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
      <section className={styles.heroBandPlain}>
        <div className={styles.container}>
          <span className={styles.eyebrow}>
            <span className={styles.brandCase}>Studo</span> · DevSaathi Labs
          </span>
          <h1 className={styles.pageTitle}>Find offers worth claiming.</h1>
          <p className={styles.pageSubtitle}>
            Explore student plans, useful credits and discounts from official providers.
          </p>
        </div>
      </section>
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
