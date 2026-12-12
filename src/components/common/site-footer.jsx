'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { HalftoneWordmarkFooter } from '@/components/ui/halftone-wordmark-footer.jsx';
import studoFooterStyles from './site-footer-studo.module.css';

export const FOOTER_COLUMNS = [
  {
    title: 'Products',
    links: [
      { label: 'All Products', href: '/#products' },
      { label: 'ParisarLekhan', href: '/tools' },
      { label: 'Studo', href: '/offers' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'Who We Build For', href: '/#audience' },
      { label: 'About', href: '/#about' },
      { label: 'Our Approach', href: '/about' },
    ],
  },
  {
    title: 'Connect',
    links: [
      { label: 'Contact', href: '/#contact' },
      { label: 'Beta Feedback', href: '/feedback' },
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms of Service', href: '/terms' },
    ],
  },
];

export const FOOTER_THEME_PALETTES = Object.freeze({
  dark: {
    preset: 'night',
    palette: {
      background: '#06080D',
      ink: '#FFFFFF',
      warm: '#0042FF',
      accent: '#6B92FF',
    },
  },
  light: {
    preset: 'paper',
    palette: {
      background: '#F5F7FA',
      ink: '#000000',
      warm: '#0042FF',
      accent: '#0042FF',
    },
  },
});

function readDocumentTheme() {
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.getAttribute('data-theme') === 'light'
    ? 'light'
    : 'dark';
}

/**
 * Renders the DevSaathi Labs HalftoneWordmarkFooter synced live with the
 * active document color theme (Dark default, Light, or System).
 */
export function SiteFooter() {
  const pathname = usePathname() || '/';
  const isStudoRoute = pathname.startsWith('/offers');
  const [resolvedTheme, setResolvedTheme] = useState('dark');

  useEffect(() => {
    const syncTheme = () => {
      setResolvedTheme(readDocumentTheme());
    };

    syncTheme();

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.attributeName === 'data-theme') {
          syncTheme();
        }
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    window.addEventListener('devsaathi-theme-change', syncTheme);

    return () => {
      observer.disconnect();
      window.removeEventListener('devsaathi-theme-change', syncTheme);
    };
  }, []);

  if (isStudoRoute) {
    return (
      <footer className={studoFooterStyles.studoFooter} aria-label="Studo footer">
        <div className={studoFooterStyles.container}>
          <div className={studoFooterStyles.identityBlock}>
            <div className={studoFooterStyles.brandRow}>
              <img
                src="/logo.png"
                alt="Studo"
                width={22}
                height={22}
                className={studoFooterStyles.logo}
              />
              <span className={studoFooterStyles.brandName}>Studo</span>
              <span className={studoFooterStyles.attribution}>
                by{' '}
                <a href="/" className={studoFooterStyles.attributionLink}>
                  DevSaathi Labs
                </a>
              </span>
            </div>
            <p className={studoFooterStyles.statement}>
              Providers handle student verification and redemption directly.
            </p>
          </div>

          <nav className={studoFooterStyles.linksNav} aria-label="Studo legal and contact links">
            <a href="/privacy" className={studoFooterStyles.footerLink}>
              Privacy Policy
            </a>
            <a href="/terms" className={studoFooterStyles.footerLink}>
              Terms
            </a>
            <a href="/offers/report" className={studoFooterStyles.footerLink}>
              Contact
            </a>
          </nav>
        </div>
      </footer>
    );
  }

  const activeConfig =
    FOOTER_THEME_PALETTES[resolvedTheme] || FOOTER_THEME_PALETTES.dark;

  return (
    <HalftoneWordmarkFooter
      wordmark="devsaathi"
      label="DevSaathi Labs"
      meta="© 2026 DevSaathi Labs · with you, with your dreams."
      columns={FOOTER_COLUMNS}
      backToTop={true}
      preset={activeConfig.preset}
      palette={activeConfig.palette}
      dotGap={6}
      radius={80}
      crop={0.2}
      grain={0.5}
      interactive={true}
      fontWeight={800}
      height="clamp(440px, 48vw, 560px)"
      className="hwf-theme-sync"
    />
  );
}
