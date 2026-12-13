'use client';

import { useState, useEffect, useRef } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import { ThemeSwitcher } from '@/components/ui/theme-switcher.jsx';
import { HeroParticleSphere } from '@/components/ui/hero-particle-sphere.jsx';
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
      return [...scopeEl.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')]
        .filter((el) => el.offsetParent !== null);
    };

    const rafFocus = window.requestAnimationFrame(() => {
      const firstLink = mobileMenuRef.current?.querySelector('a[href], button:not([disabled])');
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
    <section id="home" className={styles.heroSection} aria-labelledby="company-hero-heading">
      {/* Atmospheric Particle Sphere, Cobalt Halo & Side Valley Ridges */}
      <div className={styles.atmosphereLayer} aria-hidden="true">
        <div className={styles.ambientGlowTop} />
        <HeroParticleSphere className={styles.particleSphereCanvas} />
        <svg
          className={styles.horizonSvg}
          viewBox="0 0 1440 860"
          fill="none"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
          role="presentation"
        >
          <defs>
            <radialGradient id="dsCoreGlow" cx="50%" cy="46%" r="50%">
              <stop offset="0%" stopColor="#0042FF" stopOpacity="0.2" className={styles.planetStopCore} />
              <stop offset="58%" stopColor="#0042FF" stopOpacity="0.06" className={styles.haloStopCobalt1} />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" className={styles.planetStopEdge} />
            </radialGradient>

            {/* Left & Right Slope Body Fill (subtle luminous crest fading to canvas) */}
            <linearGradient id="sideSlopeLeftFill" x1="0" y1="80" x2="360" y2="760" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0042FF" stopOpacity="0.28" className={styles.slopeFillPeak} />
              <stop offset="34%" stopColor="#0042FF" stopOpacity="0.12" className={styles.slopeFillMid} />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.96" className={styles.slopeFillBase} />
            </linearGradient>
            <linearGradient id="sideSlopeRightFill" x1="1440" y1="80" x2="1080" y2="760" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0042FF" stopOpacity="0.28" className={styles.slopeFillPeak} />
              <stop offset="34%" stopColor="#0042FF" stopOpacity="0.12" className={styles.slopeFillMid} />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.96" className={styles.slopeFillBase} />
            </linearGradient>

            {/* Luminous Ridge Rim Strokes in Official DevSaathi Palette */}
            <linearGradient id="sideRimLeft" x1="0" y1="100" x2="680" y2="790" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FA500F" stopOpacity="0.55" className={styles.rimStopWarm} />
              <stop offset="22%" stopColor="#FFFFFF" stopOpacity="0.72" className={styles.rimStopBright} />
              <stop offset="52%" stopColor="#0042FF" stopOpacity="0.9" className={styles.rimStopCobalt} />
              <stop offset="100%" stopColor="#0042FF" stopOpacity="0.06" className={styles.rimStopFade} />
            </linearGradient>
            <linearGradient id="sideRimRight" x1="1440" y1="100" x2="760" y2="790" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FA500F" stopOpacity="0.55" className={styles.rimStopWarm} />
              <stop offset="22%" stopColor="#FFFFFF" stopOpacity="0.72" className={styles.rimStopBright} />
              <stop offset="52%" stopColor="#0042FF" stopOpacity="0.9" className={styles.rimStopCobalt} />
              <stop offset="100%" stopColor="#0042FF" stopOpacity="0.06" className={styles.rimStopFade} />
            </linearGradient>

            {/* Fine tactile stipple pattern echoing halftone & particle sphere */}
            <pattern id="slopeGrainPattern" width="8" height="8" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="0.85" fill="#0042FF" fillOpacity="0.28" className={styles.grainDotPrimary} />
              <circle cx="6" cy="5.5" r="0.6" fill="#FFFFFF" fillOpacity="0.14" className={styles.grainDotSecondary} />
            </pattern>

            <filter id="sideRidgeAura" x="-12%" y="-12%" width="124%" height="124%">
              <feGaussianBlur stdDeviation="20" />
            </filter>
          </defs>

          <circle cx="720" cy="395" r="370" fill="url(#dsCoreGlow)" />

          {/* Sweeping Left Valley Slope */}
          <path
            d="M -20 90 C 125 235, 225 495, 415 685 C 525 785, 640 805, 760 860 L -20 860 Z"
            fill="url(#sideSlopeLeftFill)"
          />
          <path
            d="M -20 90 C 125 235, 225 495, 415 685 C 525 785, 640 805, 760 860 L -20 860 Z"
            fill="url(#slopeGrainPattern)"
            opacity="0.75"
          />

          {/* Sweeping Right Valley Slope */}
          <path
            d="M 1460 90 C 1315 235, 1215 495, 1025 685 C 915 785, 800 805, 680 860 L 1460 860 Z"
            fill="url(#sideSlopeRightFill)"
          />
          <path
            d="M 1460 90 C 1315 235, 1215 495, 1025 685 C 915 785, 800 805, 680 860 L 1460 860 Z"
            fill="url(#slopeGrainPattern)"
            opacity="0.75"
          />

          {/* Atmospheric Glow Aura Along Both Ridge Crests */}
          <path
            className={styles.ridgeAuraPath}
            d="M -20 90 C 125 235, 225 495, 415 685 C 525 785, 640 805, 740 835"
            stroke="url(#sideRimLeft)"
            strokeWidth="22"
            filter="url(#sideRidgeAura)"
            opacity="0.68"
            fill="none"
          />
          <path
            className={styles.ridgeAuraPath}
            d="M 1460 90 C 1315 235, 1215 495, 1025 685 C 915 785, 800 805, 700 835"
            stroke="url(#sideRimRight)"
            strokeWidth="22"
            filter="url(#sideRidgeAura)"
            opacity="0.68"
            fill="none"
          />

          {/* Crisp Ridge Rim Highlights Left & Right */}
          <path
            d="M -20 90 C 125 235, 225 495, 415 685 C 525 785, 640 805, 740 835"
            stroke="url(#sideRimLeft)"
            strokeWidth="1.75"
            fill="none"
          />
          <path
            d="M 1460 90 C 1315 235, 1215 495, 1025 685 C 915 785, 800 805, 700 835"
            stroke="url(#sideRimRight)"
            strokeWidth="1.75"
            fill="none"
          />
        </svg>
        <div className={styles.bottomVignette} />
      </div>

      {/* Fixed Top Header (Logo Left + Floating Pill Navigation Right) */}
      <header ref={headerRef} className={`${styles.header} ${scrolled ? styles.headerScrolled : ''}`}>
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
            <button
              ref={menuToggleRef}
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

              <div className={styles.mobileMenuFooter}>
                <div className={styles.mobileThemeRow}>
                  <span className={styles.mobileThemeLabel}>Appearance</span>
                  <ThemeSwitcher />
                </div>
                <a
                  href="/contact"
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
              <span className={styles.btnLabel}>Explore our products</span>
              <span className={styles.primaryIcon} aria-hidden="true">
                <Icon name="arrow-up-right" size={16} />
              </span>
            </a>
            <a href="/tools" className={styles.secondaryBtn}>
              <span className={styles.secondaryIcon} aria-hidden="true">
                <Icon name="layers" size={16} />
              </span>
              <span className={styles.btnLabel}>Meet ParisarLekhan</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
