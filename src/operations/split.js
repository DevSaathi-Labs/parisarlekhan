/**
 * @fileoverview Pure browser-side PDF Split, Extract, and Remove operations.
 * Supports extracting specific page ranges, individual pages, removing selected pages,
 * or splitting into multiple group files and ZIP archives.
 */

import { PDFDocument } from 'pdf-lib';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';
import { sanitizeFilename } from '@/utils/download-helper.js';
import { parsePageSelection, invertPageSelection } from '@/utils/page-selection.js';
import { createBudgetedZip } from '@/utils/zip-budget.js';

/**
 * Parses a page range string (e.g., "1-3, 5, 8-10") into a sorted, unique array of 1-based page numbers.
 * Backwards-compatible wrapper around parsePageSelection.
 *
 * @param {string} rangeStr - User input string.
 * @param {number} totalPages - Total pages in document.
 * @returns {number[]} Array of 1-based page numbers.
 */
export function parsePageRange(rangeStr, totalPages) {
  return parsePageSelection(rangeStr, totalPages, {
    allowDuplicates: false,
    preserveOrder: false,
  });
}

/**
 * Extracts a single PDF containing only the requested page numbers, preserving requested order.
 *
 * @param {File} file - Source PDF file.
 * @param {number[]} pageNumbers - 1-based page numbers to extract.
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function extractPages(file, pageNumbers) {
  if (!file) throw AppError.validation('A source PDF file is required.');
  if (!Array.isArray(pageNumbers) || pageNumbers.length === 0) {
    throw AppError.validation('Select at least one page to extract.');
  }

  const buffer = await file.arrayBuffer();
  let sourceDoc;
  try {
    sourceDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
  } catch (err) {
    const msg = (err && err.message) || '';
    if (msg.includes('encrypt') || msg.includes('password')) {
      throw AppError.unsupported('Password-protected PDFs cannot be split.');
    }
    throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
  }

  const totalPages = sourceDoc.getPageCount();
  const zeroBasedIndices = pageNumbers.map((p) => {
    if (typeof p !== 'number' || isNaN(p) || p < 1 || p > totalPages) {
      throw AppError.validation(`Page ${p} is outside document boundaries (1-${totalPages}).`);
    }
    return p - 1;
  });

  const newDoc = await PDFDocument.create();
  const copied = await newDoc.copyPages(sourceDoc, zeroBasedIndices);
  for (const page of copied) {
    newDoc.addPage(page);
  }

  const outputBytes = await newDoc.save();
  const blob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob,
    pageCount: copied.length,
    sizeBytes: blob.size,
  };
}

/**
 * Removes designated pages from a PDF and returns the document with remaining pages.
 *
 * @param {File} file - Source PDF file.
 * @param {number[]} pagesToRemove - 1-based page numbers to remove.
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function removePages(file, pagesToRemove) {
  if (!file) throw AppError.validation('A source PDF file is required.');
  if (!Array.isArray(pagesToRemove) || pagesToRemove.length === 0) {
    throw AppError.validation('Select at least one page to remove.');
  }

  const buffer = await file.arrayBuffer();
  let sourceDoc;
  try {
    sourceDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
  } catch (err) {
    const msg = (err && err.message) || '';
    if (msg.includes('encrypt') || msg.includes('password')) {
      throw AppError.unsupported('Password-protected PDFs cannot be modified.');
    }
    throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
  }

  const totalPages = sourceDoc.getPageCount();
  const remaining = invertPageSelection(pagesToRemove, totalPages);

  if (remaining.length === 0) {
    throw AppError.validation('Cannot remove all pages from the document. The output must contain at least one page.');
  }

  return extractPages(file, remaining);
}

/**
 * Splits a PDF into multiple documents according to range groups,
 * packaging them into individual files and a ZIP archive.
 *
 * @param {File} file - Source PDF file.
 * @param {Array<{ label: string, pageNumbers: number[] }>} groups - Group definitions.
 * @returns {Promise<{ files: Array<{ name: string, blob: Blob, pageCount: number }>, zipBlob: Blob }>}
 */
export async function splitIntoGroups(file, groups) {
  if (!file || !Array.isArray(groups) || groups.length === 0) {
    throw AppError.validation('At least one group of pages is required.');
  }

  const buffer = await file.arrayBuffer();
  let sourceDoc;
  try {
    sourceDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
  } catch (err) {
    const msg = (err && err.message) || '';
    if (msg.includes('encrypt') || msg.includes('password')) {
      throw AppError.unsupported('Password-protected PDFs cannot be split.');
    }
    throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
  }

  const totalPages = sourceDoc.getPageCount();

  const archive = createBudgetedZip({ context: 'split-groups' });
  const resultFiles = [];
  const baseName = sanitizeFilename(file.name).replace(/\.pdf$/i, '');

  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    const zeroBasedIndices = group.pageNumbers.map((p) => {
      if (p < 1 || p > totalPages) {
        throw AppError.validation(`Page ${p} is out of bounds.`);
      }
      return p - 1;
    });

    const subDoc = await PDFDocument.create();
    const copied = await subDoc.copyPages(sourceDoc, zeroBasedIndices);
    for (const page of copied) {
      subDoc.addPage(page);
    }

    const subBytes = await subDoc.save();
    const fileName = `${baseName}_part_${i + 1}.pdf`;

    archive.addEntry(fileName, subBytes);

    const subBlob = new Blob([subBytes], { type: 'application/pdf' });
    resultFiles.push({
      name: fileName,
      blob: subBlob,
      pageCount: copied.length,
    });
  }

  const zipBlob = await archive.generate({ type: 'blob' });

  return {
    files: resultFiles,
    zipBlob,
  };
}
