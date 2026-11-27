/**
 * @fileoverview Safe, configured client-side PDF.js loader with pinned local worker.
 * Prevents unpinned CDN dependencies and manages worker lifecycle.
 */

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

  const pdfjs = await import('pdfjs-dist');

  // Configure worker src pointing directly to the pinned public worker file
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';
  }

  pdfjsLibInstance = pdfjs;
  return pdfjsLibInstance;
}
