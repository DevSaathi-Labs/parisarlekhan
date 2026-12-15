import { Suspense } from 'react';
import { buildPageMetadata } from '@/config/site.js';
import { OfferDetailClient } from '@/components/offers/offer-detail-client.jsx';
import styles from '@/components/offers/offers-pages.module.css';

export const metadata = {
  ...buildPageMetadata({
    title: 'Offer Details & Eligibility — Studo | DevSaathi Labs',
    description:
      'Review student eligibility criteria, country availability, source evidence, last checked dates, and official provider claim links on Studo.',
    path: '/offers/detail',
    robots: { index: false, follow: true },
  }),
  title: {
    absolute: 'Offer Details & Eligibility — Studo | DevSaathi Labs',
  },
};

function OfferDetailFallback() {
  return (
    <div className={styles.pageWrap}>
      <section className={styles.heroBandPlain}>
        <div className={styles.container}>
          <span className={styles.eyebrow}>
            <span className={styles.brandCase}>Studo</span> · OFFER DETAILS
          </span>
          <h1 className={styles.pageTitle}>Offer details &amp; eligibility</h1>
          <p className={styles.pageSubtitle}>
            Loading verified student benefit details, official source links, and claim steps.
          </p>
        </div>
      </section>
      <div className={styles.contentBand}>
        <div className={styles.container}>
          <h2 className={styles.sectionHeading}>Eligibility and claim information</h2>
        </div>
      </div>
    </div>
  );
}

export default function OfferDetailPage() {
  return (
    <Suspense fallback={<OfferDetailFallback />}>
      <OfferDetailClient />
    </Suspense>
  );
}
