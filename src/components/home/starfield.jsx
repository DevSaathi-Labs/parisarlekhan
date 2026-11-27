/**
 * @fileoverview Ambient Starfield & Atmospheric Background.
 * Renders static and softly twinkling points using pure CSS/SVG.
 * Zero CPU animation loops; respect prefers-reduced-motion.
 */

import styles from './starfield.module.css';

export function Starfield() {
  return (
    <div className={styles.starfield} aria-hidden="true">
      {/* Background Deep Sky Glows */}
      <div className={styles.ambientNebulaLeft} />
      <div className={styles.ambientNebulaRight} />

      {/* SVG Stars */}
      <svg className={styles.starsSvg} xmlns="http://www.w3.org/2000/svg">
        {/* Layer 1: Distant micro-stars */}
        <circle cx="8%" cy="14%" r="1" className={styles.starDim} />
        <circle cx="18%" cy="38%" r="0.8" className={styles.starFixed} />
        <circle cx="28%" cy="22%" r="1.2" className={styles.starTwinkle1} />
        <circle cx="34%" cy="62%" r="0.7" className={styles.starFixed} />
        <circle cx="45%" cy="18%" r="1" className={styles.starDim} />
        <circle cx="52%" cy="42%" r="0.8" className={styles.starFixed} />
        <circle cx="62%" cy="12%" r="1.3" className={styles.starTwinkle2} />
        <circle cx="70%" cy="32%" r="0.9" className={styles.starDim} />
        <circle cx="82%" cy="16%" r="1.4" className={styles.starTwinkle1} />
        <circle cx="92%" cy="40%" r="0.8" className={styles.starFixed} />

        {/* Layer 2: Subtle lower-quadrant stars */}
        <circle cx="12%" cy="75%" r="0.9" className={styles.starFixed} />
        <circle cx="22%" cy="88%" r="1.1" className={styles.starTwinkle2} />
        <circle cx="78%" cy="70%" r="1" className={styles.starDim} />
        <circle cx="88%" cy="82%" r="1.2" className={styles.starTwinkle1} />
        <circle cx="95%" cy="65%" r="0.8" className={styles.starFixed} />
      </svg>
    </div>
  );
}
