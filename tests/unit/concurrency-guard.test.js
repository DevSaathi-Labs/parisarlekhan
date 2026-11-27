import { describe, it, expect } from 'vitest';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';

describe('Concurrency Guard', () => {
  it('enforces a single active background operation per tab', () => {
    // Reset state before test
    if (concurrencyGuard.isBusy()) {
      concurrencyGuard.release('test-reset');
    }

    expect(concurrencyGuard.isBusy()).toBe(false);

    // Acquire lock
    concurrencyGuard.acquire('job-1');
    expect(concurrencyGuard.isBusy()).toBe(true);

    // Second acquire must throw an AppError
    expect(() => concurrencyGuard.acquire('job-2')).toThrow(
      'Another document operation is currently in progress'
    );

    // Release lock
    concurrencyGuard.release('job-1');
    expect(concurrencyGuard.isBusy()).toBe(false);

    // Can acquire again after release
    expect(() => concurrencyGuard.acquire('job-3')).not.toThrow();
    concurrencyGuard.release('job-3');
  });
});
