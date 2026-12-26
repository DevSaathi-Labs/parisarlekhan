/**
 * @fileoverview Pure browser-side PDF Split, Extract, and Remove operations.
 * Reads source file once, transfers ArrayBuffer to the pdf-lib worker pool,
 * and uses streaming fflate ZIP (level 0) for multi-group splits.
 */

import { AppError } from '@/utils/error-model.js';
import { retryImport } from '@/utils/chunk-error.js';
import { sanitizeFilename } from '@/utils/download-helper.js';
import { parsePageSelection, invertPageSelection } from '@/utils/page-selection.js';
import { buildStreamingZipBlob } from '@/utils/streaming-zip.js';
import { measureAsync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfLibPool, hasWorkerSupport } from '@/workers/pool-registry.js';
import { LOAD_OPTIONS, SAVE_OPTIONS, copyPagesInChunks } from '@/utils/pdf-lib-helpers.js';

export function parsePageRange(rangeStr, totalPages) {
  return parsePageSelection(rangeStr, totalPages, {
    allowDuplicates: false,
    preserveOrder: false,
  });
}

/**
 * Extracts a single PDF containing only the requested page numbers, preserving requested order.
 */
export async function extractPages(file, pageNumbers, options = {}) {
  const { signal, onProgress, buffer: preReadBuffer } = options;
  if (!file) throw AppError.validation('A source PDF file is required.');
  if (!Array.isArray(pageNumbers) || pageNumbers.length === 0) {
    throw AppError.validation('Select at least one page to extract.');
  }
  if (signal?.aborted) {
    throw AppError.cancellation('Extract pages operation was cancelled.');
  }

  let buffer = preReadBuffer || (await measureAsync('split-pdf', 'file_read', () => file.arrayBuffer(), { sizeBytes: file.size }));

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    const res = await measureAsync('split-pdf', 'process', () =>
      pool.run(
        'extract-pages',
        { buffer, pageNumbers },
        { transfer: [buffer], signal, onProgress: (percent) => onProgress?.({ percent }) }
      )
    );
    buffer = null;
    const blob = new Blob([res.buffer], { type: 'application/pdf' });
    return { blob, pageCount: res.pageCount, sizeBytes: blob.size };
  }

  const { PDFDocument } = await retryImport(() => import('pdf-lib'), 3);
  let sourceDoc;
  try {
    sourceDoc = await measureAsync('split-pdf', 'parse', () => PDFDocument.load(buffer, LOAD_OPTIONS));
  } catch (err) {
    const msg = (err && err.message) || '';
    if (msg.includes('encrypt') || msg.includes('password')) {
      throw AppError.unsupported('Password-protected PDFs cannot be split.');
    }
    throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
  }
  buffer = null;

  const totalPages = sourceDoc.getPageCount();
  const zeroBasedIndices = pageNumbers.map((p) => {
    if (typeof p !== 'number' || !Number.isInteger(p) || p < 1 || p > totalPages) {
      throw AppError.validation(`Page ${p} is outside document boundaries (1-${totalPages}).`);
    }
    return p - 1;
  });

  const procToken = perfStart('split-pdf', 'process');
  const newDoc = await PDFDocument.create();
  await copyPagesInChunks(newDoc, sourceDoc, zeroBasedIndices);
  perfEnd(procToken, { pageCount: zeroBasedIndices.length });

  const outputBytes = await measureAsync('split-pdf', 'save', () => newDoc.save(SAVE_OPTIONS));
  const blob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob,
    pageCount: zeroBasedIndices.length,
    sizeBytes: blob.size,
  };
}

/**
 * Removes designated pages from a PDF and returns the document with remaining pages.
 * Reads the file only once (single ArrayBuffer read).
 */
