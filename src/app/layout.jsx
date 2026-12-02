import './globals.css';
import { SITE_CONFIG } from '@/config/site.js';
import { Navbar } from '@/components/common/navbar.jsx';
import styles from './layout.module.css';

export const metadata = {
  metadataBase: new URL(SITE_CONFIG.canonicalUrl),
  title: {
    default: SITE_CONFIG.name,
    template: `%s | ${SITE_CONFIG.name}`,
  },
  description: SITE_CONFIG.description,
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon-32x32.png', type: 'image/png', sizes: '32x32' },
      { url: '/favicon-16x16.png', type: 'image/png', sizes: '16x16' },
      { url: '/favicon.png', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: SITE_CONFIG.name,
    description: SITE_CONFIG.description,
    url: SITE_CONFIG.canonicalUrl,
    siteName: SITE_CONFIG.name,
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: SITE_CONFIG.name,
    description: SITE_CONFIG.description,
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={styles.body}>
        <Navbar />

        <main className={styles.main}>
          {children}
        </main>

        <footer className={styles.footer}>
          <div className={styles.footerContainer}>
            <div className={styles.footerBrandCol}>
              <span className={styles.footerBrandTitle}>{SITE_CONFIG.name}</span>
              <p className={styles.footerTagline}>{SITE_CONFIG.description}</p>
            </div>

            <div className={styles.footerLinksGrid}>
              <div className={styles.footerCol}>
                <span className={styles.footerColTitle}>Navigation</span>
                <ul className={styles.footerLinkList}>
                  <li><a href="/" className={styles.footerLink}>Home</a></li>
                  <li><a href="/tools" className={styles.footerLink}>All Tools</a></li>
                  <li><a href="/about" className={styles.footerLink}>About Us</a></li>
                  <li><a href="/#how-it-works" className={styles.footerLink}>User Guide</a></li>
                </ul>
              </div>

              <div className={styles.footerCol}>
                <span className={styles.footerColTitle}>Trust &amp; Legal</span>
                <ul className={styles.footerLinkList}>
                  <li><a href="/privacy" className={styles.footerLink}>Privacy Policy</a></li>
                  <li><a href="/terms" className={styles.footerLink}>Terms of Service</a></li>
                  <li><a href="/feedback" className={styles.footerLink}>Beta Feedback</a></li>
                  <li><a href="/contact" className={styles.footerLink}>Contact</a></li>
                </ul>
              </div>
            </div>
          </div>

          <div className={styles.footerBottom}>
            <p>&copy; 2026 ParisarLekhan &middot; DevSaathi Labs &mdash; with you, with your dreams.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
