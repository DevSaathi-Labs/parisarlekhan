import { Suspense } from 'react';
import { buildPageMetadata } from '@/config/site.js';
import { OffersDirectoryClient } from '@/components/offers/offers-directory-client.jsx';
import styles from '@/components/offers/offers-pages.module.css';

export const metadata = {
  ...buildPageMetadata({
    title: 'Offer Categories — Studo | DevSaathi Labs',
    description:
      'Browse Studo student discounts and free academic plans organized by category across developer tools, cloud, design, productivity, and learning.',
    path: '/offers/category',
  }),
  title: {
    absolute: 'Offer Categories — Studo | DevSaathi Labs',
  },
};

function CategoryOffersFallback() {
  return (
    <div className={styles.pageWrap}>
      <section className={styles.heroBandPlain}>
        <div className={styles.container}>
          <span className={styles.eyebrow}>
            <span className={styles.brandCase}>Studo</span> · CATEGORIES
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

export default function CategoryOffersPage() {
  return (
    <Suspense fallback={<CategoryOffersFallback />}>
      <OffersDirectoryClient mode="category" />
    </Suspense>
  );
}
