import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import styles from '../static-page.module.css';

export const metadata = buildPageMetadata({
  title: 'Privacy Policy',
  description: 'Read the DevSaathi Labs Privacy Policy: your PDF and document files stay 100% on your device with zero server uploads.',
  path: '/privacy',
});

export default function PrivacyPage() {
  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.pill}>Privacy &amp; Data Transparency</div>
        <h1 className={styles.title}>Privacy Policy</h1>
        <p className={styles.subtitle}>
          Your documents are yours. Here&rsquo;s how ParisarLekhan handles your data.
        </p>
        <p className={styles.headerIntro}>
          This Privacy Policy explains what information is handled when you visit ParisarLekhan and use its document tools. We believe privacy should be clear, not hidden in complicated language.
        </p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>1. How Your Documents Are Processed</h2>
        <p className={styles.paragraph}>
          ParisarLekhan is designed to process documents directly in your web browser.
        </p>
        <p className={styles.paragraph}>
          When you select or drop a file into a tool that supports local processing:
        </p>
        <ul className={styles.bulletList}>
          <li>Your file is read directly by your browser and processed on your device.</li>
          <li>Document contents, text, images, page information and other file data remain within your browser during local processing.</li>
          <li>Your selected documents are not uploaded to ParisarLekhan servers or sent to external processing services by these local tools.</li>
          <li>Temporary processing data is held in browser memory while you use the tool.</li>
        </ul>
        <p className={styles.paragraph}>
          When you close or refresh the page, the active processing session ends. Your browser manages the release of temporary memory. We do not claim that this guarantees immediate, secure overwriting of every memory buffer.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>2. Information We May Collect</h2>
        <p className={styles.paragraph}>
          You can use the core document tools without creating a user account.
        </p>
        <p className={styles.paragraph}>
          We do not maintain a server-side document library or document activity history for files processed locally.
        </p>
        <p className={styles.paragraph}>
          However, when you visit the website, our hosting and infrastructure providers may automatically process limited technical information, such as:
        </p>
        <ul className={styles.bulletList}>
          <li>IP address.</li>
          <li>Browser and device information.</li>
          <li>Requested page or resource URLs.</li>
          <li>Date and time of requests.</li>
          <li>Referrer information and technical request logs.</li>
        </ul>
        <p className={styles.paragraph}>
          This information may be used for website delivery, security, troubleshooting and infrastructure monitoring.
        </p>
        <p className={styles.paragraph}>
          These technical requests are separate from your document processing. Local file processing does not require sending your document contents or file names to our servers.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>3. Cookies and Browser Storage</h2>
        <p className={styles.paragraph}>
          ParisarLekhan does not use advertising cookies or tracking technologies for behavioural advertising.
        </p>
        <p className={styles.paragraph}>
          Where browser storage is used for website preferences or settings, that information remains on your device.
        </p>
        <p className={styles.paragraph}>
          Browser storage is not used as a cloud document backup.
        </p>
        <p className={styles.paragraph}>
          You can clear locally stored website data through your browser settings. Doing so may reset saved preferences.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>4. Third-Party Services</h2>
        <p className={styles.paragraph}>
          ParisarLekhan relies on hosting and infrastructure services to make the website available.
        </p>
        <p className={styles.paragraph}>
          These providers may process technical connection information as part of delivering and securing the website.
        </p>
        <p className={styles.paragraph}>
          Our local document-processing tools are designed not to send selected files to external cloud or AI processing services.
        </p>
        <p className={styles.paragraph}>
          We do not claim that third-party infrastructure providers never process technical information. Their handling of that information is governed by their respective privacy policies.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>5. Your Privacy and File Safety</h2>
        <p className={styles.paragraph}>
          Local processing helps keep your documents on your device rather than requiring them to be uploaded for processing.
        </p>
        <p className={styles.paragraph}>For additional privacy:</p>
        <ul className={styles.bulletList}>
          <li>Use a trusted and up-to-date browser.</li>
          <li>Avoid processing confidential documents on shared or public devices.</li>
          <li>Close your browser session when you have finished.</li>
          <li>Clear browser data when necessary, especially on shared devices.</li>
        </ul>
        <p className={styles.paragraph}>
          No website or computing environment can guarantee absolute security. We aim to minimise unnecessary collection and transmission of your document data.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>6. Changes to This Policy</h2>
        <p className={styles.paragraph}>
          We may update this Privacy Policy when our products, technologies or data practices change.
        </p>
        <p className={styles.paragraph}>
          Any significant changes will be reflected on this page. We encourage you to review this policy periodically.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>7. Contact Us</h2>
        <p className={styles.paragraph}>
          Have a question about privacy, document processing or how ParisarLekhan handles your data?
        </p>
        <p className={styles.paragraph}>
          Write to us:{' '}
          <a href={`mailto:${SITE_CONFIG.supportEmail}`} className={styles.inlineLink}>
            {SITE_CONFIG.supportEmail}
          </a>
        </p>
        <p className={styles.paragraph}>We&rsquo;re happy to hear from you.</p>
      </section>

      <footer className={styles.policyFooter}>
        <p className={styles.policyAttribution}>ParisarLekhan is developed by DevSaathi Labs.</p>
        <p className={styles.policySignature}>with you, with your dreams.</p>
      </footer>
    </article>
  );
}
