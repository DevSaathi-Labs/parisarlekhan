'use client';

import { useEffect } from 'react';
import {
  attemptChunkReload,
  hardReloadPage,
  isChunkLoadError,
} from '@/utils/chunk-error.js';

export default function GlobalErrorPage({ error, reset }) {
  const isChunkError = isChunkLoadError(error);
  const errorId = error?.errorId || 'ERR_GLOBAL';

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
    <html lang="en">
      <body style={{ fontFamily: 'sans-serif', padding: '2rem', maxWidth: '600px', margin: '0 auto' }}>
        <h1>{isChunkError ? 'A new version is available' : 'Something went wrong'}</h1>
        <p>
          {isChunkError
            ? 'This page needs to reload to fetch the latest application files.'
            : error?.message || 'An unrecoverable error occurred.'}{' '}
          (Error ID: <code>{errorId}</code>)
        </p>
        <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem', alignItems: 'center' }}>
          <button type="button" onClick={handleRetry}>
            {isChunkError ? 'Reload page' : 'Reload'}
          </button>
          <a href={`/feedback?tool=Global&errorId=${encodeURIComponent(errorId)}`}>
            Report Issue
          </a>
        </div>
      </body>
    </html>
  );
}
