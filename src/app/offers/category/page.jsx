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
      <section className={styles.heroBand}>
        <div className={styles.container}>
          <span className={styles.eyebrow}>
            <span className={styles.brandCase}>Studo</span> · CATEGORY VIEW
          </span>
          <h1 className={styles.pageTitle}>Offers by category</h1>
          <p className={styles.pageSubtitle}>
            Loading offer categories and verified student discounts.
          </p>
        </div>
      </section>
      <div className={styles.contentBand}>
        <div className={styles.container}>
          <h2 className={styles.sectionHeading}>Category results</h2>
        </div>
      </div>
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