export async function removePages(file, pagesToRemove, options = {}) {
  const { signal, onProgress } = options;
  if (!file) throw AppError.validation('A source PDF file is required.');
  if (!Array.isArray(pagesToRemove) || pagesToRemove.length === 0) {
    throw AppError.validation('Select at least one page to remove.');
  }
  if (signal?.aborted) {
    throw AppError.cancellation('Remove pages operation was cancelled.');
  }

  let buffer = await measureAsync('remove-pages', 'file_read', () => file.arrayBuffer(), { sizeBytes: file.size });

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    const res = await measureAsync('remove-pages', 'process', () =>
      pool.run(
        'remove-pages',
        { buffer, pagesToRemove },
        { transfer: [buffer], signal, onProgress: (percent) => onProgress?.({ percent }) }
      )
    );
    buffer = null;
    const blob = new Blob([res.buffer], { type: 'application/pdf' });
    return { blob, pageCount: res.pageCount, sizeBytes: blob.size };
  }

  const { PDFDocument } = await retryImport(() => import('pdf-lib'), 3);
  let sourceDoc;
  try {
    sourceDoc = await measureAsync('remove-pages', 'parse', () => PDFDocument.load(buffer, LOAD_OPTIONS));
  } catch (err) {
    const msg = (err && err.message) || '';
    if (msg.includes('encrypt') || msg.includes('password')) {
      throw AppError.unsupported('Password-protected PDFs cannot be modified.');
    }
    throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
  }
  buffer = null;

  const totalPages = sourceDoc.getPageCount();
  for (const p of pagesToRemove) {
    if (typeof p !== 'number' || !Number.isInteger(p) || p < 1 || p > totalPages) {
      throw AppError.validation(`Page ${p} is outside document boundaries (1-${totalPages}).`);
    }
  }
  const remaining = invertPageSelection(pagesToRemove, totalPages);

  if (remaining.length === 0) {
    throw AppError.validation('Cannot remove all pages from the document. The output must contain at least one page.');
  }

  const zeroBasedIndices = remaining.map((p) => p - 1);
  const newDoc = await PDFDocument.create();
  await copyPagesInChunks(newDoc, sourceDoc, zeroBasedIndices);
  const outputBytes = await newDoc.save(SAVE_OPTIONS);
  const blob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob,
    pageCount: zeroBasedIndices.length,
    sizeBytes: blob.size,
  };
}

/**
 * Splits a PDF into multiple documents according to range groups,
 * packaging them into individual files and a streaming fflate ZIP (level 0).
 */
export async function splitIntoGroups(file, groups, options = {}) {
  const { signal, onProgress } = options;
  if (!file || !Array.isArray(groups) || groups.length === 0) {
    throw AppError.validation('At least one group of pages is required.');
  }

  let buffer = await measureAsync('split-groups', 'file_read', () => file.arrayBuffer(), { sizeBytes: file.size });
  const baseName = sanitizeFilename(file.name).replace(/\.pdf$/i, '');

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    const res = await measureAsync('split-groups', 'process', () =>
      pool.run(
        'split-groups',
        { buffer, groups, baseName },
        { transfer: [buffer], signal, onProgress: (percent) => onProgress?.({ percent }) }
      )
    );
    buffer = null;
    const resultFiles = res.files.map((f) => ({
      name: f.name,
      blob: new Blob([f.buffer], { type: 'application/pdf' }),
      pageCount: f.pageCount,
    }));
    const zipBlob = new Blob([res.zipBuffer], { type: 'application/zip' });
    return { files: resultFiles, zipBlob };
  }

  const { PDFDocument } = await retryImport(() => import('pdf-lib'), 3);
  let sourceDoc;
  try {
    sourceDoc = await measureAsync('split-groups', 'parse', () => PDFDocument.load(buffer, LOAD_OPTIONS));
  } catch (err) {
    const msg = (err && err.message) || '';
    if (msg.includes('encrypt') || msg.includes('password')) {
      throw AppError.unsupported('Password-protected PDFs cannot be split.');
    }
    throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
  }
  buffer = null;

  const totalPages = sourceDoc.getPageCount();
  const zipEntries = [];
  const resultFiles = [];

  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    if (!group || !Array.isArray(group.pageNumbers) || group.pageNumbers.length === 0) {
      throw AppError.validation(`Split group ${i + 1} must contain at least one page.`);
    }
    const zeroBasedIndices = group.pageNumbers.map((p) => {
      if (typeof p !== 'number' || !Number.isInteger(p) || p < 1 || p > totalPages) {
        throw AppError.validation(`Page ${p} is out of bounds.`);
      }
      return p - 1;
    });

    const procToken = perfStart('split-groups', 'process');
    const subDoc = await PDFDocument.create();
    await copyPagesInChunks(subDoc, sourceDoc, zeroBasedIndices);
    perfEnd(procToken, { groupIndex: i, pageCount: zeroBasedIndices.length });

    const subBytes = await measureAsync('split-groups', 'save', () => subDoc.save(SAVE_OPTIONS), { groupIndex: i });
    const safeBase = baseName || 'document';
    const fileName = `${safeBase}_part_${i + 1}.pdf`;

    zipEntries.push({ name: fileName, data: subBytes, level: 0 });
    resultFiles.push({
      name: fileName,
      blob: new Blob([subBytes], { type: 'application/pdf' }),
      pageCount: zeroBasedIndices.length,
    });
  }

  const zipBlob = await measureAsync('split-groups', 'save', () => buildStreamingZipBlob(zipEntries), { kind: 'zip' });

  return {
    files: resultFiles,
    zipBlob,
  };
}
