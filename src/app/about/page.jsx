import Link from 'next/link';
import {
  COMPANY_FACTS,
  ORG_ENTITY_ID,
  PAGE_SEO,
  buildBreadcrumbJsonLd,
  buildCanonicalUrl,
  buildFaqJsonLd,
  serializeJsonLd,
} from '@/lib/seo.js';
import { buildPageMetadata } from '@/config/site.js';
import styles from '../static-page.module.css';

export const metadata = {
  ...buildPageMetadata({
    title: PAGE_SEO.about.title,
    description: PAGE_SEO.about.description,
    path: PAGE_SEO.about.path,
  }),
  title: {
    absolute: PAGE_SEO.about.title,
  },
};

const COMPANY_FAQS = [
  {
    q: 'What is DevSaathi Labs?',
    a: 'DevSaathi Labs is a technology company and startup that builds digital tools for students and professionals, so everyday tasks take less time.',
  },
  {
    q: 'What does DevSaathi Labs build?',
    a: 'DevSaathi Labs builds ParisarLekhan (a browser-based PDF editing toolkit), Studo (a student discount directory), and VidCompressor (a local browser-based video compressor).',
  },
  {
    q: 'Who is DevSaathi Labs for?',
    a: 'DevSaathi Labs is built for students and professionals, starting with India and usable globally.',
  },
  {
    q: 'What is ParisarLekhan?',
    a: 'ParisarLekhan is a browser-first PDF editing tool where users merge, split, compress, rotate, crop, and convert PDF files locally without uploading them.',
  },
  {
    q: 'What is Studo?',
    a: 'Studo is a directory where students find discounts and offers from companies using their student or college ID, with India as the default country.',
  },
  {
    q: 'What is VidCompressor?',
    a: 'VidCompressor is a beta browser-based video compressor that uses WebCodecs and Mediabunny in a local Web Worker on desktop Chromium to compress 8-bit SDR videos up to 250 MiB without uploading files.',
  },
  {
    q: 'How do I contact DevSaathi Labs?',
    a: `You can reach the DevSaathi Labs team directly by email at ${COMPANY_FACTS.contactEmail}.`,
  },
];

export default function AboutPage() {
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: PAGE_SEO.about.title,
      url: buildCanonicalUrl('/about'),
      mainEntity: { '@id': ORG_ENTITY_ID },
    },
    buildBreadcrumbJsonLd([
      { name: 'Home', url: '/' },
      { name: 'About', url: '/about' },
    ]),
    buildFaqJsonLd(COMPANY_FAQS),
  ];

  return (
    <article className={styles.container}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <header className={styles.header}>
        <div className={styles.pill}>About DevSaathi Labs</div>
        <h1 className={styles.title}>About DevSaathi Labs</h1>
        <p className={styles.subtitle}>
          {COMPANY_FACTS.officialDescription} {COMPANY_FACTS.tagline}
        </p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>What is DevSaathi Labs?</h2>
        <p className={styles.paragraph}>
          {COMPANY_FACTS.shortDescription} Currently, DevSaathi Labs builds{' '}
          <Link href="/tools" className={styles.inlineLink}>
            ParisarLekhan
          </Link>{' '}
          for browser-based PDF editing,{' '}
          <Link href="/offers" className={styles.inlineLink}>
            Studo
          </Link>{' '}
          for student discounts verified through official company pages, and{' '}
          <Link href="/vidcompressor" className={styles.inlineLink}>
            VidCompressor
          </Link>{' '}
          for local browser-based video compression.
        </p>
        <p className={styles.paragraph}>
          For questions or feedback, write to{' '}
          <a href={`mailto:${COMPANY_FACTS.contactEmail}`} className={styles.inlineLink}>
            {COMPANY_FACTS.contactEmail}
          </a>
          .
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Why Browser-First for ParisarLekhan?</h2>
        <p className={styles.paragraph}>
          Most online PDF converters transmit your sensitive documents, financial reports, or personal IDs to remote application servers for processing. Even when services claim to delete files immediately, your confidential data is exposed to network transfer, third-party hosting, and remote storage disks.
        </p>
        <p className={styles.paragraph}>
          ParisarLekhan uses standard client-side technologies (the HTML5 File API and browser canvas engines) to execute operations directly in your browser. Your documents never leave your device.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Engineering Principles</h2>
        <div className={styles.principlesGrid}>
          <div className={styles.principleCard}>
            <h3 className={styles.cardTitle}>Client-Side Processing</h3>
            <p className={styles.cardText}>
              All document parsing, page reordering, merging, and image extraction execute locally in memory.
            </p>
          </div>
          <div className={styles.principleCard}>
            <h3 className={styles.cardTitle}>Data Immutability</h3>
            <p className={styles.cardText}>
              Input files are treated as read-only buffers. Every operation yields a new, isolated Blob without mutating the original.
            </p>
          </div>
          <div className={styles.principleCard}>
            <h3 className={styles.cardTitle}>No Accounts or Tracking</h3>
            <p className={styles.cardText}>
              We do not track user activity, maintain databases, require logins, or profile documents.
            </p>
          </div>
          <div className={styles.principleCard}>
            <h3 className={styles.cardTitle}>Honest Capabilities</h3>
            <p className={styles.cardText}>
              We present accurate limitations: compression checks verify actual byte savings, and tools under development remain disabled.
            </p>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Frequently Asked Questions</h2>
        <div className={styles.principlesGrid}>
          {COMPANY_FAQS.map((faq) => (
            <div key={faq.q} className={styles.principleCard}>
              <h3 className={styles.cardTitle}>{faq.q}</h3>
              <p className={styles.cardText}>{faq.a}</p>
            </div>
          ))}
        </div>
      </section>
    </article>
  );
}
