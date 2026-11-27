'use client';

/**
 * @fileoverview ParisarLekhan Editorial Moon Visual Component.
 * Integrates:
 * - Realtime procedural WebGL lunar surface with continuous axial rotation
 * - Dynamic phase illumination cycling
 * - Thin orbital ring with phase-synchronized warm-gold orbit marker
 * - Pointer-drag interaction with momentum inertia
 * - Soft atmospheric corona and depth glow
 * - Resilient static fallback with matching visual composition
 */

import { useEffect, useRef, useState } from 'react';
import { initMoonRenderer } from './moon-renderer.js';
import styles from './moon-visual.module.css';

export function MoonVisual() {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const markerRef = useRef(null);
  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;

    let controller = null;

    try {
      controller = initMoonRenderer(canvasRef.current, containerRef.current, {
        onPhaseUpdate: (phaseDeg) => {
          if (!markerRef.current) return;
          // Synchronize orbit marker position along the thin orbital ring
          // Orbit radius is roughly 52% of container width (slightly outside the moon sphere)
          const angleRad = (phaseDeg * Math.PI) / 180.0;
          // Elliptical or circular orbit mapping
          const radiusPercent = 49.5; // percent from center
          const x = 50 + radiusPercent * Math.cos(angleRad);
          const y = 50 + radiusPercent * Math.sin(angleRad);
          markerRef.current.style.left = `${x}%`;
          markerRef.current.style.top = `${y}%`;
        },
      });
    } catch {
      // Graceful fallback on WebGL failure or context loss
      setUseFallback(true);
    }

    return () => {
      if (controller) {
        controller.destroy();
      }
    };
  }, []);

  return (
    <div ref={containerRef} className={styles.moonWrapper} aria-hidden="true">
      {/* Outer Atmospheric Corona & Restrained Glow */}
      <div className={styles.outerGlow} />
      <div className={styles.innerAtmosphere} />

      {/* Thin Orbital Ring & Synchronized Orbit Marker */}
      <div className={styles.orbitRing}>
        <div ref={markerRef} className={styles.orbitMarker} />
      </div>

      {/* WebGL Canvas or SVG Static Fallback */}
      {!useFallback ? (
        <canvas ref={canvasRef} className={styles.webglCanvas} />
      ) : (
        <div className={styles.sphere}>
          <svg
            viewBox="0 0 300 300"
            className={styles.svgSurface}
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              {/* Lunar base illumination gradient: right hemisphere brightly lit */}
              <radialGradient id="moonBaseFallback" cx="72%" cy="46%" r="65%">
                <stop offset="0%" stopColor="#f5f2eb" />
                <stop offset="35%" stopColor="#e2ded4" />
                <stop offset="65%" stopColor="#8f95a3" />
                <stop offset="85%" stopColor="#2c313c" />
                <stop offset="100%" stopColor="#1c2028" />
              </radialGradient>

              {/* Maria (lunar seas) */}
              <radialGradient id="mareGradFallback" cx="45%" cy="40%" r="60%">
                <stop offset="0%" stopColor="#2c313c" stopOpacity="0.75" />
                <stop offset="60%" stopColor="#1e222a" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#14171d" stopOpacity="0.95" />
              </radialGradient>

              {/* Crater rim highlight */}
              <linearGradient id="craterRimFallback" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#1c2028" stopOpacity="0.5" />
              </linearGradient>

              {/* Strong right-illuminated terminator overlay */}
              <linearGradient id="terminatorSplit" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#05060a" stopOpacity="0.82" />
                <stop offset="42%" stopColor="#0b0e18" stopOpacity="0.65" />
                <stop offset="55%" stopColor="#2c313c" stopOpacity="0.15" />
                <stop offset="100%" stopColor="#f5f2eb" stopOpacity="0.0" />
              </linearGradient>

              <clipPath id="moonClipFallback">
                <circle cx="150" cy="150" r="146" />
              </clipPath>
            </defs>

            {/* Base lunar sphere */}
            <circle cx="150" cy="150" r="146" fill="url(#moonBaseFallback)" />

            {/* Surface Features masked inside the sphere */}
            <g clipPath="url(#moonClipFallback)">
              {/* Oceanus Procellarum & Mare Imbrium */}
              <path
                d="M 65 90 C 85 70, 135 60, 160 85 C 175 100, 165 140, 135 150 C 105 160, 75 140, 60 120 Z"
                fill="url(#mareGradFallback)"
              />
              {/* Mare Serenitatis & Mare Tranquillitatis */}
              <ellipse cx="195" cy="115" rx="36" ry="28" fill="url(#mareGradFallback)" />
              <path
                d="M 180 135 C 205 130, 230 145, 235 170 C 235 190, 210 205, 185 195 C 165 185, 170 150, 180 135 Z"
                fill="url(#mareGradFallback)"
              />
              {/* Mare Crisium */}
              <ellipse cx="245" cy="115" rx="18" ry="22" fill="url(#mareGradFallback)" opacity="0.9" />

              {/* Mare Nubium */}
              <path
                d="M 100 170 C 130 170, 150 195, 140 225 C 130 250, 100 245, 90 225 C 80 205, 85 180, 100 170 Z"
                fill="url(#mareGradFallback)"
              />

              {/* Tycho Crater and Ray System */}
              <circle cx="155" cy="245" r="9" fill="#e2ded4" stroke="url(#craterRimFallback)" strokeWidth="1.5" />
              <circle cx="155" cy="245" r="5" fill="#8f95a3" />
              <path d="M 155 236 L 145 160" stroke="#f5f2eb" strokeWidth="0.8" opacity="0.35" />
              <path d="M 160 238 L 210 180" stroke="#f5f2eb" strokeWidth="0.8" opacity="0.35" />

              {/* Copernicus Crater */}
              <circle cx="125" cy="125" r="10" fill="#d9d5cc" stroke="url(#craterRimFallback)" strokeWidth="1.2" />
              <circle cx="125" cy="125" r="3" fill="#f5f2eb" />

              {/* Terminator shadow split */}
              <circle cx="150" cy="150" r="146" fill="url(#terminatorSplit)" />
            </g>

            {/* Subtle limb highlight */}
            <circle
              cx="150"
              cy="150"
              r="145.5"
              fill="none"
              stroke="#f5f2eb"
              strokeWidth="1.2"
              opacity="0.25"
            />
          </svg>
        </div>
      )}
    </div>
  );
}
