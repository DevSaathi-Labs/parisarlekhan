import './globals.css';
import { SITE_CONFIG } from '@/config/site.js';
import { Navbar } from '@/components/common/navbar.jsx';
import { SiteFooter } from '@/components/common/site-footer.jsx';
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
      { url: '/favicon.ico?v=2', sizes: 'any' },
      { url: '/favicon.svg?v=2', type: 'image/svg+xml' },
      { url: '/favicon-32x32.png?v=2', type: 'image/png', sizes: '32x32' },
      { url: '/favicon-16x16.png?v=2', type: 'image/png', sizes: '16x16' },
      { url: '/favicon.png?v=2', type: 'image/png' },
    ],
    shortcut: '/favicon.ico?v=2',
    apple: '/apple-touch-icon.png?v=2',
  },
  openGraph: {
    title: 'DevSaathi Labs — with you, with your dreams.',
    description:
      'At DevSaathi Labs, we build digital tools that make everyday tasks easier, save you time, and help you focus on what matters most.',
    url: SITE_CONFIG.canonicalUrl,
    siteName: 'DevSaathi Labs',
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'DevSaathi Labs — with you, with your dreams.',
    description:
      'At DevSaathi Labs, we build digital tools that make everyday tasks easier, save you time, and help you focus on what matters most.',
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var k='devsaathi-theme';var m=localStorage.getItem(k)||'dark';if(m!=='dark'&&m!=='light'&&m!=='system'){m='dark';}var r=m==='system'?(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):m;document.documentElement.setAttribute('data-theme',r);document.documentElement.setAttribute('data-theme-mode',m);}catch(e){document.documentElement.setAttribute('data-theme','dark');document.documentElement.setAttribute('data-theme-mode','dark');}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark" data-theme-mode="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className={styles.body}>
        <Navbar />

        <main className={styles.main}>
          {children}
        </main>

        <SiteFooter />
      </body>
    </html>
  );
}
