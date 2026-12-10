'use client';

export default function GlobalErrorPage({ error, reset }) {
  const errorId = error?.errorId || 'ERR_GLOBAL';
  return (
    <html lang="en">
      <body style={{ fontFamily: 'sans-serif', padding: '2rem', maxWidth: '600px', margin: '0 auto' }}>
        <h1>Something went wrong</h1>
        <p>
          {error?.message || 'An unrecoverable error occurred.'} (Error ID: <code>{errorId}</code>)
        </p>
        <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
          <button type="button" onClick={() => reset?.()}>
            Reload
          </button>
          <a href={`/feedback?tool=Global&errorId=${encodeURIComponent(errorId)}`}>
            Report Issue
          </a>
        </div>
      </body>
    </html>
  );
}
