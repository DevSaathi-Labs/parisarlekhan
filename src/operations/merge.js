/**
 * @fileoverview Pure browser-side PDF Merge operation.
 * Reads all input files once via Promise.all, transfers ArrayBuffers to the
 * pdf-lib Web Worker pool (with Node/Vitest fallback), and supports AbortSignal + progress.
 */

import { LIMITS } from '@/config/limits.js';
import { retryImport } from '@/utils/chunk-error.js';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';
import { measureAsync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfLibPool, hasWorkerSupport } from '@/workers/pool-registry.js';
import { LOAD_OPTIONS, SAVE_OPTIONS, precheckPdfBuffer, copyPagesInChunks } from '@/utils/pdf-lib-helpers.js';

/**
 * Merges multiple PDF files into a single document.
 *
 * @param {File[]} files - Array of PDF File objects in the desired merge order.
 * @param {Object} [options={}]
 * @param {AbortSignal} [options.signal]
 * @param {(progress: { percent: number }) => void} [options.onProgress]
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function mergePdfDocuments(files, options = {}) {
  const { signal, onProgress } = options;

  if (!Array.isArray(files) || files.length < 2) {
    throw AppError.validation('At least two PDF files are required to perform a merge.');
  }

  if (files.length > LIMITS.MAX_MERGE_FILE_COUNT) {
    throw AppError.validation(`Cannot merge more than ${LIMITS.MAX_MERGE_FILE_COUNT} files at once.`);
  }

  let totalBytes = 0;
  for (const file of files) {
    if (!file || typeof file.arrayBuffer !== 'function') {
      throw AppError.validation('All inputs must be valid PDF files.');
    }
    if (file.size === 0) {
      throw AppError.validation(`"${file.name || 'File'}" is empty (0 bytes).`);
    }
    if (file.size > LIMITS.MAX_FILE_SIZE_BYTES) {
      const maxMb = Math.round(LIMITS.MAX_FILE_SIZE_BYTES / (1024 * 1024));
      throw AppError.validation(`"${file.name}" exceeds the per-file size limit of ${maxMb} MB.`);
    }
    totalBytes += file.size;
  }
  if (totalBytes > LIMITS.MAX_TOTAL_BATCH_BYTES) {
    const maxBatchMb = Math.round(LIMITS.MAX_TOTAL_BATCH_BYTES / (1024 * 1024));
    throw AppError.validation(`Combined input size exceeds the batch limit of ${maxBatchMb} MB.`);
  }

  if (signal?.aborted) {
    throw AppError.cancellation('Merge operation was cancelled.');
  }

  logger.debug('merge', 'Starting merge operation', { fileCount: files.length });

  // Read all files once in parallel
  let buffers = await measureAsync(
    'merge-pdf',
    'file_read',
    () => Promise.all(files.map((f) => f.arrayBuffer())),
    { fileCount: files.length }
  );

  if (signal?.aborted) {
    buffers = null;
    throw AppError.cancellation('Merge operation was cancelled.');
  }

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    const fileNames = files.map((f) => f.name);
    const transfer = [...buffers];
    const res = await measureAsync('merge-pdf', 'process', () =>
      pool.run(
        'merge',
        { buffers, fileNames },
        {
          transfer,
          signal,
          onProgress: (percent) => onProgress?.({ percent }),
        }
      )
    );
    buffers = null;

    if (!res?.buffer || res.buffer.byteLength < 4) {
      throw AppError.processing('Generated PDF is empty or corrupt.', 'ERR_EMPTY_OUTPUT');
    }

    const outputBlob = new Blob([res.buffer], { type: 'application/pdf' });
    return {
      blob: outputBlob,
      pageCount: res.pageCount,
      sizeBytes: outputBlob.size,
    };
  }

  // Fallback for Node/Vitest (no Web Worker)
  const { PDFDocument } = await retryImport(() => import('pdf-lib'), 3);

  const sourceDocs = await Promise.all(
    buffers.map(async (buffer, i) => {
      const file = files[i];
      const pre = precheckPdfBuffer(buffer, file.name);
      if (!pre.ok) {
        if (pre.diagnosticCode === 'ERR_PASSWORD_PROTECTED') {
          throw AppError.unsupported(`"${file.name}" is password-protected and cannot be merged locally.`);
        }
        throw AppError.processing(`"${file.name}" is corrupted or contains invalid PDF structures.`, pre.diagnosticCode);
      }
      try {
        const doc = await measureAsync('merge-pdf', 'parse', () =>
          PDFDocument.load(buffer, LOAD_OPTIONS)
        );
        if (!doc || typeof doc.getPageIndices !== 'function') {
          throw new Error('Invalid document structure');
        }
        return doc;
      } catch (err) {
        const msg = (err && err.message) || '';
        if (msg.includes('encrypt') || msg.includes('password')) {
          throw AppError.unsupported(`"${file.name}" is password-protected and cannot be merged locally.`);
        }
        throw AppError.processing(`"${file.name}" is corrupted or contains invalid PDF structures.`, 'ERR_LOAD_PDF', err);
      }
    })
  );
  buffers = null;

  let totalPageCount = 0;
  const allIndices = sourceDocs.map((doc, i) => {
    try {
      const indices = doc.getPageIndices();
      totalPageCount += indices.length;
      return indices;
    } catch (err) {
      throw AppError.processing(`"${files[i].name}" is corrupted or contains invalid PDF structures.`, 'ERR_LOAD_PDF', err);
    }
  });

  if (totalPageCount > LIMITS.MAX_PAGE_COUNT) {
    throw AppError.validation(
      `Merged document would exceed the platform limit of ${LIMITS.MAX_PAGE_COUNT} pages.`
    );
  }

  let mergedDoc;
  try {
    mergedDoc = await PDFDocument.create();
  } catch (err) {
    throw AppError.processing('Failed to initialize target PDF document.', 'ERR_INIT_MERGE_DOC', err);
  }

  for (let i = 0; i < sourceDocs.length; i++) {
    try {
      const procToken = perfStart('merge-pdf', 'process');
      await copyPagesInChunks(mergedDoc, sourceDocs[i], allIndices[i]);
      perfEnd(procToken, { pageCount: allIndices[i].length });
    } catch (err) {
      throw AppError.processing(`Failed while copying pages from "${files[i].name}".`, 'ERR_COPY_PAGES', err);
    }
  }

  let outputBytes;
  try {
    outputBytes = await measureAsync('merge-pdf', 'save', () => mergedDoc.save(SAVE_OPTIONS));
  } catch (err) {
    throw AppError.processing('Failed to serialize merged PDF bytes.', 'ERR_SAVE_MERGE_DOC', err);
  }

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
