'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { HalftoneWordmarkFooter } from '@/components/ui/halftone-wordmark-footer.jsx';
import { resolveRouteProduct } from '@/lib/route-product.js';
import productFooterStyles from './site-footer-studo.module.css';

export const FOOTER_COLUMNS = [
  {
    title: 'Products',
    links: [
      { label: 'All Products', href: '/#products' },
      { label: 'ParisarLekhan', href: '/tools' },
      { label: 'Studo', href: '/offers' },
      { label: 'VidCompressor', href: '/vidcompressor' },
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
      {
        label: 'Beta Feedback',
        href: 'mailto:feedback.devsaathilabs@gmail.com?subject=%5BBeta%20feedback%5D%20',
      },
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms of Service', href: '/terms' },
    ],
  },
];

export const PRODUCT_FOOTER_CONFIG = Object.freeze({
  parisarlekhan: {
    ariaLabel: 'Parisar Lekhan footer',
    navAriaLabel: 'Parisar Lekhan legal and contact links',
    copyright: '© 2026 DevSaathi Labs · Parisar Lekhan',
    disclaimer: null,
    links: [
      { label: 'Privacy Policy', href: '/tools/privacy' },
      { label: 'Terms', href: '/tools/terms' },
      { label: 'Contact', href: '/tools/contact' },
    ],
  },
  studo: {
    ariaLabel: 'Studo footer',
    navAriaLabel: 'Studo legal and contact links',
    copyright: '© 2026 DevSaathi Labs · Studo',
    disclaimer:
      'Studo links to official provider websites. Student verification is handled directly by each provider.',
    links: [
      { label: 'Privacy Policy', href: '/offers/privacy' },
      { label: 'Terms', href: '/offers/terms' },
      { label: 'Contact', href: '/offers/contact' },
    ],
  },
});

export const FOOTER_THEME_PALETTES = Object.freeze({
  dark: {
    preset: 'night',
    palette: {
      background: '#000000',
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

export function resolveFooterProduct(pathname, explicitProduct) {
  if (explicitProduct && (explicitProduct === 'company' || PRODUCT_FOOTER_CONFIG[explicitProduct])) {
    return explicitProduct;
  }
  return resolveRouteProduct(pathname);
}

/**
 * Renders the unified DevSaathi Labs footer across the company site,
 * Parisar Lekhan, and Studo, synced live with the active color theme.
 */
export function SiteFooter({ product } = {}) {
  const pathname = usePathname() || '/';
  const resolvedProduct = resolveFooterProduct(pathname, product);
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

  if (resolvedProduct !== 'company') {
    const config = PRODUCT_FOOTER_CONFIG[resolvedProduct];
    return (
      <footer className={productFooterStyles.studoFooter} aria-label={config.ariaLabel}>
        <div className={productFooterStyles.container}>
          <div className={productFooterStyles.identityBlock}>
            <p className={productFooterStyles.copyright}>{config.copyright}</p>
            {config.disclaimer && (
              <p className={productFooterStyles.statement}>{config.disclaimer}</p>
            )}
          </div>

          <nav className={productFooterStyles.linksNav} aria-label={config.navAriaLabel}>
            {config.links.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`${productFooterStyles.footerLink} ${
                    isActive ? productFooterStyles.footerLinkActive : ''
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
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
      meta="© 2026 DevSaathi Labs · With you, with your dreams."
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
