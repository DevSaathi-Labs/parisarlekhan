/**
 * @fileoverview Pure-data compression preset definitions (zero `pdf-lib` dependency).
 * Safe to import in client UI bundles without pulling `pdf-lib` off the worker.
 */

export const COMPRESS_PRESETS = Object.freeze({
  low: { key: 'low', label: 'Low Compression (High Quality)', targetDpi: 150, quality: 0.8 },
  recommended: { key: 'recommended', label: 'Recommended (Balanced)', targetDpi: 110, quality: 0.65 },
  extreme: { key: 'extreme', label: 'Extreme Compression (Smallest Size)', targetDpi: 72, quality: 0.5 },
});
