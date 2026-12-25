import { Suspense } from 'react';
import { buildPageMetadata } from '@/config/site.js';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo.js';
import { OffersDirectoryClient } from '@/components/offers/offers-directory-client.jsx';
import { StudoStaticGuide } from '@/components/offers/studo-static-guide.jsx';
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
          <h1 className={styles.pageTitle}>Studo where students find offers worth claiming.</h1>
        </div>
      </section>
    </div>
  );
}

export default function CategoryOffersPage() {
  const jsonLd = [
    buildBreadcrumbJsonLd([
      { name: 'Home', url: '/' },
      { name: 'Studo', url: '/offers' },
      { name: 'Categories', url: '/offers/category' },
    ]),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <Suspense fallback={<CategoryOffersFallback />}>
        <OffersDirectoryClient mode="category" />
      </Suspense>
      <StudoStaticGuide
        heading="Browse student offers by category"
        intro="Explore student software discounts, developer plans, cloud credits, and learning tools grouped by category, starting with offers relevant to students in India."
      />
    </>
  );
}
