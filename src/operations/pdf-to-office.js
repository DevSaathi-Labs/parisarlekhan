/**
 * @fileoverview Primary PDF to Office conversion engine.
 * Converts PDF documents into genuine, editable Word (DOCX), PowerPoint (PPTX),
 * and Excel (XLSX) files with truthful warnings and zero server uploads.
 */

import { getPdfjs } from '@/utils/pdf-loader.js';
import { logger } from '@/utils/logger.js';
import { AppError } from '@/utils/error-model.js';
import { extractPageTextItems, reconstructSemanticBlocks } from './office/pdf-layout-extractor.js';
import { buildDocxPackage } from './office/docx-builder.js';
import { buildPptxPackage } from './office/pptx-builder.js';
import { buildXlsxPackage } from './office/xlsx-builder.js';

/**
 * Validates and extracts parsed document model from a PDF file.
 *
 * @param {File | Blob} file
 * @param {Object | any} [optionsOrPdfjs=null] - Options object or injectable PDF.js instance.
 * @param {any} [optionsOrPdfjs.pdfjsInstance] - Injectable PDF.js instance.
 * @param {AbortSignal} [optionsOrPdfjs.signal] - Optional cancellation signal.
 * @returns {Promise<{
 *   numPages: number,
 *   pages: Array<{ pageNumber: number, blocks: any[], textItemsCount: number }>,
 *   warnings: string[],
 *   isScanned: boolean
 * }>}
 */
export async function parsePdfDocumentModel(file, optionsOrPdfjs = null) {
  if (!file) {
    throw AppError.validation('A valid PDF file is required.');
  }

  const options = (optionsOrPdfjs && typeof optionsOrPdfjs === 'object' && ('getDocument' in optionsOrPdfjs))
    ? { pdfjsInstance: optionsOrPdfjs }
    : (optionsOrPdfjs || {});
  const pdfjs = options.pdfjsInstance || (await getPdfjs());
  const signal = options.signal || null;
  const arrayBuffer = await file.arrayBuffer();

  let loadingTask;
  let pdfDoc;
  try {
    loadingTask = pdfjs.getDocument({ data: arrayBuffer });
    pdfDoc = await loadingTask.promise;
  } catch (err) {
    const msg = (err?.message || '').toLowerCase();
    if (msg.includes('password') || msg.includes('encrypted')) {
      throw AppError.unsupported('PDF is password-protected or encrypted. Please remove password first.');
    }
    throw AppError.processing('Failed to parse PDF document structure.', { originalError: err });
  }

  const numPages = pdfDoc.numPages;
  const pages = [];
  const warnings = [];
  let totalTextCount = 0;

  for (let p = 1; p <= numPages; p++) {
    if (signal?.aborted) {
      throw AppError.processing('Conversion was cancelled.', 'ERR_OPERATION_CANCELLED');
    }

    const pageProxy = await pdfDoc.getPage(p);
    const { items, hasText } = await extractPageTextItems(pageProxy);
    totalTextCount += items.length;

    if (!hasText) {
      warnings.push(`Page ${p} appears to be an image-only or scanned page with no digital text stream.`);
    }

    const blocks = reconstructSemanticBlocks(items);
    pages.push({
      pageNumber: p,
      blocks,
      textItemsCount: items.length,
    });
  }

  const isScanned = totalTextCount === 0;
  if (isScanned) {
    warnings.push(
      'Document contains no digital text streams. Without OCR (Optical Character Recognition), text cannot be reconstructed. Only digital text PDFs are supported for editable Office conversions.'
    );
  }

  return {
    numPages,
    pages,
    warnings,
    isScanned,
  };
}

/**
 * Converts a PDF file into an editable Microsoft Word (.docx) document.
 *
 * @param {File | Blob} file
 * @param {Object} [options]
 * @param {any} [options.pdfjsInstance]
 * @returns {Promise<{ blob: Blob, pageCount: number, warnings: string[], isScanned: boolean }>}
 */
