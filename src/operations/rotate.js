/**
 * @fileoverview Pure browser-side PDF Rotate operation.
 * Rotates all or selected pages by 90, 180, or 270 degrees clockwise or counter-clockwise,
 * or applies individual page rotation angles, preserving pre-existing rotations and page content.
 */

import { PDFDocument, degrees } from 'pdf-lib';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';

/**
 * Rotates pages of a PDF document.
 *
 * @param {File} file - Source PDF.
 * @param {Object} options
 * @param {90 | 180 | 270} [options.rotationAngle=90] - Rotation angle magnitude.
 * @param {'clockwise' | 'counterclockwise'} [options.direction='clockwise'] - Direction of rotation.
 * @param {'all' | 'custom'} [options.target='all'] - Scope of rotation.
 * @param {number[]} [options.selectedPages=[]] - 1-based page numbers to rotate when target is 'custom'.
 * @param {Record<number, number>} [options.pageRotations] - Map of 1-based page numbers to delta rotation angles.
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function rotatePdfPages(file, options = {}) {
  const {
    rotationAngle = 90,
    direction = 'clockwise',
    target = 'all',
    selectedPages = [],
    pageRotations = null,
  } = options;

  if (!file) throw AppError.validation('Source PDF file is required.');

  // Validate rotationAngle if pageRotations map is not supplied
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

  if (pageRotations && typeof pageRotations === 'object') {
    // Apply granular per-page rotations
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
    // Calculate effective clockwise delta angle
    let delta = rotationAngle;
    if (direction === 'counterclockwise') {
      delta = (360 - (rotationAngle % 360)) % 360;
    }

    const targetPageSet = new Set(
      target === 'all'
        ? Array.from({ length: totalPages }, (_, i) => i + 1)
        : selectedPages
    );

    for (let i = 0; i < totalPages; i++) {
      const pageNum = i + 1;
      if (targetPageSet.has(pageNum)) {
        const page = pages[i];
        const currentRotation = page.getRotation().angle;
        const newAngle = ((currentRotation + delta) % 360 + 360) % 360;
        page.setRotation(degrees(newAngle));
      }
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
