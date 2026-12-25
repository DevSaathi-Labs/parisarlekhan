import { Suspense } from 'react';
import {
  PAGE_SEO,
  buildBreadcrumbJsonLd,
  buildSoftwareAppJsonLd,
  serializeJsonLd,
} from '@/lib/seo.js';
import { buildPageMetadata } from '@/config/site.js';
import { OffersHomeClient } from '@/components/offers/offers-home-client.jsx';
import { StudoStaticGuide } from '@/components/offers/studo-static-guide.jsx';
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
          <h1 className={styles.pageTitle}>Studo where students find offers worth claiming.</h1>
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
      <StudoStaticGuide />
    </>
  );
}
