'use client';

import { useEffect, useState } from 'react';
import {
  attemptChunkReload,
  hardReloadPage,
  isChunkLoadError,
} from '@/utils/chunk-error.js';

/**
 * Listens for uncaught window errors and unhandled promise rejections caused by
 * stale/missing dynamic import chunks outside React's error boundary tree.
 */
export function ChunkErrorListener() {
  const [showReloadBanner, setShowReloadBanner] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleChunkFailure = (errorLike) => {
      if (!isChunkLoadError(errorLike)) return;
      const reloaded = attemptChunkReload();
      if (!reloaded) {
        setShowReloadBanner(true);
      }
    };

    const onError = (event) => {
      handleChunkFailure(event?.error || event?.message);
    };

    const onUnhandledRejection = (event) => {
      handleChunkFailure(event?.reason);
    };

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);

    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
    };
  }, []);

  if (!showReloadBanner) return null;

  return (
    <div
      role="alert"
      style={{
        position: 'fixed',
        bottom: '1rem',
        right: '1rem',
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        padding: '0.75rem 1rem',
        borderRadius: '0.5rem',
        background: 'var(--ds-surface, #0E0E10)',
        color: '#ffffff',
        border: '1px solid #315eff',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
        fontSize: '0.875rem',
      }}
    >
      <span>A new version is available</span>
      <button
        type="button"
        onClick={hardReloadPage}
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
        Reload page
      </button>
    </div>
  );
}
