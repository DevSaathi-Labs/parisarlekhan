import Link from 'next/link';
import { buildPageMetadata } from '@/config/site.js';
import {
  PAGE_SEO,
  buildBreadcrumbJsonLd,
  serializeJsonLd,
} from '@/lib/seo.js';
import styles from '@/features/vidcompressor/components/vidcompressor.module.css';

export const metadata = buildPageMetadata({
  title: PAGE_SEO.vidcompressorPrivacy.title,
  description: PAGE_SEO.vidcompressorPrivacy.description,
  path: '/vidcompressor/privacy',
});

export default function VidCompressorPrivacyPage() {
  const jsonLd = [
    buildBreadcrumbJsonLd([
      { name: 'Home', url: '/' },
      { name: 'VidCompressor', url: '/vidcompressor' },
      { name: 'Privacy', url: '/vidcompressor/privacy' },
    ]),
  ];

  return (
    <div className={styles.pageShell}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <div className={styles.container}>
        <header className={styles.header}>
          <span className={styles.eyebrow}>DevSaathi Labs · VidCompressor</span>
          <h1 className={styles.title}>Privacy &amp; local processing</h1>
          <p className={styles.subtitle}>
            This page documents only behavior verified in the VidCompressor codebase and automated browser network audits.
          </p>
        </header>

        <section className={styles.surface}>
          <h2 className={styles.sectionTitle}>What happens to your video file</h2>
          <p className={styles.alertBody}>
            Video inspection, decoding, re-encoding, previewing, and download generation run locally inside a Dedicated Web Worker in your browser using WebCodecs and Mediabunny.
          </p>
          <p className={styles.alertBody} style={{ marginTop: '0.75rem' }}>
            VidCompressor has no file-upload API endpoint and no server-side media processing service. Automated Playwright network inspection confirmed zero external requests and zero non-GET/HEAD requests across file selection, inspection, compression, preview, and download.
          </p>
        </section>

        <section className={styles.softSurface}>
          <h2 className={styles.sectionTitle}>Temporary browser memory &amp; object URLs</h2>
          <p className={styles.alertBody}>
            Local preview and download links use temporary browser <code>blob:</code> object URLs, which are revoked when you reset, choose another video, or leave the page.
          </p>
          <p className={styles.audioNote} style={{ marginTop: '0.75rem' }}>
            Note: Standard static website hosting (Vercel/CDN) delivers the HTML, CSS, and JavaScript application assets to your browser under standard HTTP/TLS access logs.
          </p>
        </section>

        <div className={styles.actionsRow}>
          <Link href="/vidcompressor" className={styles.primaryButton}>
            Back to VidCompressor
          </Link>
        </div>
      </div>
    </div>
  );
}
