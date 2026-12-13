'use client';

import { useEffect, useRef, useState } from 'react';

const DESKTOP_DOT_COUNT = 540;
const MOBILE_DOT_COUNT = 160;

function isLowPowerOrReducedMotion() {
  if (typeof window === 'undefined') return true;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
  if (typeof navigator !== 'undefined') {
    if (navigator.connection?.saveData) return true;
    if (typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 2) return true;
    if (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 2) return true;
  }
  return false;
}

function buildFibonacciSphere(count) {
  const points = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i += 1) {
    const y = 1 - (i / (count - 1)) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const x = Math.cos(theta) * radiusAtY;
    const z = Math.sin(theta) * radiusAtY;
    // Deterministic subtle color channel distribution: ~72% cobalt/white, ~22% bright tint, ~6% warm momentum dot
    const bucket = i % 17;
    const role = bucket === 0 ? 'warm' : bucket % 4 === 0 ? 'cobalt' : 'primary';
    points.push({ x, y, z, role });
  }
  return points;
}

/**
 * Ambient rotating 3D bioluminescent-inspired particle sphere rendered in
 * official DevSaathi Labs colours (#0042FF Cobalt Blue, #FFFFFF White /
 * #000000 Black, and sparse #FA500F / #DE7356 accents).
 *
 * Mounts purely client-side so SSR remains lightweight and clean, pauses when
 * scrolled off-screen, and renders a crisp static projection under reduced motion.
 */
export function HeroParticleSphere({ className = '' }) {
  const canvasRef = useRef(null);
  const [mounted, setMounted] = useState(false);
  const [disabled, setDisabled] = useState(false);

  useEffect(() => {
    if (isLowPowerOrReducedMotion()) {
      setDisabled(true);
      return undefined;
    }
    let cancelled = false;
    const activate = () => {
      if (!cancelled) setMounted(true);
    };
    let idleId;
    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(activate, { timeout: 600 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback?.(idleId);
      };
    }
    idleId = window.setTimeout(activate, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(idleId);
    };
  }, []);

  useEffect(() => {
    if (!mounted) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    if (isLowPowerOrReducedMotion()) {
      setDisabled(true);
      return undefined;
    }

    let points = buildFibonacciSphere(window.innerWidth < 768 ? MOBILE_DOT_COUNT : DESKTOP_DOT_COUNT);
    let currentIsMobile = window.innerWidth < 768;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hoverCapable = window.matchMedia('(hover: hover)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let visible = true;
    let pointerX = 0;
    let pointerY = 0;
    let theme = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      const isMobile = width < 768;
      if (isMobile !== currentIsMobile) {
        currentIsMobile = isMobile;
        points = buildFibonacciSphere(isMobile ? MOBILE_DOT_COUNT : DESKTOP_DOT_COUNT);
      }
      dpr = isMobile
        ? Math.min(window.devicePixelRatio || 1, 1.25)
        : Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (angleY, angleX) => {
      ctx.clearRect(0, 0, width, height);
      const isLight = theme === 'light';
      const sphereRadius = Math.min(width * 0.42, height * 0.52, 410);
      const cx = width * 0.5;
      const cy = height * 0.5;
      const fov = sphereRadius * 2.7;

      const cosY = Math.cos(angleY);
      const sinY = Math.sin(angleY);
      const cosX = Math.cos(angleX);
      const sinX = Math.sin(angleX);

      // Soft core halo behind the particle lattice using approved brand tones
      const glowGrad = ctx.createRadialGradient(cx, cy, sphereRadius * 0.1, cx, cy, sphereRadius * 1.15);
      if (isLight) {
        glowGrad.addColorStop(0, 'rgba(0, 66, 255, 0.08)');
        glowGrad.addColorStop(0.55, 'rgba(238, 243, 255, 0.35)');
        glowGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else {
        glowGrad.addColorStop(0, 'rgba(0, 66, 255, 0.22)');
        glowGrad.addColorStop(0.58, 'rgba(0, 66, 255, 0.06)');
        glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, width, height);

      for (let i = 0; i < points.length; i += 1) {
        const p = points[i];
        // Rotate around Y then tilt around X
        const rx = p.x * cosY - p.z * sinY;
        const rz1 = p.x * sinY + p.z * cosY;
        const ry = p.y * cosX - rz1 * sinX;
        const rz = p.y * sinX + rz1 * cosX;

        const zDist = rz * sphereRadius;
        const scale = fov / (fov + zDist + sphereRadius * 0.65);
        const sx = cx + rx * sphereRadius * scale;
        const sy = cy + ry * sphereRadius * scale;

        // Depth cueing from back hemisphere (-1) to front (+1)
        const depthAlpha = Math.max(0.08, Math.min(0.95, 0.42 + rz * 0.48));
        const dotSize = Math.max(0.75, scale * (p.role === 'warm' ? 1.8 : 1.55));

        if (isLight) {
          if (p.role === 'warm') {
            ctx.fillStyle = `rgba(250, 80, 15, ${(depthAlpha * 0.72).toFixed(3)})`;
          } else if (p.role === 'cobalt') {
            ctx.fillStyle = `rgba(0, 66, 255, ${(depthAlpha * 0.78).toFixed(3)})`;
          } else {
            ctx.fillStyle = `rgba(0, 0, 0, ${(depthAlpha * 0.28).toFixed(3)})`;
          }
        } else if (p.role === 'warm') {
          ctx.fillStyle = `rgba(222, 115, 86, ${(depthAlpha * 0.85).toFixed(3)})`;
        } else if (p.role === 'cobalt') {
          ctx.fillStyle = `rgba(0, 66, 255, ${(depthAlpha * 0.95).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${(depthAlpha * 0.58).toFixed(3)})`;
        }

        ctx.beginPath();
        ctx.arc(sx, sy, dotSize, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    resize();

    let angleY = 0.4;
    let angleX = 0.22;

    const onPointerMove = (event) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 0.35;
      pointerY = ((event.clientY - rect.top) / rect.height - 0.5) * 0.25;
    };

    const tick = () => {
      if (!visible) return;
      angleY += 0.0024 + pointerX * 0.004;
      angleX += (0.22 + pointerY - angleX) * 0.03;
      drawFrame(angleY, angleX);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    const onMotionChange = (event) => {
      if (event.matches) {
        window.cancelAnimationFrame(rafId);
        setDisabled(true);
      }
    };

    if (typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', onMotionChange);
    }

    const themeObserver = new MutationObserver(() => {
      theme = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      if (!visible) {
        drawFrame(angleY, angleX);
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              visible = Boolean(entry && entry.isIntersecting);
              if (visible) {
                window.cancelAnimationFrame(rafId);
                rafId = window.requestAnimationFrame(tick);
              }
            },
            { threshold: 0.02 },
          )
        : null;

    if (intersectionObserver) {
      intersectionObserver.observe(canvas);
    }

    window.addEventListener('resize', resize, { passive: true });
    if (hoverCapable) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      if (typeof motionQuery.removeEventListener === 'function') {
        motionQuery.removeEventListener('change', onMotionChange);
      }
      themeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      window.removeEventListener('resize', resize);
      if (hoverCapable) {
        window.removeEventListener('pointermove', onPointerMove);
      }
    };
  }, [mounted, disabled]);

  if (!mounted || disabled) return null;

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
