'use client';

import { useEffect, useState } from 'react';

/**
 * Registers the Workbox Service Worker after initial load, surfaces a visible
 * "New version available, refresh" prompt when an update is waiting, and
 * collects Core Web Vitals (`LCP`, `INP`, `CLS`, `FCP`, `TTFB`) into `window.__webVitals`.
 */
export function RuntimePerfBootstrap() {
  const [waitingWorker, setWaitingWorker] = useState(null);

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

    let refreshing = false;
    const onControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    const initVitalsAndSw = () => {
      import('web-vitals')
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
        navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
        navigator.serviceWorker
          .register('/sw.js', { scope: '/' })
          .then((reg) => {
            if (reg.waiting) {
              setWaitingWorker(reg.waiting);
            }
            reg.addEventListener('updatefound', () => {
              const installing = reg.installing;
              if (!installing) return;
              installing.addEventListener('statechange', () => {
                if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                  setWaitingWorker(installing);
                }
              });
            });
          })
          .catch(() => {});
      }
    };

    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(initVitalsAndSw, { timeout: 2500 });
    } else {
      setTimeout(initVitalsAndSw, 200);
    }

    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      }
    };
  }, []);

  if (!waitingWorker) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: '1rem',
        right: '1rem',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        padding: '0.75rem 1rem',
        borderRadius: '0.5rem',
        background: '#0b1020',
        color: '#ffffff',
        border: '1px solid #315eff',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
        fontSize: '0.875rem',
      }}
    >
      <span>New version available</span>
      <button
        type="button"
        onClick={() => waitingWorker.postMessage({ type: 'SKIP_WAITING' })}
        style={{
          background: '#0042FF',
          color: '#ffffff',
          border: 'none',
          borderRadius: '0.375rem',
          padding: '0.35rem 0.75rem',
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        Refresh
      </button>
    </div>
  );
}
