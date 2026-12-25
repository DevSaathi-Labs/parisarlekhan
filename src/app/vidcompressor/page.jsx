import Link from 'next/link';
import { buildPageMetadata } from '@/config/site.js';
import {
  PAGE_SEO,
  buildBreadcrumbJsonLd,
  buildSoftwareAppJsonLd,
  serializeJsonLd,
} from '@/lib/seo.js';
import { VidCompressorWorkspace } from '@/features/vidcompressor/components/vidcompressor-workspace';
import styles from '@/features/vidcompressor/components/vidcompressor.module.css';

export const metadata = buildPageMetadata({
  title: PAGE_SEO.vidcompressor.title,
  description: PAGE_SEO.vidcompressor.description,
  path: '/vidcompressor',
});

export default function VidCompressorPage() {
  const jsonLd = [
    buildSoftwareAppJsonLd('vidcompressor'),
    buildBreadcrumbJsonLd([
      { name: 'Home', url: '/' },
      { name: 'VidCompressor', url: '/vidcompressor' },
    ]),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <VidCompressorWorkspace />
      <section className={styles.infoShell} aria-label="About VidCompressor">
        <div className={styles.container}>
          <div className={styles.surface}>
            <h2 className={styles.sectionTitle}>How VidCompressor works in your browser</h2>
            <p className={styles.alertBody}>
              VidCompressor runs video inspection, decoding, and re-encoding locally inside a Dedicated Web Worker using WebCodecs and Mediabunny. Your video file stays on your device with zero uploads to a server.
            </p>
            <p className={styles.alertBody} style={{ marginTop: '0.75rem' }}>
              You can choose between three target size presets (Smaller file, Balanced, and Higher quality) and output resolutions (Original, 1080p, 720p, and 480p).
            </p>
          </div>

          <div className={styles.softSurface}>
            <h2 className={styles.sectionTitle}>Supported browsers, formats, and current limits</h2>
            <p className={styles.alertBody}>
              VidCompressor is currently in beta and targets desktop Chromium browsers with WebCodecs support. It supports 8-bit SDR video files up to 1GiB; 10-bit/12-bit HDR videos and unsupported browser codecs are blocked before compression starts.
            </p>
            <p className={styles.alertBody} style={{ marginTop: '0.75rem' }}>
              Depending on browser capability and file size, output is either streamed directly to disk or buffered in memory before generating a temporary local download link. Read the{' '}
              <Link href="/vidcompressor/privacy" className={styles.inlineLink}>
                VidCompressor privacy &amp; local processing guide
              </Link>{' '}
              or learn more{' '}
              <Link href="/about" className={styles.inlineLink}>
                about DevSaathi Labs
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
