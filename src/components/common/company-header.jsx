'use client';

import { useState, useEffect, useRef } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import { ThemeSwitcher } from '@/components/ui/theme-switcher.jsx';
import { SITE_CONFIG } from '@/config/site.js';
import styles from '@/components/ui/responsive-hero-banner.module.css';

export const COMPANY_NAV_LINKS = Object.freeze([
  { label: 'Home', href: '/' },
  { label: 'Products', href: '/#products' },
  { label: 'Who we build for', href: '/#audience' },
  { label: 'About', href: '/#about' },
  { label: 'Contact', href: '/#contact' },
]);

/**
 * Shared DevSaathi Labs company header (logo left, pill navigation + theme switcher right).
 * Used inside ResponsiveHeroBanner on "/" and via Navbar on company sub-pages.
 */
export function CompanyHeader({ withSpacer = false }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuToggleRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const headerRef = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 18);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const getFocusable = () => {
      const scopeEl = headerRef.current;
      if (!scopeEl) return [];
      return [
        ...scopeEl.querySelectorAll(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((el) => el.offsetParent !== null);
    };

    const rafFocus = window.requestAnimationFrame(() => {
      const firstLink = mobileMenuRef.current?.querySelector(
        'a[href], button:not([disabled])',
      );
      firstLink?.focus();
    });

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileMenuOpen(false);
        menuToggleRef.current?.focus();
        return;
      }

      if (event.key === 'Tab') {
        const focusable = getFocusable();
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafFocus);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const closeMenu = () => {
    setMobileMenuOpen(false);
    menuToggleRef.current?.focus();
  };

  return (
    <>
      <header
        ref={headerRef}
        className={`${styles.header} ${scrolled ? styles.headerScrolled : ''}`}
      >
        <div className={styles.headerContainer}>
          <a href="/" className={styles.brandLink} aria-label="DevSaathi Labs Home">
            <picture>
              <source type="image/webp" srcSet="/logo.webp" />
              <img
                src="/logo.png"
                alt="DevSaathi Labs logo"
                width={32}
                height={32}
                decoding="async"
                fetchPriority="high"
                className={styles.brandLogo}
              />
            </picture>
            <span className={styles.brandName}>DevSaathi Labs</span>
          </a>

          <nav className={styles.desktopNav} aria-label="Main Navigation">
            <div className={styles.navPillBar}>
              <ul className={styles.navList}>
                {COMPANY_NAV_LINKS.map((item) => (
                  <li key={item.href}>
                    <a href={item.href} className={styles.navLink}>
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
              <span className={styles.navDivider} aria-hidden="true" />
              <ThemeSwitcher />
            </div>
          </nav>

          <div className={styles.mobileHeaderControls}>
            <button
              ref={menuToggleRef}
              type="button"
              className={styles.mobileMenuToggle}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="hero-mobile-navigation"
              aria-label={
                mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'
              }
            >
              <Icon name={mobileMenuOpen ? 'close' : 'menu'} size={20} />
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <>
            <div
              className={styles.mobileBackdrop}
              aria-hidden="true"
              onClick={closeMenu}
            />
            <nav
              ref={mobileMenuRef}
              id="hero-mobile-navigation"
              className={styles.mobileMenu}
              aria-label="Mobile Navigation"
            >
              <ul className={styles.mobileNavList}>
                {COMPANY_NAV_LINKS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className={styles.mobileNavLink}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>

              <div className={styles.mobileMenuFooter}>
                <div className={styles.mobileThemeRow}>
                  <span className={styles.mobileThemeLabel}>Appearance</span>
                  <ThemeSwitcher />
                </div>
                <a
                  href={`mailto:${SITE_CONFIG.supportEmail}?subject=${encodeURIComponent('Hello DevSaathi Labs')}`}
                  className={styles.mobileContactCta}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Write directly to us &rarr;
                </a>
              </div>
            </nav>
          </>
        )}
      </header>
      {withSpacer && <div className={styles.headerSpacer} aria-hidden="true" />}
    </>
  );
}
