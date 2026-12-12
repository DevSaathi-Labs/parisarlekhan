import { Suspense } from 'react';
import { buildPageMetadata } from '@/config/site.js';
import { OffersHomeClient } from '@/components/offers/offers-home-client.jsx';
import styles from '@/components/offers/offers-pages.module.css';

export const metadata = {
  ...buildPageMetadata({
    title: 'Studo — Find student offers worth claiming | DevSaathi Labs',
    description:
      'Explore student plans, useful credits and discounts from official providers on Studo by DevSaathi Labs.',
    path: '/offers',
  }),
  title: {
    absolute: 'Studo — Find student offers worth claiming | DevSaathi Labs',
  },
};

function OffersHomeFallback() {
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

export default function StudentOffersHomePage() {
  return (
    <Suspense fallback={<OffersHomeFallback />}>
      <OffersHomeClient />
    </Suspense>
  );
}
