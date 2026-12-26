/**
 * @fileoverview Tool engine prefetching and worker pre-warming helpers.
 * Triggered on /tools card hover/focus and on FileDropzone drag/drop.
 * Skips prefetching on slow connections (saveData or 2g/slow-2g).
 */

import { preWarmWorkerOnIdle } from '@/workers/pool-registry.js';

const PDFJS_OFFICE_SLUGS = new Set([
  'pdf-to-jpg',
  'pdf-to-png',
  'pdf-to-images',
  'pdf-to-word',
  'pdf-to-powerpoint',
  'pdf-to-excel',
]);

const IN_DEV_SLUGS = new Set([
  'protect-pdf',
  'word-to-pdf',
  'powerpoint-to-pdf',
  'excel-to-pdf',
]);

const prefetchedSlugs = new Set();

export function isSlowConnection() {
  if (typeof navigator === 'undefined') return false;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g';
}

export function getEngineKindForSlug(slug) {
  if (IN_DEV_SLUGS.has(slug)) return null;
  if (PDFJS_OFFICE_SLUGS.has(slug)) return 'pdfjs-office';
  return 'pdf-lib';
}

/**
 * Prefetches the workspace/engine for a tool slug on hover or focus during browser idle.
 * @param {string} slug
 */
export function prefetchToolEngine(slug) {
  if (typeof window === 'undefined' || !slug || prefetchedSlugs.has(slug)) return;
  if (isSlowConnection()) return;
  prefetchedSlugs.add(slug);

  const kind = getEngineKindForSlug(slug);
  if (!kind) return;

  preWarmWorkerOnIdle(kind);
}

/**
 * Pre-warms the matching engine worker when a user drags or drops a file into FileDropzone.
 * @param {string} [slug]
 */
export function prefetchOnFileInteraction(slug) {
  if (typeof window === 'undefined' || isSlowConnection()) return;
  const kind = slug ? getEngineKindForSlug(slug) : 'pdf-lib';
  if (!kind) return;
  preWarmWorkerOnIdle(kind);
}
