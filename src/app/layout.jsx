import './globals.css';
import { SITE_CONFIG } from '@/config/site.js';
import { Icon } from '@/components/common/icon.jsx';
import styles from './layout.module.css';

export const metadata = {
  metadataBase: new URL(SITE_CONFIG.canonicalUrl),
  title: {
    default: `${SITE_CONFIG.name} — Browser-First PDF Utility Platform`,
    template: `%s | ${SITE_CONFIG.name}`,
  },
  description: SITE_CONFIG.description,
  icons: {
    icon: '/favicon.svg',
  },
  openGraph: {
    title: `${SITE_CONFIG.name} — Browser-First PDF Utility Platform`,
    description: SITE_CONFIG.description,
    url: SITE_CONFIG.canonicalUrl,
    siteName: SITE_CONFIG.name,
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: `${SITE_CONFIG.name} — Browser-First PDF Utility Platform`,
    description: SITE_CONFIG.description,
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={styles.body}>
        <header className={styles.header}>
          <div className={styles.headerContainer}>
            <div className={styles.brand}>
              <a href="/" className={styles.brandLink}>
                <span className={styles.brandBadge}>
                  <Icon name="overlay" size={18} />
                </span>
                <span className={styles.brandName}>{SITE_CONFIG.name}</span>
              </a>
            </div>

            <nav className={styles.nav} aria-label="Main Navigation">
              <ul className={styles.navList}>
                <li>
                  <a href="/" className={styles.navLink}>
                    Home
                  </a>
                </li>
                <li>
                  <a href="/smart-assignment" className={styles.navLink}>
                    Smart Assignment
                  </a>
                </li>
                <li>
                  <a href="/tools" className={styles.navLink}>
                    Tools
                  </a>
                </li>
                <li>
                  <a href="/about" className={styles.navLink}>
                    About
                  </a>
                </li>
                <li>
                  <a href="/privacy" className={styles.navLink}>
                    Privacy
                  </a>
                </li>
                <li>
                  <a href="/feedback" className={styles.navLink}>
                    Beta Feedback
                  </a>
                </li>
                <li>
                  <a href="/contact" className={styles.navLink}>
                    Contact
                  </a>
                </li>
              </ul>
            </nav>

            <div className={styles.headerAction}>
              <span className={styles.privacyIndicator} title="All file operations execute locally in your browser">
                <Icon name="shield" size={14} />
                <span>100% Local</span>
              </span>
            </div>
          </div>
        </header>

        <main className={styles.main}>
          {children}
        </main>

        <footer className={styles.footer}>
          <div className={styles.footerContainer}>
            <div className={styles.footerBrandCol}>
              <span className={styles.footerBrandTitle}>{SITE_CONFIG.name}</span>
              <p className={styles.footerTagline}>{SITE_CONFIG.description}</p>
              <div className={styles.footerSecurityBadge}>
                <Icon name="shield" size={14} />
                <span>Guaranteed Zero Server File Uploads</span>
              </div>
            </div>

            <div className={styles.footerLinksGrid}>
              <div className={styles.footerCol}>
                <span className={styles.footerColTitle}>Navigation</span>
                <ul className={styles.footerLinkList}>
                  <li><a href="/" className={styles.footerLink}>Home</a></li>
                  <li><a href="/tools" className={styles.footerLink}>All Tools</a></li>
                  <li><a href="/about" className={styles.footerLink}>About Us</a></li>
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
            <p>&copy; {new Date().getFullYear()} {SITE_CONFIG.name}. Built with browser-native security standards.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
