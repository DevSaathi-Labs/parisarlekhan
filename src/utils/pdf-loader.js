/**
 * @fileoverview Safe, configured client-side PDF.js loader with pinned local worker.
 * Prevents unpinned CDN dependencies and manages worker lifecycle.
 */

import { measureAsync } from '@/utils/perf.js';
import { retryImport } from '@/utils/chunk-error.js';

export const PINNED_PDFJS_WORKER_SRC = '/workers/pdf.worker.4.10.38.min.mjs';

let pdfjsLibInstance = null;

/**
 * Initializes and returns the configured pdfjs-dist instance.
 * Safe for client-side rendering.
 * @returns {Promise<typeof import('pdfjs-dist')>}
 */
export async function getPdfjs() {
  if (typeof window === 'undefined') {
    throw new Error('PDF.js can only be initialized in browser environments.');
  }

  if (pdfjsLibInstance) {
    return pdfjsLibInstance;
  }

  return measureAsync('pdfjs', 'library_load', async () => {
    const pdfjs = await retryImport(() => import('pdfjs-dist'), 3);

    // Configure worker src pointing directly to the pinned, versioned public worker file
    if (!pdfjs.GlobalWorkerOptions.workerSrc) {
      pdfjs.GlobalWorkerOptions.workerSrc = PINNED_PDFJS_WORKER_SRC;
    }

    pdfjsLibInstance = pdfjs;
    return pdfjsLibInstance;
  });
}
