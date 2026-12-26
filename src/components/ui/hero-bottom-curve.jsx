import styles from './hero-bottom-curve.module.css';

const LEFT_CURVE_PATH = 'M0 0 C 420 150, 760 168, 960 168';
const RIGHT_CURVE_PATH = 'M1920 0 C 1500 150, 1160 168, 960 168';
const BOWL_FILL_PATH =
  'M0 0 C 420 150, 760 168, 960 168 C 1160 168, 1500 150, 1920 0 L1920 200 L0 200 Z';
const ECHO_CURVE_PATH =
  'M0 26 C 420 176, 760 194, 960 194 C 1160 194, 1500 176, 1920 26';

/**
 * Shallow luminous bowl curve anchored at the bottom of the DevSaathi Labs hero.
 * Inline SVG with non-scaling strokes, static bloom, center vignette, and CSS-only
 * stroke-dashoffset pulse animation.
 */
export function HeroBottomCurve() {
  return (
    <div className={styles.curveWrap} aria-hidden="true">
      <svg
        className={styles.curveSvg}
        viewBox="0 0 1920 200"
        preserveAspectRatio="none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="presentation"
      >
        <defs>
          <linearGradient id="heroCurveFillGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--curve-brand)', stopOpacity: 0.5 }} />
            <stop offset="100%" style={{ stopColor: 'var(--curve-brand-deep)', stopOpacity: 0 }} />
          </linearGradient>

          <radialGradient
            id="heroCurveCenterFade"
            cx="50%"
            cy="96%"
            r="58%"
            fx="50%"
            fy="96%"
          >
            <stop offset="0%" style={{ stopColor: 'var(--curve-fade-core)', stopOpacity: 0.85 }} />
            <stop offset="55%" style={{ stopColor: 'var(--curve-fade-core)', stopOpacity: 0.45 }} />
            <stop offset="100%" style={{ stopColor: 'var(--curve-fade-core)', stopOpacity: 0 }} />
          </radialGradient>

          <linearGradient
            id="heroCurveStrokeLeft"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2="960"
            y2="0"
          >
            <stop offset="0%" style={{ stopColor: 'var(--curve-warm-tip)', stopOpacity: 0.92 }} />
            <stop offset="26%" style={{ stopColor: 'var(--curve-light-blue)', stopOpacity: 0.92 }} />
            <stop offset="68%" style={{ stopColor: 'var(--curve-brand)', stopOpacity: 0.8 }} />
            <stop offset="100%" style={{ stopColor: 'var(--curve-brand)', stopOpacity: 0 }} />
          </linearGradient>

          <linearGradient
            id="heroCurveStrokeRight"
            gradientUnits="userSpaceOnUse"
            x1="1920"
            y1="0"
            x2="960"
            y2="0"
          >
            <stop offset="0%" style={{ stopColor: 'var(--curve-warm-tip)', stopOpacity: 0.92 }} />
            <stop offset="26%" style={{ stopColor: 'var(--curve-light-blue)', stopOpacity: 0.92 }} />
            <stop offset="68%" style={{ stopColor: 'var(--curve-brand)', stopOpacity: 0.8 }} />
            <stop offset="100%" style={{ stopColor: 'var(--curve-brand)', stopOpacity: 0 }} />
          </linearGradient>

          <filter id="heroCurveBloom" x="-10%" y="-25%" width="120%" height="150%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>

        {/* Bowl gradient fill below the curve */}
        <path
          className={styles.fillPath}
          d={BOWL_FILL_PATH}
          fill="url(#heroCurveFillGrad)"
        />

        {/* Centre dark radial fade keeping the middle clean and edges glowing */}
        <rect x="0" y="0" width="1920" height="200" fill="url(#heroCurveCenterFade)" />

        {/* Faint lower echo line (~26px lower, 1px, 22% opacity) */}
        <path
          d={ECHO_CURVE_PATH}
          stroke="var(--curve-light-blue)"
          strokeWidth="1"
          strokeOpacity="0.22"
          vectorEffect="nonScalingStroke"
        />

        {/* Static bloom (8px, 30% opacity, feGaussianBlur stdDeviation="4") */}
        <g opacity="0.3" filter="url(#heroCurveBloom)">
          <path
            d={LEFT_CURVE_PATH}
            stroke="url(#heroCurveStrokeLeft)"
            strokeWidth="8"
            vectorEffect="nonScalingStroke"
          />
          <path
            d={RIGHT_CURVE_PATH}
            stroke="url(#heroCurveStrokeRight)"
            strokeWidth="8"
            vectorEffect="nonScalingStroke"
          />
        </g>

        {/* Main crisp 1.6px curve strokes */}
        <path
          d={LEFT_CURVE_PATH}
          stroke="url(#heroCurveStrokeLeft)"
          strokeWidth="1.6"
          vectorEffect="nonScalingStroke"
        />
        <path
          d={RIGHT_CURVE_PATH}
          stroke="url(#heroCurveStrokeRight)"
          strokeWidth="1.6"
          vectorEffect="nonScalingStroke"
        />

        {/* Travelling light pulses (stroke-dashoffset only) */}
        <path
          className={styles.pulseLeft}
          d={LEFT_CURVE_PATH}
          pathLength={100}
          stroke="var(--curve-pulse-left)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeDasharray="7 93"
          vectorEffect="nonScalingStroke"
        />
        <path
          className={styles.pulseRight}
          d={RIGHT_CURVE_PATH}
          pathLength={100}
          stroke="var(--curve-light-blue)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeDasharray="7 93"
          vectorEffect="nonScalingStroke"
        />
      </svg>
    </div>
  );
}
