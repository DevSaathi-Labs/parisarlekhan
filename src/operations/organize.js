/**
 * @fileoverview Pure browser-side PDF Organize operation (reorder, rotate, & delete pages).
 * Accepts an ordered list of 1-based page numbers from the original document
 * and optional per-page rotation angles, producing a new PDF matching the layout.
 */

import { PDFDocument, degrees } from 'pdf-lib';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';

/**
 * Organizes a PDF document by reordering, rotating, and/or deleting pages.
 *
 * @param {File} file - Original source PDF.
 * @param {number[]} newPageOrder - Array of 1-based page numbers representing the new layout.
 * @param {Object} [options={}]
 * @param {Record<number, number>} [options.pageRotations] - Map of 1-based page numbers to additional rotation angles in degrees.
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function organizePdfPages(file, newPageOrder, options = {}) {
  const { pageRotations = null } = options;

  if (!file) throw AppError.validation('Source PDF file is required.');

  if (!Array.isArray(newPageOrder) || newPageOrder.length === 0) {
    throw AppError.validation('The document must contain at least one page. Cannot delete all pages.');
  }

  logger.debug('organize', 'Starting page reorganization', {
    targetPageCount: newPageOrder.length,
    hasRotations: Boolean(pageRotations),
  });

  const buffer = await file.arrayBuffer();
  let sourceDoc;
  try {
    sourceDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
  } catch (err) {
    const msg = (err && err.message) || '';
    if (msg.includes('encrypt') || msg.includes('password')) {
      throw AppError.unsupported('Password-protected PDFs cannot be reorganized.');
    }
    throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
  }

  const totalPages = sourceDoc.getPageCount();

  // Validate every requested page number
  const zeroBasedIndices = newPageOrder.map((pageNum) => {
    if (typeof pageNum !== 'number' || isNaN(pageNum) || pageNum < 1 || pageNum > totalPages) {
      throw AppError.validation(
        `Invalid page reference "${pageNum}". Valid page numbers range from 1 to ${totalPages}.`
      );
    }
    return pageNum - 1;
  });

  let newDoc;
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
  } catch (err) {
    throw AppError.processing('Failed while arranging pages in new sequence.', 'ERR_ARRANGE_PAGES', err);
  }

  const outputBytes = await newDoc.save();
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob: outputBlob,
    pageCount: newPageOrder.length,
    sizeBytes: outputBlob.size,
  };
}
