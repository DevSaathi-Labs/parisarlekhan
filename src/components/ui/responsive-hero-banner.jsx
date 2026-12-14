'use client';

import { Icon } from '@/components/common/icon.jsx';
import { CompanyHeader } from '@/components/common/company-header.jsx';
import { HeroParticleSphere } from '@/components/ui/hero-particle-sphere.jsx';
import { HeroBottomCurve } from '@/components/ui/hero-bottom-curve.jsx';
import styles from './responsive-hero-banner.module.css';

/**
 * Full-bleed atmospheric ResponsiveHeroBanner adapted for DevSaathi Labs.
 * Combines the glowing horizon composition, floating capsule header, and
 * centered product positioning without placeholder space/CDN defaults.
 */
export function ResponsiveHeroBanner() {
  return (
    <section id="home" className={styles.heroSection} aria-labelledby="company-hero-heading">
      {/* Atmospheric Particle Sphere, Cobalt Halo & Shallow Bottom Curve */}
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
          </defs>

          <circle cx="720" cy="395" r="370" fill="url(#dsCoreGlow)" />
        </svg>
        <HeroBottomCurve />
      </div>

      {/* Fixed Top Header (Logo Left + Floating Pill Navigation Right) */}
      <CompanyHeader />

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
