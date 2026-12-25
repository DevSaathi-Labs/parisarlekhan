import { Suspense } from 'react';
import { buildPageMetadata } from '@/config/site.js';
import { buildBreadcrumbJsonLd, serializeJsonLd } from '@/lib/seo.js';
import { OffersDirectoryClient } from '@/components/offers/offers-directory-client.jsx';
import { StudoStaticGuide } from '@/components/offers/studo-static-guide.jsx';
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
          <h1 className={styles.pageTitle}>Studo where students find offers worth claiming.</h1>
        </div>
      </section>
    </div>
  );
}

export default function AllOffersPage() {
  const jsonLd = [
    buildBreadcrumbJsonLd([
      { name: 'Home', url: '/' },
      { name: 'Studo', url: '/offers' },
      { name: 'All Offers', url: '/offers/all' },
    ]),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <Suspense fallback={<AllOffersFallback />}>
        <OffersDirectoryClient mode="all" />
      </Suspense>
      <StudoStaticGuide
        heading="About the All Offers directory"
        intro="Search and filter active student offers by country, category, and benefit type. Always review the provider's official eligibility and verification requirements before applying."
      />
    </>
  );
}
