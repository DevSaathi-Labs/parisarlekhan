'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Icon } from './icon.jsx';
import { SITE_CONFIG } from '@/config/site.js';
import styles from './navbar.module.css';

/**
 * Exactly four approved navigation items.
 */
const NAV_ITEMS = Object.freeze([
  { label: 'Home', href: '/' },
  { label: 'Smart Assignment', href: '/smart-assignment' },
  { label: 'Tools', href: '/tools' },
  { label: 'Beta Feedback', href: '/feedback' },
]);

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname() || '/';

  // Helper to determine if a route is active
  const isItemActive = (href) => {
    if (href === '/') {
      return pathname === '/';
    }
    return pathname.startsWith(href);
  };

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

  return (
    <header className={styles.header}>
      <div className={styles.headerContainer}>
        {/* Brand Identity */}
        <div className={styles.brand}>
          <a href="/" className={styles.brandLink} aria-label={`${SITE_CONFIG.name} Home`}>
            <img
              src="/logo.png"
              alt="ParisarLekhan logo"
              width={32}
              height={32}
              className={styles.brandLogo}
            />
            <span className={styles.brandName}>{SITE_CONFIG.name}</span>
          </a>
        </div>

        {/* Desktop Navigation - Exactly 4 items */}
        <nav className={styles.desktopNav} aria-label="Main Navigation">
          <ul className={styles.navList}>
            {NAV_ITEMS.map((item) => {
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
        </nav>

        {/* Mobile Navigation Toggle */}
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

        {/* Mobile Dropdown Menu - Exactly 4 items */}
        {isOpen && (
          <nav
            id="mobile-navigation"
            className={styles.mobileMenu}
            aria-label="Mobile Navigation"
          >
            <ul className={styles.mobileNavList}>
              {NAV_ITEMS.map((item) => {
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
            </ul>
          </nav>
        )}
      </div>
    </header>
  );
}
