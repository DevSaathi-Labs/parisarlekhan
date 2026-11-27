/**
 * @fileoverview Single-job concurrency guard for client-side processing operations.
 * Enforces the platform limit: at most 1 heavy background operation at a time per tab
 * to prevent browser UI thread freezing and memory exhaustion.
 */

import { LIMITS } from '@/config/limits.js';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';

let activeJobCount = 0;

export const concurrencyGuard = Object.freeze({
  /**
   * Attempts to acquire an execution lock.
   * @throws {AppError} if another job is currently running.
   */
  acquire(jobName = 'document-operation') {
    if (activeJobCount >= LIMITS.MAX_CONCURRENT_JOBS) {
      logger.warn('concurrency', 'Job rejected: another heavy job is currently running', { jobName });
      throw AppError.processing(
        'Another document operation is currently in progress. Please wait for it to complete.',
        'ERR_CONCURRENCY_LIMIT'
      );
    }
    activeJobCount++;
    logger.debug('concurrency', 'Acquired processing lock', { jobName, activeJobCount });
  },

  /**
   * Releases an execution lock safely.
   */
  release(jobName = 'document-operation') {
    activeJobCount = Math.max(0, activeJobCount - 1);
    logger.debug('concurrency', 'Released processing lock', { jobName, activeJobCount });
  },

  /**
   * Check if a job is currently active.
   * @returns {boolean}
   */
  isBusy() {
    return activeJobCount > 0;
  },
});
