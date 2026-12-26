/**
 * @fileoverview Pure browser-side PDF Organize operation (reorder, rotate, & delete pages).
 */

import { AppError } from '@/utils/error-model.js';
import { retryImport } from '@/utils/chunk-error.js';
import { logger } from '@/utils/logger.js';
import { measureAsync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfLibPool, hasWorkerSupport } from '@/workers/pool-registry.js';
import { LOAD_OPTIONS, SAVE_OPTIONS } from '@/utils/pdf-lib-helpers.js';

/**
 * Organizes a PDF document by reordering, rotating, and/or deleting pages.
 */
export async function organizePdfPages(file, newPageOrder, options = {}) {
  const { pageRotations = null, signal, onProgress } = options;

  if (!file) throw AppError.validation('Source PDF file is required.');
  if (!Array.isArray(newPageOrder) || newPageOrder.length === 0) {
    throw AppError.validation('The document must contain at least one page. Cannot delete all pages.');
  }
  if (signal?.aborted) {
    throw AppError.cancellation('Organize operation was cancelled.');
  }

  logger.debug('organize', 'Starting page reorganization', {
    targetPageCount: newPageOrder.length,
    hasRotations: Boolean(pageRotations),
  });

  let buffer = await measureAsync('organize-pdf', 'file_read', () => file.arrayBuffer(), { sizeBytes: file.size });

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    const res = await measureAsync('organize-pdf', 'process', () =>
      pool.run(
        'organize',
        { buffer, newPageOrder, pageRotations },
        { transfer: [buffer], signal, onProgress: (percent) => onProgress?.({ percent }) }
      )
    );
    buffer = null;
    const outputBlob = new Blob([res.buffer], { type: 'application/pdf' });
    return { blob: outputBlob, pageCount: res.pageCount, sizeBytes: outputBlob.size };
  }

  const { PDFDocument, degrees } = await retryImport(() => import('pdf-lib'), 3);
  let sourceDoc;
  try {
    sourceDoc = await measureAsync('organize-pdf', 'parse', () => PDFDocument.load(buffer, LOAD_OPTIONS));
  } catch (err) {
    const msg = (err && err.message) || '';
    if (msg.includes('encrypt') || msg.includes('password')) {
      throw AppError.unsupported('Password-protected PDFs cannot be reorganized.');
    }
    throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
  }
  buffer = null;

  const totalPages = sourceDoc.getPageCount();
  const zeroBasedIndices = newPageOrder.map((pageNum) => {
    if (typeof pageNum !== 'number' || !Number.isInteger(pageNum) || pageNum < 1 || pageNum > totalPages) {
      throw AppError.validation(
        `Invalid page reference "${pageNum}". Valid page numbers range from 1 to ${totalPages}.`
      );
    }
    return pageNum - 1;
  });

  let newDoc;
  const procToken = perfStart('organize-pdf', 'process');
  try {
    newDoc = await PDFDocument.create();
    const copiedPages = await newDoc.copyPages(sourceDoc, zeroBasedIndices);

    for (let i = 0; i < copiedPages.length; i++) {
      const page = copiedPages[i];
      const originalPageNum = newPageOrder[i];

      if (pageRotations && typeof pageRotations[originalPageNum] === 'number') {
        const delta = pageRotations[originalPageNum];
        if (delta !== 0) {
          const currentAngle = page.getRotation().angle;
          const newAngle = ((currentAngle + delta) % 360 + 360) % 360;
          page.setRotation(degrees(newAngle));
        }
      }

      newDoc.addPage(page);
    }
    perfEnd(procToken, { pageCount: copiedPages.length });
  } catch (err) {
    perfEnd(procToken, { status: 'error' });
    throw AppError.processing('Failed while arranging pages in new sequence.', 'ERR_ARRANGE_PAGES', err);
  }

  const outputBytes = await measureAsync('organize-pdf', 'save', () => newDoc.save(SAVE_OPTIONS));
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob: outputBlob,
    pageCount: newPageOrder.length,
    sizeBytes: outputBlob.size,
  };
}
