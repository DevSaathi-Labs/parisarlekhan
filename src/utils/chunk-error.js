export const CHUNK_RELOAD_STORAGE_KEY = 'chunk-reload-at';
export const CHUNK_RELOAD_COOLDOWN_MS = 30_000;

const CHUNK_ERROR_PATTERNS = [
  /Loading chunk .* failed/i,
  /Loading CSS chunk/i,
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
];

/**
 * Returns true if the thrown value or rejection reason represents a stale-chunk
 * / dynamic-import load failure.
 * @param {unknown} error
 * @returns {boolean}
 */
export function isChunkLoadError(error) {
  if (!error) return false;

  if (typeof error === 'object' && error.name === 'ChunkLoadError') {
    return true;
  }

  const message =
    typeof error === 'string'
      ? error
      : typeof error === 'object' && typeof error.message === 'string'
        ? error.message
        : '';

  if (!message) return false;
  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

/**
 * Performs a full browser reload, bypassing client-side router state.
 */
export function hardReloadPage() {
  if (typeof window !== 'undefined' && window.location) {
    window.location.reload();
  }
}

/**
 * Triggers a one-time full page reload if no chunk reload occurred within the
 * last 30 seconds. Returns true if a reload was triggered, false if the
 * cooldown is active (or sessionStorage is unavailable).
 * @returns {boolean}
 */
export function attemptChunkReload() {
  if (typeof window === 'undefined') return false;

  try {
    const raw = window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY);
    const lastReloadAt = raw ? Number(raw) : NaN;
    const now = Date.now();

    if (!Number.isFinite(lastReloadAt) || now - lastReloadAt >= CHUNK_RELOAD_COOLDOWN_MS) {
      window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
      hardReloadPage();
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Retries a dynamic import factory up to `maxAttempts` times with a short
 * linear backoff, rethrowing the final error so error boundaries can recover.
 * @template T
 * @param {() => Promise<T>} importer
 * @param {number} [maxAttempts=3]
 * @param {number} [baseDelayMs=250]
 * @returns {Promise<T>}
 */
export async function retryImport(importer, maxAttempts = 3, baseDelayMs = 250) {
  const attempts = Math.max(1, Number(maxAttempts) || 1);
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await importer();
    } catch (err) {
      lastError = err;
      if (attempt < attempts) {
        const delay = baseDelayMs * attempt;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}
