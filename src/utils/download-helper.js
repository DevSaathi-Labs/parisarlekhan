/**
 * @fileoverview Safe, memory-conscious download and filename sanitizer.
 * Guarantees that generated object URLs are revoked to prevent memory leaks,
 * and sanitizes user-provided or output filenames.
 */

import { perfStart, perfEnd } from '@/utils/perf.js';

/**
 * Sanitizes a filename, preventing directory traversal or dangerous characters.
 * @param {string} rawName - Untrusted input string.
 * @param {string} [fallback='document.pdf'] - Default if empty or invalid.
 * @returns {string} Safe, trimmed filename.
 */
export function sanitizeFilename(rawName, fallback = 'document.pdf') {
  if (!rawName || typeof rawName !== 'string') return fallback;

  // Strip control chars, slashes, backslashes, colons, quotes
  const cleaned = rawName
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned || fallback;
}

/**
 * Initiates an automatic client-side file download from a Blob
 * and guarantees immediate or post-click revocation of the Object URL.
 *
 * @param {Blob} blob - Generated binary data.
 * @param {string} filename - Target download filename.
 */
export function triggerBlobDownload(blob, filename) {
  if (!blob || !(blob instanceof Blob)) {
    throw new Error('A valid Blob is required for download.');
  }

  const perfToken = perfStart('download-helper', 'download');
  const safeName = sanitizeFilename(filename);
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = safeName;
  link.style.display = 'none';

  document.body.appendChild(link);
  link.click();
  perfEnd(perfToken, { sizeBytes: blob.size });

  // Clean up element and revoke URL after giving WebKit/Firefox time to initiate the blob download
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(objectUrl);
  }, 2000);
}
