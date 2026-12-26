/**
 * @fileoverview Post-generation output verification helpers:
 * - Re-opens generated PDFs with pdf.js and verifies page count
 * - Validates generated DOCX/PPTX/XLSX ZIP archives with fflate
 */

import { unzipSync } from 'fflate';
import { AppError } from '@/utils/error-model.js';
import { retryImport } from '@/utils/chunk-error.js';

/**
 * Verifies a generated PDF Blob by re-opening it in pdf.js and checking page count.
 *
 * @param {Blob} blob
 * @param {{ expectedMinPages?: number, expectedExactPages?: number }} [options]
 * @returns {Promise<{ valid: boolean, pageCount: number }>}
 */
export async function verifyPdfOutput(blob, options = {}) {
  const { expectedMinPages = 1, expectedExactPages } = options;
  if (!blob || blob.size === 0) {
    throw AppError.processing('Generated PDF output is empty.', 'ERR_OUTPUT_EMPTY');
  }

  const bytes = new Uint8Array(await blob.arrayBuffer());
  let pdfjs;
  if (typeof window !== 'undefined') {
    const { getPdfjs } = await retryImport(() => import('@/utils/pdf-loader.js'), 3);
    pdfjs = await getPdfjs();
  } else {
    pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  }

  const loadingTask = pdfjs.getDocument({ data: bytes });
  const pdfDoc = await loadingTask.promise;
  try {
    const pageCount = pdfDoc.numPages;
    if (pageCount < expectedMinPages) {
      throw AppError.processing(
        `Generated PDF has ${pageCount} page(s), expected at least ${expectedMinPages}.`,
        'ERR_OUTPUT_PAGE_COUNT'
      );
    }
    if (typeof expectedExactPages === 'number' && pageCount !== expectedExactPages) {
      throw AppError.processing(
        `Generated PDF has ${pageCount} page(s), expected ${expectedExactPages}.`,
        'ERR_OUTPUT_PAGE_COUNT'
      );
    }
    return { valid: true, pageCount };
  } finally {
    await pdfDoc.destroy();
  }
}

const REQUIRED_OFFICE_ENTRIES = Object.freeze({
  docx: ['[Content_Types].xml', '_rels/.rels', 'word/document.xml'],
  pptx: ['[Content_Types].xml', '_rels/.rels', 'ppt/presentation.xml'],
  xlsx: ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/sharedStrings.xml'],
});

/**
 * Validates a generated Office OpenXML ZIP archive (docx, pptx, xlsx).
 *
 * @param {Blob} blob
 * @param {'docx' | 'pptx' | 'xlsx'} format
 * @returns {Promise<{ valid: boolean, entryCount: number }>}
 */
export async function verifyOfficeZipOutput(blob, format) {
  if (!blob || blob.size === 0) {
    throw AppError.processing(`Generated ${format.toUpperCase()} output is empty.`, 'ERR_OUTPUT_EMPTY');
  }

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const entries = unzipSync(bytes);
  const required = REQUIRED_OFFICE_ENTRIES[format] || REQUIRED_OFFICE_ENTRIES.docx;

  for (const name of required) {
    if (!entries[name] || entries[name].length === 0) {
      throw AppError.processing(
        `Generated ${format.toUpperCase()} archive is missing required entry "${name}".`,
        'ERR_OUTPUT_ZIP_INVALID'
      );
    }
  }

  return { valid: true, entryCount: Object.keys(entries).length };
}
