/**
 * @fileoverview Pure browser-side PDF Merge operation using pdf-lib.
 * Preserves internal page order, handles mixed orientations and dimensions,
 * validates inputs/outputs, and guarantees source file immutability.
 */

import { PDFDocument } from 'pdf-lib';
import { LIMITS } from '@/config/limits.js';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';

/**
 * Merges multiple PDF files into a single document.
 *
 * @param {File[]} files - Array of PDF File objects in the desired merge order.
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function mergePdfDocuments(files) {
  if (!Array.isArray(files) || files.length < 2) {
    throw AppError.validation('At least two PDF files are required to perform a merge.');
  }

  if (files.length > LIMITS.MAX_MERGE_FILE_COUNT) {
    throw AppError.validation(`Cannot merge more than ${LIMITS.MAX_MERGE_FILE_COUNT} files at once.`);
  }

  logger.debug('merge', 'Starting merge operation', { fileCount: files.length });

  let mergedDoc;
  try {
    mergedDoc = await PDFDocument.create();
  } catch (err) {
    throw AppError.processing('Failed to initialize target PDF document.', 'ERR_INIT_MERGE_DOC', err);
  }

  let totalPageCount = 0;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];

    let buffer;
    try {
      buffer = await file.arrayBuffer();
    } catch (err) {
      throw AppError.processing(`Unable to read file "${file.name}".`, 'ERR_READ_FILE', err);
    }

    let sourceDoc;
    try {
      sourceDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
      if (!sourceDoc || typeof sourceDoc.getPageIndices !== 'function') {
        throw new Error('Invalid document structure');
      }
    } catch (err) {
      const msg = (err && err.message) || '';
      if (msg.includes('encrypt') || msg.includes('password')) {
        throw AppError.unsupported(`"${file.name}" is password-protected and cannot be merged locally.`);
      }
      throw AppError.processing(`"${file.name}" is corrupted or contains invalid PDF structures.`, 'ERR_LOAD_PDF', err);
    }

    let pageIndices;
    try {
      pageIndices = sourceDoc.getPageIndices();
    } catch (err) {
      throw AppError.processing(`"${file.name}" is corrupted or contains invalid PDF structures.`, 'ERR_LOAD_PDF', err);
    }
    if (totalPageCount + pageIndices.length > LIMITS.MAX_PAGE_COUNT) {
      throw AppError.validation(
        `Merged document would exceed the platform limit of ${LIMITS.MAX_PAGE_COUNT} pages.`
      );
    }

    try {
      const copiedPages = await mergedDoc.copyPages(sourceDoc, pageIndices);
      for (const page of copiedPages) {
        mergedDoc.addPage(page);
      }
      totalPageCount += copiedPages.length;
    } catch (err) {
      throw AppError.processing(`Failed while copying pages from "${file.name}".`, 'ERR_COPY_PAGES', err);
    }
  }

  let outputBytes;
  try {
    outputBytes = await mergedDoc.save();
  } catch (err) {
    throw AppError.processing('Failed to serialize merged PDF bytes.', 'ERR_SAVE_MERGE_DOC', err);
  }

  // Validate output
  if (!outputBytes || outputBytes.byteLength < 4) {
    throw AppError.processing('Generated PDF is empty or corrupt.', 'ERR_EMPTY_OUTPUT');
  }

  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });

  logger.debug('merge', 'Merge operation succeeded', {
    pageCount: totalPageCount,
    sizeBytes: outputBlob.size,
  });

  return {
    blob: outputBlob,
    pageCount: totalPageCount,
    sizeBytes: outputBlob.size,
  };
}
