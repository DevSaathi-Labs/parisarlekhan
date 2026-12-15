import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  CHUNK_RELOAD_COOLDOWN_MS,
  CHUNK_RELOAD_STORAGE_KEY,
  attemptChunkReload,
  isChunkLoadError,
  retryImport,
} from '../../src/utils/chunk-error.js';

describe('isChunkLoadError', () => {
  it('returns true for ChunkLoadError name', () => {
    const err = new Error('Something went wrong');
    err.name = 'ChunkLoadError';
    expect(isChunkLoadError(err)).toBe(true);
  });

  it('returns true for known chunk and dynamic import error messages', () => {
    expect(isChunkLoadError(new Error('Loading chunk 2619 failed. (error: https://www.devsaathilabs.com/_next/static/chunks/2619-04bc32f026a0d946.js)'))).toBe(true);
    expect(isChunkLoadError(new Error('Loading CSS chunk 412 failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('Failed to fetch dynamically imported module: https://example.com/a.js'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError('Loading chunk 99 failed')).toBe(true);
  });

  it('returns false for non-chunk errors and empty inputs', () => {
    expect(isChunkLoadError(null)).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
    expect(isChunkLoadError(new Error('Invalid PDF header'))).toBe(false);
    expect(isChunkLoadError({ message: 'Network timeout' })).toBe(false);
  });
});

describe('attemptChunkReload', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-15T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  it('reloads once and sets sessionStorage timestamp when unset or expired', () => {
    const store = new Map();
    const reload = vi.fn();
    globalThis.window = {
      location: { reload },
      sessionStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, v),
      },
    };

    expect(attemptChunkReload()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(store.get(CHUNK_RELOAD_STORAGE_KEY)).toBe(String(Date.now()));

    // Within 30s cooldown: should NOT reload again
    vi.advanceTimersByTime(CHUNK_RELOAD_COOLDOWN_MS - 1);
    expect(attemptChunkReload()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);

    // After 30s cooldown: should reload again
    vi.advanceTimersByTime(1);
    expect(attemptChunkReload()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });
});

describe('retryImport', () => {
  it('retries failed imports and resolves when a retry succeeds', async () => {
    let calls = 0;
    const importer = vi.fn(async () => {
      calls += 1;
      if (calls < 3) {
        throw new Error('Loading chunk 2619 failed.');
      }
      return { ok: true };
    });

    const result = await retryImport(importer, 3, 1);
    expect(result).toEqual({ ok: true });
    expect(importer).toHaveBeenCalledTimes(3);
  });

  it('throws the final error after exhausting all attempts', async () => {
    const err = new Error('Loading chunk 2619 failed.');
    const importer = vi.fn(async () => {
      throw err;
    });

    await expect(retryImport(importer, 3, 1)).rejects.toBe(err);
    expect(importer).toHaveBeenCalledTimes(3);
  });
});
