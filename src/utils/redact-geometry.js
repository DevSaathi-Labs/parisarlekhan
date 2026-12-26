/**
 * @fileoverview Pure-math PDF redaction rectangle geometry (zero `pdf-lib` dependency).
 * Safe to import in client UI / operation dispatchers without pulling `pdf-lib` off the worker.
 */

/**
 * Computes PDF-space rectangle `{ x, y, width, height }` (origin bottom-left, in points)
 * from percentage-based annotation coordinates.
 *
 * @param {number} pageW
 * @param {number} pageH
 * @param {{ xPercent?: number, yPercent?: number, widthPercent?: number, heightPercent?: number }} ann
 * @returns {{ x: number, y: number, width: number, height: number }}
 */
export function computeRedactRect(pageW, pageH, ann) {
  const widthPct = Math.max(1, Math.min(100, Number(ann.widthPercent) || 25));
  const heightPct = Math.max(1, Math.min(100, Number(ann.heightPercent) || 8));
  const xPct = Math.max(0, Math.min(100, Number(ann.xPercent) ?? 50));
  const yPct = Math.max(0, Math.min(100, Number(ann.yPercent) ?? 50));

  const rectW = (pageW * widthPct) / 100;
  const rectH = (pageH * heightPct) / 100;
  const rawX = (pageW * xPct) / 100 - rectW / 2;
  const rawY = (pageH * yPct) / 100 - rectH / 2;

  const x = Math.max(0, Math.min(pageW - rectW, rawX));
  const y = Math.max(0, Math.min(pageH - rectH, rawY));
  return { x, y, width: rectW, height: rectH };
}
