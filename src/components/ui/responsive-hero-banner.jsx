'use client';

import { useState, useEffect } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import { ThemeSwitcher } from '@/components/ui/theme-switcher.jsx';
import styles from './responsive-hero-banner.module.css';

const HERO_NAV_LINKS = Object.freeze([
  { label: 'Home', href: '/' },
  { label: 'Products', href: '/#products' },
  { label: 'Who we build for', href: '/#audience' },
  { label: 'About', href: '/#about' },
  { label: 'Contact', href: '/#contact' },
]);

/**
 * Full-bleed atmospheric ResponsiveHeroBanner adapted for DevSaathi Labs.
 * Combines the glowing horizon composition, floating capsule header, and
 * centered product positioning without placeholder space/CDN defaults.
 */
export function ResponsiveHeroBanner() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 18);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <section id="home" className={styles.heroSection} aria-labelledby="company-hero-heading">
      {/* Atmospheric Obsidian & Luminous Momentum Horizon Arc */}
      <div className={styles.atmosphereLayer} aria-hidden="true">
        <div className={styles.ambientGlowTop} />
        <div className={styles.ambientGlowHorizon} />
        <svg
          className={styles.horizonSvg}
          viewBox="0 0 1440 860"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          xmlns="http://www.w3.org/2000/svg"
          role="presentation"
        >
          <defs>
            <linearGradient id="horizonRimGradient" x1="0" y1="60" x2="1320" y2="860" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0042FF" stopOpacity="0.16" className={styles.rimStopStart} />
              <stop offset="30%" stopColor="#0042FF" stopOpacity="0.68" className={styles.rimStopMid1} />
              <stop offset="56%" stopColor="#0042FF" stopOpacity="0.96" className={styles.rimStopMid2} />
              <stop offset="76%" stopColor="#FFFFFF" stopOpacity="0.94" className={styles.rimStopBright} />
              <stop offset="86%" stopColor="#FA500F" stopOpacity="0.88" className={styles.rimStopOrange} />
              <stop offset="100%" stopColor="#0042FF" stopOpacity="0.45" className={styles.rimStopEnd} />
            </linearGradient>
            <linearGradient id="horizonOuterHalo" x1="120" y1="80" x2="1320" y2="860" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#000000" stopOpacity="0" className={styles.haloStopEdge} />
              <stop offset="45%" stopColor="#0042FF" stopOpacity="0.48" className={styles.haloStopCobalt1} />
              <stop offset="78%" stopColor="#0042FF" stopOpacity="0.34" className={styles.haloStopCobalt2} />
              <stop offset="88%" stopColor="#DE7356" stopOpacity="0.22" className={styles.haloStopWarm} />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" className={styles.haloStopEdge} />
            </linearGradient>
            <radialGradient id="planetBodyGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(1060 220) rotate(135) scale(1100 720)">
              <stop offset="0%" stopColor="#0042FF" stopOpacity="0.12" className={styles.planetStopCore} />
              <stop offset="42%" stopColor="#000000" stopOpacity="0.94" className={styles.planetStopMid} />
              <stop offset="100%" stopColor="#000000" stopOpacity="1" className={styles.planetStopEdge} />
            </radialGradient>
            <filter id="horizonBlurGlow" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="24" />
            </filter>
          </defs>

          {/* Dark planetary curvature filling below-left dark sky */}
          <path
            d="M -80 58 C 440 82, 1020 330, 1345 920 L -80 920 Z"
            fill="url(#planetBodyGrad)"
          />

          {/* Soft luminous rim aura */}
          <path
            d="M -60 54 C 445 78, 1020 326, 1335 900"
            stroke="url(#horizonOuterHalo)"
            strokeWidth="38"
            filter="url(#horizonBlurGlow)"
            fill="none"
          />

          {/* Crisp bright luminous horizon rim */}
          <path
            d="M -60 54 C 445 78, 1020 326, 1335 900"
            stroke="url(#horizonRimGradient)"
            strokeWidth="3.2"
            fill="none"
          />
        </svg>
        <div className={styles.bottomVignette} />
      </div>

      {/* Fixed Top Header (Logo Left + Floating Pill Navigation Right) */}
      <header className={`${styles.header} ${scrolled ? styles.headerScrolled : ''}`}>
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
                {HERO_NAV_LINKS.map((item) => (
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
            <ThemeSwitcher />
            <button
              type="button"
              className={styles.mobileMenuToggle}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="hero-mobile-navigation"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              <Icon name={mobileMenuOpen ? 'close' : 'menu'} size={20} />
            </button>
          </div>

          {mobileMenuOpen && (
            <nav
              id="hero-mobile-navigation"
              className={styles.mobileMenu}
              aria-label="Mobile Navigation"
            >
              <ul className={styles.mobileNavList}>
                {HERO_NAV_LINKS.map((item) => (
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
            </nav>
          )}
        </div>
      </header>

      {/* Centered Atmospheric Hero Stage */}
      <div className={styles.heroInner}>
        <div className={styles.heroCenter}>
          <h1 id="company-hero-heading" className={styles.heroHeadline}>
            with you, with your dreams.
          </h1>

          <p className={styles.heroDescription}>
            At DevSaathi Labs, we build digital tools that make everyday tasks easier, save you time, and help you focus on what matters most.
          </p>

          <div className={styles.heroActions}>
            <a href="#products" className={styles.primaryBtn}>
              <span>Explore our products</span>
              <span className={styles.primaryIcon} aria-hidden="true">
                <Icon name="arrow-up-right" size={16} />
              </span>
            </a>
            <a href="/tools" className={styles.secondaryBtn}>
              <span>Meet ParisarLekhan</span>
              <span className={styles.secondaryIcon} aria-hidden="true">
                <Icon name="chevrons-right" size={16} />
              </span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
