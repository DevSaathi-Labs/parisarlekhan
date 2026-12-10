/**
 * @fileoverview Lazy worker pool registry and idle pre-warming.
 * Ensures each tool route only spawns and downloads the worker engine it needs.
 */

import { createWorkerPool } from '@/workers/worker-pool.js';

let pdfLibPoolInstance = null;
let pdfjsOfficePoolInstance = null;
let scannerPoolInstance = null;

/**
 * Returns whether Web Workers are available in the current runtime.
 * @returns {boolean}
 */
export function hasWorkerSupport() {
  return typeof window !== 'undefined' && typeof Worker !== 'undefined';
}

/**
 * Returns the singleton worker pool for `pdf-lib` operations.
 */
export function getPdfLibPool() {
  if (!hasWorkerSupport()) return null;
  if (!pdfLibPoolInstance) {
    pdfLibPoolInstance = createWorkerPool(
      () => new Worker(new URL('./pdf-lib.worker.js', import.meta.url), { type: 'module' }),
      { name: 'pdf-lib-pool' }
    );
  }
  return pdfLibPoolInstance;
}

/**
 * Returns the singleton worker pool for `pdfjs-dist` + OpenXML operations.
 */
export function getPdfjsOfficePool() {
  if (!hasWorkerSupport()) return null;
  if (!pdfjsOfficePoolInstance) {
    pdfjsOfficePoolInstance = createWorkerPool(
      () => new Worker(new URL('./pdfjs-office.worker.js', import.meta.url), { type: 'module' }),
      { name: 'pdfjs-office-pool' }
    );
  }
  return pdfjsOfficePoolInstance;
}

/**
 * Returns the singleton worker pool for Scan-to-PDF image processing.
 */
export function getScannerPool() {
  if (!hasWorkerSupport()) return null;
  if (!scannerPoolInstance) {
    scannerPoolInstance = createWorkerPool(
      () => new Worker(new URL('./scanner.worker.js', import.meta.url), { type: 'module' }),
      { name: 'scanner-pool' }
    );
  }
  return scannerPoolInstance;
}

/**
 * Pre-warms a worker pool after first browser idle (`requestIdleCallback`).
 * @param {'pdf-lib' | 'pdfjs-office'} kind
 */
export function preWarmWorkerOnIdle(kind = 'pdf-lib') {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return;

  const scheduleIdle =
    typeof window.requestIdleCallback === 'function'
      ? (cb) => window.requestIdleCallback(cb, { timeout: 2000 })
      : (cb) => setTimeout(cb, 300);

  scheduleIdle(() => {
    try {
      if (kind === 'pdfjs-office') {
        getPdfjsOfficePool()?.preWarm(1);
      } else {
        getPdfLibPool()?.preWarm(1);
      }
    } catch {
      // Ignore pre-warm errors in restricted environments
    }
  });
}
