import './globals.css';
import { SITE_CONFIG } from '@/config/site.js';
import { Navbar } from '@/components/common/navbar.jsx';
import { SiteFooter } from '@/components/common/site-footer.jsx';
import { SvgSprite } from '@/components/common/icon.jsx';
import { RuntimePerfBootstrap } from '@/components/common/runtime-perf-bootstrap.jsx';
import styles from './layout.module.css';

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#000000',
};

export const metadata = {
  metadataBase: new URL(SITE_CONFIG.canonicalUrl),
  title: 'DevSaathi Labs',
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
    images: [
      {
        url: `${SITE_CONFIG.canonicalUrl}/og-image.jpg`,
        width: 1200,
        height: 630,
        alt: 'DevSaathi Labs — ParisarLekhan',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DevSaathi Labs — with you, with your dreams.',
    description:
      'At DevSaathi Labs, we build digital tools that make everyday tasks easier, save you time, and help you focus on what matters most.',
    images: [`${SITE_CONFIG.canonicalUrl}/og-image.jpg`],
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var k='devsaathi-theme';var m=localStorage.getItem(k)||'dark';if(m!=='dark'&&m!=='light'&&m!=='system'){m='dark';}var r=m==='system'?(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):m;document.documentElement.setAttribute('data-theme',r);document.documentElement.setAttribute('data-theme-mode',m);}catch(e){document.documentElement.setAttribute('data-theme','dark');document.documentElement.setAttribute('data-theme-mode','dark');}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark" data-theme-mode="dark" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          href="/fonts/inter-latin.v1.woff2"
          crossOrigin="anonymous"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className={styles.body}>
        <SvgSprite />
        <Navbar />

        <main className={styles.main}>
          {children}
        </main>

        <SiteFooter />
        <RuntimePerfBootstrap />
      </body>
    </html>
  );
}
