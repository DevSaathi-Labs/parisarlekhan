import { SITE_CONFIG } from '@/config/site.js';
import styles from '../static-page.module.css';

export const metadata = {
  title: `Privacy Policy — ${SITE_CONFIG.name}`,
  description: `Clear, accurate privacy disclosure for ${SITE_CONFIG.name} and local browser processing.`,
};

export default function PrivacyPage() {
  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.pill}>Privacy &amp; Data Transparency</div>
        <h1 className={styles.title}>Privacy Policy</h1>
        <p className={styles.subtitle}>
          How ParisarLekhan handles your documents and data.
        </p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>1. Local Browser Processing Guarantee</h2>
        <p className={styles.paragraph}>
          ParisarLekhan is designed from the ground up as a client-only utility platform. When you select or drop a file into any tool on this site:
        </p>
        <ul className={styles.bulletList}>
          <li>Your file is loaded directly into your local web browser&rsquo;s memory (via HTML5 File API and Typed Arrays).</li>
          <li>Document contents, page text, form fields, images, and metadata are <strong>never uploaded to our servers</strong>.</li>
          <li>Files are not sent to any cloud storage bucket, AI processing API, or third-party service.</li>
          <li>When you close or refresh the browser tab, the in-memory buffers are immediately garbage-collected by your browser.</li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>2. Data That We Do Collect</h2>
        <p className={styles.paragraph}>
          We believe in complete transparency. We do not maintain user accounts, databases, or document logging. However, like any static website hosted on the internet:
        </p>
        <ul className={styles.bulletList}>
          <li>
            <strong>Hosting &amp; Network Logs:</strong> When your browser requests static assets (HTML, CSS, JavaScript files) from our hosting provider, standard HTTP server logs (such as your IP address, browser User-Agent, and requested page URL) may be recorded for network delivery and security monitoring.
          </li>
          <li>
            <strong>No Document Metadata:</strong> Network requests for static assets never contain file names, document contents, passwords, or document data.
          </li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>3. Local Storage &amp; Cookies</h2>
        <p className={styles.paragraph}>
          ParisarLekhan does not use tracking cookies, advertising identifiers, or analytics beacons. Any future user preferences (e.g. theme or display settings) will be stored strictly in your browser&rsquo;s local storage.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>4. Contact Us</h2>
        <p className={styles.paragraph}>
          If you have questions regarding this privacy policy or local file safety, please visit our <a href="/contact" className={styles.inlineLink}>contact page</a>.
        </p>
      </section>
    </article>
  );
}
