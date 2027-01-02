'use client';

import { useState, useEffect } from 'react';
import { HalftoneWordmarkFooter } from '@/components/ui/halftone-wordmark-footer.jsx';

const CONVERTONLINETHING_URL =
  typeof process !== 'undefined' &&
  typeof process.env.NEXT_PUBLIC_CONVERTONLINETHING_URL === 'string' &&
  /^https:\/\//i.test(process.env.NEXT_PUBLIC_CONVERTONLINETHING_URL.trim())
    ? process.env.NEXT_PUBLIC_CONVERTONLINETHING_URL.trim()
    : null;

export const FOOTER_COLUMNS = [
  {
    title: 'Products',
    links: [
      { label: 'All Products', href: '/#products' },
      { label: 'ParisarLekhan', href: '/tools' },
      { label: 'Studo', href: '/offers' },
      { label: 'VidCompressor', href: '/vidcompressor' },
      { label: 'Audio Enhancer', href: '/audio-enhancer' },
      ...(CONVERTONLINETHING_URL
        ? [{ label: 'convertonlinething', href: CONVERTONLINETHING_URL }]
        : [{ label: 'convertonlinething', href: '/#products' }]),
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
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms of Service', href: '/terms' },
    ],
  },
];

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

/**
 * Renders the unified DevSaathi Labs halftone wordmark footer across the
 * company website and all four products (ParisarLekhan, Studo, VidCompressor, Audio Enhancer),
 * synced live with the active color theme.
 */
export function SiteFooter() {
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

  const activeConfig =
    FOOTER_THEME_PALETTES[resolvedTheme] || FOOTER_THEME_PALETTES.dark;

  return (
    <HalftoneWordmarkFooter
      wordmark="devsaathi"
      label="DevSaathi Labs"
      meta={'© 2026 DevSaathi Labs\nWith you, with your dreams.'}
      columns={FOOTER_COLUMNS}
      backToTop={false}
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
