/**
 * @fileoverview Pure browser-side PDF Page Resizer.
 */

import { AppError } from '@/utils/error-model.js';
import { retryImport } from '@/utils/chunk-error.js';
import { logger } from '@/utils/logger.js';
import { measureAsync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfLibPool, hasWorkerSupport } from '@/workers/pool-registry.js';
import { LOAD_OPTIONS, SAVE_OPTIONS, resizePageInPlace } from '@/utils/pdf-lib-helpers.js';

export const RESIZE_PRESETS = Object.freeze({
  A4: { width: 595.28, height: 841.89, name: 'A4 (210 x 297 mm)' },
  A3: { width: 841.89, height: 1190.55, name: 'A3 (297 x 420 mm)' },
  Letter: { width: 612.0, height: 792.0, name: 'US Letter (8.5 x 11 in)' },
  Legal: { width: 612.0, height: 1008.0, name: 'US Legal (8.5 x 14 in)' },
});

export async function resizePdfPages(pdfFile, options = {}) {
  const {
    targetPreset = 'A4',
    orientation = 'portrait',
    mode = 'contain',
    pageNumbers,
    signal,
    onProgress,
  } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');
  if (signal?.aborted) {
    throw AppError.cancellation('Resize operation was cancelled.');
  }

  const preset = RESIZE_PRESETS[targetPreset] || RESIZE_PRESETS.A4;
  let targetW = preset.width;
  let targetH = preset.height;

  if (orientation === 'landscape') {
    targetW = Math.max(preset.width, preset.height);
    targetH = Math.min(preset.width, preset.height);
  } else {
    targetW = Math.min(preset.width, preset.height);
    targetH = Math.max(preset.width, preset.height);
  }

  logger.debug('resize', 'Resizing PDF pages', { targetPreset, orientation, mode, targetW, targetH });

  let buffer = await measureAsync('resize-pdf', 'file_read', () => pdfFile.arrayBuffer(), { sizeBytes: pdfFile.size });

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    const res = await measureAsync('resize-pdf', 'process', () =>
      pool.run(
        'resize',
        { buffer, options: { targetW, targetH, mode, pageNumbers } },
        { transfer: [buffer], signal, onProgress: (percent) => onProgress?.({ percent }) }
      )
    );
    buffer = null;
    const outputBlob = new Blob([res.buffer], { type: 'application/pdf' });
    return { blob: outputBlob, pageCount: res.pageCount, sizeBytes: outputBlob.size };
  }

  const { PDFDocument } = await retryImport(() => import('pdf-lib'), 3);
  let sourceDoc;
  try {
    sourceDoc = await measureAsync('resize-pdf', 'parse', () => PDFDocument.load(buffer, LOAD_OPTIONS));
  } catch (err) {
    const msg = (err && err.message) || '';
    if (msg.includes('encrypt') || msg.includes('password')) {
      throw AppError.unsupported('Password-protected PDFs cannot be resized.');
    }
    throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
  }
  buffer = null;
  const pages = sourceDoc.getPages();
  const totalPages = pages.length;

  const hasSubset = Array.isArray(pageNumbers) && pageNumbers.length > 0;
  const targetPageSet = hasSubset
    ? new Set(pageNumbers.filter((p) => p >= 1 && p <= totalPages))
    : null;

  const procToken = perfStart('resize-pdf', 'process');
  for (let i = 0; i < totalPages; i++) {
    if (!hasSubset || targetPageSet.has(i + 1)) {
      resizePageInPlace(pages[i], targetW, targetH, mode);
    }
  }
  perfEnd(procToken, { pageCount: totalPages });

  const outputBytes = await measureAsync('resize-pdf', 'save', () => sourceDoc.save(SAVE_OPTIONS));
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob: outputBlob,
    pageCount: totalPages,
    sizeBytes: outputBlob.size,
  };
}
