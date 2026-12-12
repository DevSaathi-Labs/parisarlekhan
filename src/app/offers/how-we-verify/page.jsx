import { buildPageMetadata } from '@/config/site.js';
import styles from '@/components/offers/offers-pages.module.css';

export const metadata = {
  ...buildPageMetadata({
    title: 'How We Verify — Studo | DevSaathi Labs',
    description:
      'Learn how Studo by DevSaathi Labs checks official provider pages, records verification logs, avoids unconfirmed expiry dates, and handles issue reports.',
    path: '/offers/how-we-verify',
  }),
  title: {
    absolute: 'How We Verify — Studo | DevSaathi Labs',
  },
};

export default function HowWeVerifyPage() {
  return (
    <div className={styles.pageWrap}>
      <section className={styles.heroBandPlain}>
        <div className={styles.container}>
          <span className={styles.eyebrow}>VERIFICATION &amp; TRANSPARENCY</span>
          <h1 className={styles.pageTitle}>How we verify student offers</h1>
          <p className={styles.pageSubtitle}>
            Every listed benefit is checked against official provider pages. We document what a
            student actually receives, who qualifies, and link directly to the provider&rsquo;s
            website to apply.
          </p>
        </div>
      </section>

      <div className={styles.contentBand}>
        <div className={styles.container}>
          <div className={styles.editorialCard}>
            <div>
              <h2 className={styles.infoHeading}>1. Official primary sources only</h2>
              <p className={styles.infoText}>
                We verify offers directly from the provider&rsquo;s education page, pricing terms,
                or official vendor documentation. Third-party coupon blogs and unverified affiliate
                links are not accepted as primary proof.
              </p>
            </div>

            <div className={styles.infoBlock}>
              <h2 className={styles.infoHeading}>2. Honest verification states</h2>
              <ul className={styles.simpleList}>
                <li>
                  <strong>Verified:</strong> Checked against an active official provider page with
                  confirmed eligibility and working HTTPS claim link.
                </li>
                <li>
                  <strong>Pending check:</strong> Submitted to the database and awaiting full source
                  confirmation.
                </li>
                <li>
                  <strong>Needs review:</strong> Flagged by a student report or link check and under
                  re-evaluation.
                </li>
                <li>
                  <strong>Expired:</strong> Confirmed ended or past a documented provider expiry date.
                  Expired or unconfirmed offers are never displayed as verified.
                </li>
              </ul>
            </div>

            <div className={styles.infoBlock}>
              <h2 className={styles.infoHeading}>3. No fabricated expiry dates or claims</h2>
              <p className={styles.infoText}>
                If a provider does not publish an end date for an ongoing academic program, we leave
                the expiry date unrecorded rather than inventing one. When an official expiry date is
                confirmed, it is displayed cleanly on the offer details page.
              </p>
            </div>

            <div className={styles.infoBlock}>
              <h2 className={styles.infoHeading}>4. Official claim independence</h2>
              <p className={styles.infoText}>
                DevSaathi Labs does not issue software licenses, verify student identity on behalf
                of external companies, or collect academic documents. Students always complete
                verification and claim benefits directly on each provider&rsquo;s official website.
              </p>
            </div>

            <div className={styles.infoBlock}>
              <h2 className={styles.infoHeading}>5. Student feedback &amp; corrections</h2>
              <p className={styles.infoText}>
                Provider programs evolve. Every detail page includes a{' '}
                <a href="/offers/report" className={styles.inlineTextLink}>
                  Report incorrect information
                </a>{' '}
                workflow so broken links, changed discounts, or expired programs can be reviewed
                and updated promptly.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
