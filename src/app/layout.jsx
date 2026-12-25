import './globals.css';
import Script from 'next/script';
import { COMPANY_FACTS, SITE_URL } from '@/lib/seo.js';
import { SITE_CONFIG } from '@/config/site.js';
import { Navbar } from '@/components/common/navbar.jsx';
import { SiteFooter } from '@/components/common/site-footer.jsx';
import { SvgSprite } from '@/components/common/icon.jsx';
import { RuntimePerfBootstrap } from '@/components/common/runtime-perf-bootstrap.jsx';
import { ChunkErrorListener } from '@/components/common/chunk-error-listener.jsx';
import styles from './layout.module.css';

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#000000',
};

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: COMPANY_FACTS.name,
  description: COMPANY_FACTS.officialDescription,
  manifest: '/manifest.webmanifest',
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
    title: `${COMPANY_FACTS.name} — ${COMPANY_FACTS.tagline.toLowerCase()}`,
    description: COMPANY_FACTS.officialDescription,
    url: SITE_URL,
    siteName: COMPANY_FACTS.name,
    locale: 'en_US',
    type: 'website',
    images: [
      {
        url: `${SITE_URL}${COMPANY_FACTS.ogImage}`,
        width: 1200,
        height: 630,
        alt: `${COMPANY_FACTS.name} — ParisarLekhan`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${COMPANY_FACTS.name} — ${COMPANY_FACTS.tagline.toLowerCase()}`,
    description: COMPANY_FACTS.officialDescription,
    images: [`${SITE_URL}${COMPANY_FACTS.ogImage}`],
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var k='devsaathi-theme';var m=localStorage.getItem(k)||'dark';if(m!=='dark'&&m!=='light'&&m!=='system'){m='dark';}var r=m==='system'?(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):m;document.documentElement.setAttribute('data-theme',r);document.documentElement.setAttribute('data-theme-mode',m);document.documentElement.style.colorScheme=r;var t=document.querySelector('meta[name="theme-color"]');if(t){t.setAttribute('content',r==='light'?'#FFFFFF':'#000000');}}catch(e){document.documentElement.setAttribute('data-theme','dark');document.documentElement.setAttribute('data-theme-mode','dark');document.documentElement.style.colorScheme='dark';}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark" data-theme-mode="dark" suppressHydrationWarning>
      <head suppressHydrationWarning>
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          href="/fonts/inter-latin.v1.woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body className={styles.body}>
        <Script
          id="devsaathi-theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        <SvgSprite />
        <Navbar />

        <main className={styles.main}>
          {children}
        </main>

        <SiteFooter />
        <RuntimePerfBootstrap />
        <ChunkErrorListener />
      </body>
    </html>
  );
}