export async function convertPdfToWord(file, options = {}) {
  logger.debug('pdf-to-word', 'Starting conversion to DOCX');
  const { numPages, pages, warnings, isScanned } = await parsePdfDocumentModel(file, options);

  if (isScanned) {
    throw AppError.unsupported(
      'This document contains only scanned raster images and no extractable digital text. Client-side OCR is currently required to extract text from scanned documents.'
    );
  }

  const blob = await buildDocxPackage(pages, {
    title: file.name ? file.name.replace(/\.pdf$/i, '') : 'Converted Document',
  });

  logger.debug('pdf-to-word', 'DOCX generation completed');
  return {
    blob,
    pageCount: numPages,
    warnings,
    isScanned,
  };
}

/**
 * Converts a PDF file into an editable Microsoft PowerPoint (.pptx) presentation.
 *
 * @param {File | Blob} file
 * @param {Object} [options]
 * @param {any} [options.pdfjsInstance]
 * @returns {Promise<{ blob: Blob, slideCount: number, warnings: string[], isScanned: boolean }>}
 */
export async function convertPdfToPowerPoint(file, options = {}) {
  logger.debug('pdf-to-powerpoint', 'Starting conversion to PPTX');
  const { numPages, pages, warnings, isScanned } = await parsePdfDocumentModel(file, options);

  if (isScanned) {
    throw AppError.unsupported(
      'This document contains only scanned raster images. True editable presentation slides require digital vector text.'
    );
  }

  const blob = await buildPptxPackage(pages, {
    title: file.name ? file.name.replace(/\.pdf$/i, '') : 'Converted Presentation',
  });

  logger.debug('pdf-to-powerpoint', 'PPTX generation completed');
  return {
    blob,
    slideCount: numPages,
    warnings,
    isScanned,
  };
}

/**
 * Converts a PDF file into a Microsoft Excel (.xlsx) workbook by extracting detected tabular structures.
 *
 * @param {File | Blob} file
 * @param {Object} [options]
 * @param {any} [options.pdfjsInstance]
 * @returns {Promise<{ blob: Blob, sheetCount: number, extractedTables: any[], warnings: string[] }>}
 */
export async function convertPdfToExcel(file, options = {}) {
  logger.debug('pdf-to-excel', 'Starting conversion to XLSX');
  const { pages, warnings, isScanned } = await parsePdfDocumentModel(file, options);

  if (isScanned) {
    throw AppError.unsupported(
      'This document contains only scanned raster images and no extractable tabular data streams.'
    );
  }

  const sheets = [];
  const extractedTables = [];

  for (const page of pages) {
    const pageTables = page.blocks.filter((b) => b.type === 'table');
    for (let t = 0; t < pageTables.length; t++) {
      const table = pageTables[t];
      const sheetName = `P${page.pageNumber}_Table${t + 1}`;
      sheets.push({
        name: sheetName,
        rows: table.rows,
      });
      extractedTables.push({
        pageNumber: page.pageNumber,
        tableIndex: t + 1,
        rows: table.rows,
      });
    }
  }

  // Fallback: If no strict tables detected, convert paragraphs and lines to a single structured sheet
  if (sheets.length === 0) {
    warnings.push(
      'No clear grid or column borders were detected. Text lines have been structured into rows for manual review.'
    );
    const fallbackRows = [];
    for (const page of pages) {
      fallbackRows.push([`--- Page ${page.pageNumber} ---`]);
      for (const block of page.blocks) {
        if (block.text) {
          fallbackRows.push([block.text]);
        }
      }
    }
    sheets.push({
      name: 'Extracted Content',
      rows: fallbackRows.length > 0 ? fallbackRows : [['No data extracted']],
    });
  }

  const blob = await buildXlsxPackage(sheets);
  logger.debug('pdf-to-excel', 'XLSX generation completed');

  return {
    blob,
    sheetCount: sheets.length,
    extractedTables,
    warnings,
  };
}
