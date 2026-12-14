'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Icon } from './icon.jsx';
import { CompanyHeader } from './company-header.jsx';
import { ThemeSwitcher } from '@/components/ui/theme-switcher.jsx';
import { SITE_CONFIG } from '@/config/site.js';
import { resolveRouteProduct } from '@/lib/route-product.js';
import styles from './navbar.module.css';

/**
 * Product navigation items for ParisarLekhan sub-routes.
 */
const PRODUCT_NAV_ITEMS = Object.freeze([
  { label: 'Home', href: '/' },
  { label: 'Smart Assignment', href: '/smart-assignment' },
  { label: 'Tools', href: '/tools' },
  { label: 'Beta Feedback', href: '/feedback' },
]);

const OFFERS_NAV_ITEMS = Object.freeze([
  { label: 'Explore offers', href: '/offers/all' },
  { label: 'Categories', href: '/offers/category' },
  { label: 'How we verify', href: '/offers/how-we-verify' },
]);

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname() || '/';

  // Close mobile drawer when route changes
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  // Close mobile drawer on Escape key press
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // On "/", ResponsiveHeroBanner renders the dedicated DevSaathi Labs header.
  if (pathname === '/') {
    return null;
  }

  const product = resolveRouteProduct(pathname);
  if (product === 'company') {
    return <CompanyHeader withSpacer />;
  }

  const isOffersContext = product === 'studo';
  const brandName = isOffersContext ? 'Studo' : SITE_CONFIG.name;
  const brandHomeHref = isOffersContext ? '/offers' : '/';
  const navItems = isOffersContext ? OFFERS_NAV_ITEMS : PRODUCT_NAV_ITEMS;

  const isItemActive = (href) => {
    if (href === '/' || href === '/offers') {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className={`${styles.header} ${isOffersContext ? styles.headerStudo : ''}`}>
      <div className={styles.headerContainer}>
        {/* Brand Identity */}
        <div className={styles.brand}>
          <a href={brandHomeHref} className={styles.brandLink} aria-label={`${brandName} Home`}>
            <picture>
              <source type="image/webp" srcSet="/logo.webp" />
              <img
                src="/logo.png"
                alt={`${brandName} logo`}
                width={32}
                height={32}
                decoding="async"
                className={styles.brandLogo}
              />
            </picture>
            <span className={styles.brandName}>{brandName}</span>
          </a>
        </div>

        {/* Desktop Navigation */}
        <nav className={styles.desktopNav} aria-label="Main Navigation">
          <ul className={styles.navList}>
            {navItems.map((item) => {
              const active = isItemActive(item.href);
              return (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className={`${styles.navLink} ${active ? styles.navLinkActive : ''}`}
                    aria-current={active ? 'page' : undefined}
                  >
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>
          {isOffersContext && (
            <div className={styles.studoHeaderRight}>
              <a href="/offers/all?country=IN" className={styles.regionContextLink} title="India default offer catalog">
                India (IN)
              </a>
              <a href="/" className={styles.parentLabLink}>
                DevSaathi Labs
              </a>
            </div>
          )}
          <ThemeSwitcher />
        </nav>

        {/* Mobile Controls */}
        <div className={styles.mobileControls}>
          <ThemeSwitcher />
          <button
            type="button"
            className={styles.mobileMenuToggle}
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-controls="mobile-navigation"
            aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            <Icon name={isOpen ? 'close' : 'menu'} size={22} />
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        {isOpen && (
          <nav
            id="mobile-navigation"
            className={styles.mobileMenu}
            aria-label="Mobile Navigation"
          >
            <ul className={styles.mobileNavList}>
              {navItems.map((item) => {
                const active = isItemActive(item.href);
                return (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className={`${styles.mobileNavLink} ${active ? styles.mobileNavLinkActive : ''}`}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setIsOpen(false)}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
              {isOffersContext && (
                <>
                  <li>
                    <a
                      href="/offers/all?country=IN"
                      className={styles.mobileNavLink}
                      onClick={() => setIsOpen(false)}
                    >
                      Region: India (IN)
                    </a>
                  </li>
                  <li>
                    <a
                      href="/"
                      className={styles.mobileNavLink}
                      onClick={() => setIsOpen(false)}
                    >
                      DevSaathi Labs Home
                    </a>
                  </li>
                </>
              )}
            </ul>
          </nav>
        )}
      </div>
    </header>
  );
}
