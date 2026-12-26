/**
 * @fileoverview Pure browser-side PDF Rotate operation.
 */

import { AppError } from '@/utils/error-model.js';
import { retryImport } from '@/utils/chunk-error.js';
import { logger } from '@/utils/logger.js';
import { measureAsync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfLibPool, hasWorkerSupport } from '@/workers/pool-registry.js';
import { LOAD_OPTIONS, SAVE_OPTIONS } from '@/utils/pdf-lib-helpers.js';

/**
 * Rotates pages of a PDF document.
 */
export async function rotatePdfPages(file, options = {}) {
  const {
    rotationAngle = 90,
    direction = 'clockwise',
    target = 'all',
    selectedPages = [],
    pageRotations = null,
    signal,
    onProgress,
  } = options;

  if (!file) throw AppError.validation('Source PDF file is required.');

  if (signal?.aborted) {
    throw AppError.cancellation('Rotate operation was cancelled.');
  }

  if (!pageRotations) {
    if (![90, 180, 270].includes(rotationAngle)) {
      throw AppError.validation('Rotation angle must be 90, 180, or 270 degrees.');
    }
    if (!['clockwise', 'counterclockwise'].includes(direction)) {
      throw AppError.validation('Direction must be either clockwise or counterclockwise.');
    }
    if (target === 'custom' && (!Array.isArray(selectedPages) || selectedPages.length === 0)) {
      throw AppError.validation('Select at least one page to rotate or choose "Rotate All Pages".');
    }
  }

  logger.debug('rotate', 'Rotating pages', { rotationAngle, direction, target, hasMap: Boolean(pageRotations) });

  let buffer = await measureAsync('rotate-pdf', 'file_read', () => file.arrayBuffer(), { sizeBytes: file.size });

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    const res = await measureAsync('rotate-pdf', 'process', () =>
      pool.run(
        'rotate',
        { buffer, options: { rotationAngle, direction, target, selectedPages, pageRotations } },
        { transfer: [buffer], signal, onProgress: (percent) => onProgress?.({ percent }) }
      )
    );
    buffer = null;
    const outputBlob = new Blob([res.buffer], { type: 'application/pdf' });
    return { blob: outputBlob, pageCount: res.pageCount, sizeBytes: outputBlob.size };
  }

  const { PDFDocument, degrees } = await retryImport(() => import('pdf-lib'), 3);
  const { precheckPdfBuffer } = await retryImport(() => import('@/utils/pdf-lib-helpers.js'), 3);
  const pre = precheckPdfBuffer(buffer, file.name);
  if (!pre.ok) {
    if (pre.diagnosticCode === 'ERR_PASSWORD_PROTECTED') {
      throw AppError.unsupported('Password-protected PDFs cannot be rotated.');
    }
    throw AppError.processing(pre.userMessage, pre.diagnosticCode);
  }
  let pdfDoc;
  try {
    pdfDoc = await measureAsync('rotate-pdf', 'parse', () => PDFDocument.load(buffer, LOAD_OPTIONS));
  } catch (err) {
    const msg = (err && err.message) || '';
    if (msg.includes('encrypt') || msg.includes('password')) {
      throw AppError.unsupported('Password-protected PDFs cannot be rotated.');
    }
    throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
  }
  buffer = null;

  const procToken = perfStart('rotate-pdf', 'process');
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  if (pageRotations && typeof pageRotations === 'object') {
    for (const [pageNumStr, deltaAngle] of Object.entries(pageRotations)) {
      const pageNum = parseInt(pageNumStr, 10);
      if (pageNum >= 1 && pageNum <= totalPages && typeof deltaAngle === 'number') {
        const page = pages[pageNum - 1];
        const currentRotation = page.getRotation().angle;
        const normalizedDelta = ((deltaAngle % 360) + 360) % 360;
        const newAngle = ((currentRotation + normalizedDelta) % 360 + 360) % 360;
        page.setRotation(degrees(newAngle));
      }
    }
  } else {
    let delta = rotationAngle;
    if (direction === 'counterclockwise') {
      delta = (360 - (rotationAngle % 360)) % 360;
    }

    const targetPageSet = new Set(
      target === 'all' ? Array.from({ length: totalPages }, (_, i) => i + 1) : selectedPages
    );

    for (let i = 0; i < totalPages; i++) {
      if (targetPageSet.has(i + 1)) {
        const page = pages[i];
        const currentRotation = page.getRotation().angle;
        const newAngle = ((currentRotation + delta) % 360 + 360) % 360;
        page.setRotation(degrees(newAngle));
      }
    }
  }
  perfEnd(procToken, { pageCount: totalPages });

  const outputBytes = await measureAsync('rotate-pdf', 'save', () => pdfDoc.save(SAVE_OPTIONS));
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob: outputBlob,
    pageCount: totalPages,
    sizeBytes: outputBlob.size,
  };
}
