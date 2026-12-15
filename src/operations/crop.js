/**
 * @fileoverview Pure browser-side PDF Crop operation.
 */

import { AppError } from '@/utils/error-model.js';
import { retryImport } from '@/utils/chunk-error.js';
import { logger } from '@/utils/logger.js';
import { measureAsync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfLibPool, hasWorkerSupport } from '@/workers/pool-registry.js';
import { LOAD_OPTIONS, SAVE_OPTIONS } from '@/utils/pdf-lib-helpers.js';

export function mapPreviewToPdfCoordinates(previewCrop, dimensions) {
  const { previewWidth, previewHeight, pdfWidth, pdfHeight, rotation = 0 } = dimensions;

  if (!previewWidth || !previewHeight || !pdfWidth || !pdfHeight) {
    throw AppError.validation('Invalid dimensions provided for coordinate mapping.');
  }

  const scaleX = pdfWidth / previewWidth;
  const scaleY = pdfHeight / previewHeight;

  const targetW = previewCrop.width * scaleX;
  const targetH = previewCrop.height * scaleY;
  const targetX = previewCrop.x * scaleX;
  const targetY = pdfHeight - (previewCrop.y + previewCrop.height) * scaleY;

  const vx = Math.max(0, Math.min(pdfWidth - 5, targetX));
  const vy = Math.max(0, Math.min(pdfHeight - 5, targetY));
  const vw = Math.max(5, Math.min(pdfWidth - vx, targetW));
  const vh = Math.max(5, Math.min(pdfHeight - vy, targetH));

  const normRot = ((rotation % 360) + 360) % 360;
  if (normRot === 90) {
    return {
      x: Math.max(0, pdfHeight - (vy + vh)),
      y: vx,
      width: vh,
      height: vw,
    };
  }
  if (normRot === 180) {
    return {
      x: Math.max(0, pdfWidth - (vx + vw)),
      y: Math.max(0, pdfHeight - (vy + vh)),
      width: vw,
      height: vh,
    };
  }
  if (normRot === 270) {
    return {
      x: vy,
      y: Math.max(0, pdfWidth - (vx + vw)),
      width: vh,
      height: vw,
    };
  }

  return {
    x: vx,
    y: vy,
    width: vw,
    height: vh,
  };
}

export async function cropPdfPages(file, options = {}) {
  const {
    targetScope = 'all',
    selectedPages = [],
    cropBox,
    perPageCrops,
    signal,
    onProgress,
  } = options;

  if (!file) throw AppError.validation('Source PDF file is required.');

  if (!cropBox && !perPageCrops) {
    throw AppError.validation('Please specify crop boundaries.');
  }
  if (signal?.aborted) {
    throw AppError.cancellation('Crop operation was cancelled.');
  }

  logger.debug('crop', 'Cropping PDF pages', { targetScope, hasPerPage: Boolean(perPageCrops) });

  let buffer = await measureAsync('crop-pdf', 'file_read', () => file.arrayBuffer(), { sizeBytes: file.size });

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    const res = await measureAsync('crop-pdf', 'process', () =>
      pool.run(
        'crop',
        { buffer, options: { targetScope, selectedPages, cropBox, perPageCrops } },
        { transfer: [buffer], signal, onProgress: (percent) => onProgress?.({ percent }) }
      )
    );
    buffer = null;
    const outputBlob = new Blob([res.buffer], { type: 'application/pdf' });
    return { blob: outputBlob, pageCount: res.pageCount, sizeBytes: outputBlob.size };
  }

  const { PDFDocument } = await retryImport(() => import('pdf-lib'), 3);
  let pdfDoc;
  try {
    pdfDoc = await measureAsync('crop-pdf', 'parse', () => PDFDocument.load(buffer, LOAD_OPTIONS));
  } catch (err) {
    const msg = (err && err.message) || '';
    if (msg.includes('encrypt') || msg.includes('password')) {
      throw AppError.unsupported('Password-protected PDFs cannot be cropped.');
    }
    throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
  }
  buffer = null;

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const targetPageSet = new Set(
    targetScope === 'all'
      ? Array.from({ length: totalPages }, (_, i) => i + 1)
      : selectedPages
  );

  if (targetPageSet.size === 0) {
    throw AppError.validation('Select at least one page to apply crop.');
  }

  const procToken = perfStart('crop-pdf', 'process');
  for (let i = 0; i < totalPages; i++) {
    const pageNum = i + 1;
    if (!targetPageSet.has(pageNum)) continue;

    const page = pages[i];
    const { width: pWidth, height: pHeight } = page.getSize();

    const box = perPageCrops?.[pageNum] || cropBox;
    if (!box) continue;

    const safeX = Math.max(0, Math.min(pWidth - 5, box.x));
    const safeY = Math.max(0, Math.min(pHeight - 5, box.y));
    const safeW = Math.max(5, Math.min(pWidth - safeX, box.width));
    const safeH = Math.max(5, Math.min(pHeight - safeY, box.height));

    page.setCropBox(safeX, safeY, safeW, safeH);
  }
  perfEnd(procToken, { pageCount: targetPageSet.size });

  const outputBytes = await measureAsync('crop-pdf', 'save', () => pdfDoc.save(SAVE_OPTIONS));
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob: outputBlob,
    pageCount: totalPages,
    sizeBytes: outputBlob.size,
  };
}
