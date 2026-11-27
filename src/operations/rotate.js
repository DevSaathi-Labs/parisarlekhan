/**
 * @fileoverview Pure browser-side PDF Rotate operation.
 * Rotates all or selected pages by 90, 180, or 270 degrees clockwise,
 * preserving any pre-existing rotation angle safely.
 */

import { PDFDocument, degrees } from 'pdf-lib';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';

/**
 * Rotates pages of a PDF document.
 *
 * @param {File} file - Source PDF.
 * @param {Object} options
 * @param {90 | 180 | 270} options.rotationAngle - Clockwise rotation degrees.
 * @param {'all' | 'custom'} [options.target='all'] - Scope of rotation.
 * @param {number[]} [options.selectedPages=[]] - 1-based page numbers to rotate when target is 'custom'.
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function rotatePdfPages(file, options = {}) {
  const { rotationAngle = 90, target = 'all', selectedPages = [] } = options;

  if (!file) throw AppError.validation('Source PDF file is required.');

  if (![90, 180, 270].includes(rotationAngle)) {
    throw AppError.validation('Rotation angle must be 90, 180, or 270 degrees.');
  }

  if (target === 'custom' && (!Array.isArray(selectedPages) || selectedPages.length === 0)) {
    throw AppError.validation('Select at least one page to rotate or choose "Rotate All Pages".');
  }

  logger.debug('rotate', 'Rotating pages', { rotationAngle, target });

  const buffer = await file.arrayBuffer();
  let pdfDoc;
  try {
    pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
  } catch (err) {
    const msg = (err && err.message) || '';
    if (msg.includes('encrypt') || msg.includes('password')) {
      throw AppError.unsupported('Password-protected PDFs cannot be rotated.');
    }
    throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
  }

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const targetPageSet = new Set(
    target === 'all'
      ? Array.from({ length: totalPages }, (_, i) => i + 1)
      : selectedPages
  );

  for (let i = 0; i < totalPages; i++) {
    const pageNum = i + 1;
    if (targetPageSet.has(pageNum)) {
      const page = pages[i];
      // Get current rotation angle (safely handles pre-existing rotation)
      const currentRotation = page.getRotation().angle;
      const newAngle = (currentRotation + rotationAngle) % 360;
      page.setRotation(degrees(newAngle));
    }
  }

  const outputBytes = await pdfDoc.save();
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob: outputBlob,
    pageCount: totalPages,
    sizeBytes: outputBlob.size,
  };
}
