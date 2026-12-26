'use client';

import { useEffect, useMemo } from 'react';
import { Button } from '@/components/common/button.jsx';
import {
  attemptChunkReload,
  hardReloadPage,
  isChunkLoadError,
} from '@/utils/chunk-error.js';

export default function AppErrorPage({ error, reset }) {
  const isChunkError = isChunkLoadError(error);
  const errorId = useMemo(
    () =>
      error?.errorId ||
      `ERR_APP-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    [error]
  );

  useEffect(() => {
    if (isChunkError) {
      attemptChunkReload();
    }
  }, [isChunkError]);

  const handleRetry = () => {
    if (isChunkError) {
      hardReloadPage();
      return;
    }
    reset?.();
  };

  return (
    <div style={{ maxWidth: '640px', margin: '3rem auto', padding: '1.5rem' }} role="alert">
      <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.75rem' }}>
        {isChunkError ? 'A new version is available' : 'Unexpected Application Error'}
      </h1>
      <p style={{ marginBottom: '1rem', color: 'var(--color-text-muted)' }}>
        {isChunkError
          ? 'This page needs to reload to fetch the latest application files.'
          : error?.userMessage || error?.message || 'We encountered an unexpected issue while rendering this page.'}
        {' '}(Error ID: <code>{errorId}</code>)
      </p>
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <Button variant="primary" onClick={handleRetry}>
          {isChunkError ? 'Reload page' : 'Try Again'}
        </Button>
        <a
          href={`/feedback?tool=Global&errorId=${encodeURIComponent(errorId)}`}
          style={{ fontSize: '0.875rem', fontWeight: 600, textDecoration: 'underline' }}
        >
          Report Issue
        </a>
      </div>
    </div>
  );
}
