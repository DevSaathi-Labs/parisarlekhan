import { StatusBadge } from '@/components/common/status-badge.jsx';
import { Button } from '@/components/common/button.jsx';
import { Icon } from '@/components/common/icon.jsx';
import styles from './protect-pdf-notice.module.css';

/**
 * Honest, educational display for the Protect PDF tool.
 * Clearly articulates why standards-compliant AES-256 PDF encryption cannot yet be safely
 * executed in pure client-side JavaScript without compromising user document privacy to cloud servers.
 */
export function ProtectPdfNotice() {
  return (
    <div className={styles.container} role="region" aria-label="Protect PDF Status and Advisory">
      <div className={styles.header}>
        <div className={styles.iconWrapper}>
          <Icon name="shield" size={36} />
        </div>
        <StatusBadge status="unavailable" />
        <h2 className={styles.title}>Feature Disabled for Your Security</h2>
        <p className={styles.lead}>
          Standard-compliant PDF password protection (AES-256) is intentionally disabled to protect your privacy and document safety.
        </p>
      </div>

      <div className={styles.advisoryGrid}>
        <div className={styles.advisoryCard}>
          <h3 className={styles.cardHeading}>Why isn&apos;t this available online?</h3>
          <p className={styles.cardText}>
            True PDF password protection requires <strong>ISO 32000-1 / ISO 32000-2 Standard AES-256 encryption</strong>. Most online &ldquo;PDF protect&rdquo; websites upload your confidential documents and passwords to remote third-party cloud servers to run native server software—exposing your data to network interception, remote logging, and storage risks.
          </p>
        </div>

        <div className={styles.advisoryCard}>
          <h3 className={styles.cardHeading}>Our Zero-Upload Commitment</h3>
          <p className={styles.cardText}>
            ParisarLekhan is committed to 100% local, browser-first execution. There is currently no mature, pure client-side JavaScript engine that implements standard AES-256 PDF encryption reliably across independent desktop viewers (like Adobe Acrobat Reader or Apple Preview).
          </p>
        </div>

        <div className={styles.advisoryCard}>
          <h3 className={styles.cardHeading}>We Never Fake Security</h3>
          <p className={styles.cardText}>
            Some tools claim client-side protection by merely setting viewer permission flags or creating non-standard containers. We will never ship pseudo-encryption or fake security controls.
          </p>
        </div>

        <div className={styles.advisoryCard}>
          <h3 className={styles.cardHeading}>Recommended Action for Users</h3>
          <p className={styles.cardText}>
            For sensitive documents, we strongly recommend encrypting your PDF using trusted offline desktop software:
          </p>
          <ul className={styles.desktopRecommendations}>
            <li><strong>Windows:</strong> Adobe Acrobat Reader, LibreOffice Draw (File &rarr; Export as PDF &rarr; Set Password).</li>
            <li><strong>macOS:</strong> Preview app (File &rarr; Export as PDF &rarr; Permissions / Encrypt).</li>
            <li><strong>Linux:</strong> QPDF CLI (<code>qpdf --encrypt ...</code>) or LibreOffice.</li>
          </ul>
        </div>
      </div>

      <div className={styles.actionRow}>
        <Button href="/tools" variant="primary" size="lg">
          Explore Ready Tools
        </Button>
        <Button href="/privacy" variant="secondary" size="lg">
          Read Our Privacy Guarantee
        </Button>
      </div>
    </div>
  );
}
