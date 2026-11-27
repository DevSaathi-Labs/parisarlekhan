/**
 * @fileoverview Pure browser-side PDF Organize operation (reorder & delete pages).
 * Accepts an ordered list of 1-based page numbers from the original document
 * and produces a new PDF matching the new sequence.
 */

import { PDFDocument } from 'pdf-lib';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';

/**
 * Organizes a PDF document by reordering and/or deleting pages.
 *
 * @param {File} file - Original source PDF.
 * @param {number[]} newPageOrder - Array of 1-based page numbers representing the new layout.
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function organizePdfPages(file, newPageOrder) {
  if (!file) throw AppError.validation('Source PDF file is required.');

  if (!Array.isArray(newPageOrder) || newPageOrder.length === 0) {
    throw AppError.validation('The document must contain at least one page. Cannot delete all pages.');
  }

  logger.debug('organize', 'Starting page reorganization', {
    targetPageCount: newPageOrder.length,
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
    for (const page of copiedPages) {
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
