'use client';

import { useEffect, useState } from 'react';
import styles from './ember-waves.module.css';

/**
 * Restrained light-first atmospheric wave layer for the DevSaathi Labs homepage hero.
 * Uses strictly approved brand tokens (#0042FF Electric Cobalt, #EEF3FF Surface Blue,
 * and subtle #DE7356 Saathi Terracotta warmth) at low opacity behind hero content.
 * Pauses CSS transform animations on hidden tabs and respects prefers-reduced-motion.
 */
export function EmberWaves() {
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;

    const handleVisibilityChange = () => {
      setIsPaused(document.hidden);
    };

    handleVisibilityChange();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return (
    <div
      className={`${styles.waveStage} ${isPaused ? styles.paused : ''}`}
      data-paused={isPaused ? 'true' : 'false'}
      aria-hidden="true"
    >
      {/* Layer 1: Subtle pale-blue horizon wave behind hero */}
      <svg
        className={`${styles.waveLayer} ${styles.waveSoftBlue}`}
        viewBox="0 0 1440 640"
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
        focusable="false"
      >
        <defs>
          <linearGradient id="dsHorizonBlueGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EEF3FF" stopOpacity="0" />
            <stop offset="38%" stopColor="#EEF3FF" stopOpacity="0.85" />
            <stop offset="72%" stopColor="#0042FF" stopOpacity="0.05" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M-80,260 C260,410 560,440 900,300 C1160,190 1330,100 1520,30 L1520,640 L-80,640 Z"
          fill="url(#dsHorizonBlueGrad)"
        />
      </svg>

      {/* Layer 2: Delicate cobalt-to-terracotta light contour */}
      <svg
        className={`${styles.waveLayer} ${styles.waveWarmAccent}`}
        viewBox="0 0 1440 640"
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
        focusable="false"
      >
        <defs>
          <linearGradient id="dsCobaltRibbonGrad" x1="0%" y1="50%" x2="100%" y2="30%">
            <stop offset="0%" stopColor="#0042FF" stopOpacity="0.03" />
            <stop offset="45%" stopColor="#0042FF" stopOpacity="0.14" />
            <stop offset="80%" stopColor="#DE7356" stopOpacity="0.10" />
            <stop offset="100%" stopColor="#FA500F" stopOpacity="0.04" />
          </linearGradient>
          <linearGradient id="dsWarmSweepGrad" x1="10%" y1="60%" x2="100%" y2="40%">
            <stop offset="0%" stopColor="#EEF3FF" stopOpacity="0" />
            <stop offset="50%" stopColor="#DE7356" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path
          d="M-40,350 C250,490 580,485 930,335 C1180,225 1350,145 1520,75 L1520,230 C1310,315 1100,400 850,485 C540,590 210,565 -40,415 Z"
          fill="url(#dsWarmSweepGrad)"
        />
        <path
          d="M-40,350 C250,490 580,485 930,335 C1180,225 1350,145 1520,75"
          fill="none"
          stroke="url(#dsCobaltRibbonGrad)"
          strokeWidth="1.75"
        />
      </svg>

      {/* Layer 3: Subtle shifting ambient light near right column */}
      <div className={styles.moonAmbientLight} />
    </div>
  );
}
