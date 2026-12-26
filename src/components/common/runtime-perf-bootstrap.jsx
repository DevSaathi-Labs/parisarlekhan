'use client';

import { useEffect } from 'react';
import { retryImport } from '@/utils/chunk-error.js';

/**
 * Unregisters any legacy service worker and clears stale Workbox caches so
 * returning browsers never stay pinned to old HTML/chunk manifests, and
 * collects Core Web Vitals (`LCP`, `INP`, `CLS`, `FCP`, `TTFB`) into `window.__webVitals`.
 */
export function RuntimePerfBootstrap() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const recordMetric = (metric) => {
      if (!window.__webVitals) window.__webVitals = {};
      const entry = {
        value: metric.value,
        rating: metric.rating,
        delta: metric.delta,
        id: metric.id,
      };
      window.__webVitals[metric.name] = entry;
      // Privacy-first local aggregate RUM log (no file metadata, no IP, no external endpoint)
      console.info('[web-vitals]', {
        metric: metric.name,
        value: Math.round(metric.value * 1000) / 1000,
        rating: metric.rating,
        route: window.location.pathname,
      });
    };

    const initVitalsAndCleanupSw = () => {
      retryImport(() => import('web-vitals'), 3)
        .then(({ onLCP, onINP, onCLS, onFCP, onTTFB }) => {
          onLCP(recordMetric);
          onINP(recordMetric);
          onCLS(recordMetric);
          onFCP(recordMetric);
          onTTFB(recordMetric);
        })
        .catch(() => {});

      // The service worker is generated into the static export by the production build.
      // Skip registration during `next dev`, where /sw.js is intentionally absent.
      if (
        process.env.NODE_ENV === 'production' &&
        'serviceWorker' in navigator &&
        window.location.protocol.startsWith('http')
      ) {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
          .catch(() => {});
      }

      if (typeof caches !== 'undefined') {
        caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((k) => /^(?:parisarlekhan|pl|workbox)-/i.test(k))
                .map((k) => caches.delete(k)),
            ),
          )
          .catch(() => {});
      }
    };

    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(initVitalsAndCleanupSw, { timeout: 2500 });
    } else {
      setTimeout(initVitalsAndCleanupSw, 200);
    }
  }, []);

  return null;
}
