/**
 * @fileoverview Pure browser-side PDF Split operation.
 * Supports extracting specific page ranges, individual pages, or splitting into multiple files.
 */

import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';
import { sanitizeFilename } from '@/utils/download-helper.js';

/**
 * Parses a page range string (e.g., "1-3, 5, 8-10") into a sorted, unique array of 1-based page numbers.
 *
 * @param {string} rangeStr - User input string.
 * @param {number} totalPages - Total pages in document.
 * @returns {number[]} Array of 1-based page numbers.
 */
export function parsePageRange(rangeStr, totalPages) {
  if (!rangeStr || typeof rangeStr !== 'string') {
    throw AppError.validation('Please enter a page range (e.g. 1-3, 5).');
  }

  const parts = rangeStr.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) {
    throw AppError.validation('Please specify at least one valid page number or range.');
  }

  const selectedPages = new Set();

  for (const part of parts) {
    if (part.includes('-')) {
      const rangeParts = part.split('-').map((s) => s.trim());
      if (rangeParts.length !== 2) {
        throw AppError.validation(`Invalid range format: "${part}". Use "start-end" (e.g. 1-4).`);
      }

      const start = parseInt(rangeParts[0], 10);
      const end = parseInt(rangeParts[1], 10);

      if (isNaN(start) || isNaN(end) || start <= 0 || end <= 0) {
        throw AppError.validation(`Invalid page numbers in range: "${part}". Must be positive numbers.`);
      }

      if (start > end) {
        throw AppError.validation(`Invalid range "${part}": start page cannot be greater than end page.`);
      }

      for (let p = start; p <= end; p++) {
        if (p > totalPages) {
          throw AppError.validation(`Page ${p} exceeds total document pages (${totalPages}).`);
        }
        selectedPages.add(p);
      }
    } else {
      const pageNum = parseInt(part, 10);
      if (isNaN(pageNum) || pageNum <= 0) {
        throw AppError.validation(`Invalid page number: "${part}". Must be a positive integer.`);
      }

      if (pageNum > totalPages) {
        throw AppError.validation(`Page ${pageNum} exceeds total document pages (${totalPages}).`);
      }

      selectedPages.add(pageNum);
    }
  }

  if (selectedPages.size === 0) {
    throw AppError.validation('No valid pages found in the specified range.');
  }

  return Array.from(selectedPages).sort((a, b) => a - b);
}

/**
 * Extracts a single PDF containing only the requested page numbers.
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
    if (p < 1 || p > totalPages) {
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
  const sourceDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
  const totalPages = sourceDoc.getPageCount();

  const zip = new JSZip();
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
    const subBlob = new Blob([subBytes], { type: 'application/pdf' });
    const fileName = `${baseName}_part_${i + 1}.pdf`;

    resultFiles.push({
      name: fileName,
      blob: subBlob,
      pageCount: copied.length,
    });

    zip.file(fileName, subBytes);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });

  return {
    files: resultFiles,
    zipBlob,
  };
}
