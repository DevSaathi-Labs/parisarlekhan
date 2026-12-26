import { Suspense } from 'react';
import { buildPageMetadata } from '@/config/site.js';
import { OfferReportClient } from '@/components/offers/offer-report-client.jsx';
import styles from '@/components/offers/offers-pages.module.css';

export const metadata = {
  ...buildPageMetadata({
    title: 'Report or Contact — Studo | DevSaathi Labs',
    description:
      'Report expired student offers, broken provider links, or changed eligibility conditions on Studo, or contact DevSaathi Labs directly.',
    path: '/offers/report',
    robots: { index: false, follow: true },
  }),
  title: {
    absolute: 'Report or Contact — Studo | DevSaathi Labs',
  },
};

function ReportFallback() {
  return (
    <div className={styles.pageWrap}>
      <section className={styles.heroBandPlain}>
        <div className={styles.container}>
          <span className={styles.eyebrow}>
            <span className={styles.brandCase}>Studo</span> · FEEDBACK &amp; REPORTS
          </span>
          <h1 className={styles.pageTitle}>Report an offer issue or contact us.</h1>
          <p className={styles.pageSubtitle}>
            Loading issue report form and direct DevSaathi Labs contact channels.
          </p>
        </div>
      </section>
      <div className={styles.contentBand}>
        <div className={styles.container}>
          <h2 className={styles.sectionHeading}>Report form</h2>
        </div>
      </div>
    </div>
  );
}

export default function OfferReportPage() {
  return (
    <Suspense fallback={<ReportFallback />}>
      <OfferReportClient />
    </Suspense>
  );
}
