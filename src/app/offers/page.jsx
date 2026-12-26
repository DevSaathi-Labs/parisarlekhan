import { Suspense } from 'react';
import {
  PAGE_SEO,
  buildBreadcrumbJsonLd,
  buildSoftwareAppJsonLd,
  serializeJsonLd,
} from '@/lib/seo.js';
import { buildPageMetadata } from '@/config/site.js';
import { OffersHomeClient } from '@/components/offers/offers-home-client.jsx';
import styles from '@/components/offers/offers-pages.module.css';

export const metadata = {
  ...buildPageMetadata({
    title: PAGE_SEO.studo.title,
    description: PAGE_SEO.studo.description,
    path: PAGE_SEO.studo.path,
  }),
  title: {
    absolute: PAGE_SEO.studo.title,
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
          <h1 className={styles.pageTitle}>Studo: Find student offers worth claiming.</h1>
          <p className={styles.pageSubtitle}>
            Explore student plans, useful credits and discounts from official providers.
          </p>
        </div>
      </section>
    </div>
  );
}

export default function StudentOffersHomePage() {
  const jsonLd = [
    buildSoftwareAppJsonLd('studo'),
    buildBreadcrumbJsonLd([
      { name: 'Home', url: '/' },
      { name: 'Studo', url: '/offers' },
    ]),
  ].filter(Boolean);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <Suspense fallback={<OffersHomeFallback />}>
        <OffersHomeClient />
      </Suspense>
    </>
  );
}
