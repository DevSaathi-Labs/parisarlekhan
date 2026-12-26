/**
 * @fileoverview Primary PDF to Office conversion engine.
 * Runs PDF.js parsing, layout extraction, and OpenXML ZIP generation in the pdfjs-office worker pool.
 */

import { getPdfjs } from '@/utils/pdf-loader.js';
import { logger } from '@/utils/logger.js';
import { AppError } from '@/utils/error-model.js';
import {
  extractPageTextItems,
  reconstructSemanticBlocks,
  computeMedianFontHeight,
  detectColumnsHistogram,
  findColumnSplitX,
} from './office/pdf-layout-extractor.js';
import { buildDocxPackage } from './office/docx-builder.js';
import { buildPptxPackage } from './office/pptx-builder.js';
import { buildXlsxPackage } from './office/xlsx-builder.js';
import { verifyOfficeZipOutput } from '@/utils/output-verifier.js';
import { measureAsync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfjsOfficePool, hasWorkerSupport } from '@/workers/pool-registry.js';

export async function parsePdfDocumentModel(file, optionsOrPdfjs = null) {
  if (!file) {
    throw AppError.validation('A valid PDF file is required.');
  }

  const options = (optionsOrPdfjs && typeof optionsOrPdfjs === 'object' && ('getDocument' in optionsOrPdfjs))
    ? { pdfjsInstance: optionsOrPdfjs }
    : (optionsOrPdfjs || {});
  const signal = options.signal || null;
  const onProgress = options.onProgress || null;

  let arrayBuffer = await measureAsync('pdf-to-office', 'file_read', () => file.arrayBuffer(), { sizeBytes: file.size });

  const pool = !options.pdfjsInstance && hasWorkerSupport() ? getPdfjsOfficePool() : null;
  if (pool) {
    const model = await measureAsync('pdf-to-office', 'parse', () =>
      pool.run(
        'parse-office-model',
        { buffer: arrayBuffer },
        {
          transfer: [arrayBuffer],
          signal,
          onProgress: (percent, detail) =>
            onProgress?.({ current: detail?.current || 0, total: detail?.total || 0, percent }),
        }
      )
    );
    arrayBuffer = null;
    return model;
  }

  const pdfjs = options.pdfjsInstance || (await getPdfjs());
  let loadingTask;
  let pdfDoc;
  try {
    loadingTask = pdfjs.getDocument({ data: arrayBuffer });
    pdfDoc = await measureAsync('pdf-to-office', 'parse', () => loadingTask.promise);
  } catch (err) {
    const msg = (err?.message || '').toLowerCase();
    if (msg.includes('password') || msg.includes('encrypted')) {
      throw AppError.unsupported('PDF is password-protected or encrypted. Please remove password first.');
    }
    throw AppError.processing('Failed to parse PDF document structure.', { originalError: err });
  }
  arrayBuffer = null;

  try {
    const numPages = pdfDoc.numPages;
    const rawPages = [];
    const sampledItems = [];
    const MAX_FONT_SAMPLE = 5000;
    const warnings = [];
    let totalTextCount = 0;
    let hasMultiColumn = false;

    const procToken = perfStart('pdf-to-office', 'process');
    for (let p = 1; p <= numPages; p++) {
      if (signal?.aborted) {
        throw AppError.cancellation('Conversion was cancelled.');
      }

      const pageProxy = await pdfDoc.getPage(p);
      try {
        const extracted = await extractPageTextItems(pageProxy);
        totalTextCount += extracted.items.length;
        if (sampledItems.length < MAX_FONT_SAMPLE && extracted.items.length > 0) {
          const take = Math.min(extracted.items.length, MAX_FONT_SAMPLE - sampledItems.length);
          for (let k = 0; k < take; k++) {
            sampledItems.push({ height: extracted.items[k].height });
          }
        }
        rawPages.push({ pageNumber: p, ...extracted });
      } finally {
        if (pageProxy?.cleanup) {
          try { pageProxy.cleanup(); } catch { /* ignore */ }
        }
      }
      onProgress?.({ current: p, total: numPages, percent: Math.round((p / numPages) * 85) });
    }

    const medianFontHeight = computeMedianFontHeight(sampledItems);
    let autoOrderedColumns = false;
    const pages = rawPages.map((r) => {
      if (!r.hasText) {
        warnings.push(`Page ${r.pageNumber} appears to be an image-only or scanned page with no digital text stream.`);
      }
      const splitX = findColumnSplitX(r.items, r.width);
      if (splitX !== null) {
        hasMultiColumn = true;
        autoOrderedColumns = true;
      } else if (!hasMultiColumn && detectColumnsHistogram(r.items, r.width)) {
        hasMultiColumn = true;
      }
      const blocks = reconstructSemanticBlocks(r.items, { medianFontHeight, pageWidth: r.width });
      return {
        pageNumber: r.pageNumber,
        width: r.width,
        height: r.height,
        columnOrdered: splitX !== null,
        blocks,
        textItemsCount: r.items.length,
      };
    });
    perfEnd(procToken, { numPages, totalTextCount });

    if (hasMultiColumn) {
      warnings.unshift(
        autoOrderedColumns
          ? 'Two-column layout detected and ordered column by column for cleaner reading flow.'
          : 'Complex multi-column layout detected. Review reading order below before downloading.'
      );
    }

    const isScanned = totalTextCount === 0;
    if (isScanned) {
      warnings.push(
        'Document contains no digital text streams. Without OCR (Optical Character Recognition), text cannot be reconstructed. Only digital text PDFs are supported for editable Office conversions.'
      );
    }

    onProgress?.({ current: numPages, total: numPages, percent: 100 });
    return { numPages, pages, warnings, isScanned, hasMultiColumn, autoOrderedColumns };
  } finally {
    if (typeof pdfDoc.destroy === 'function') {
      try { await pdfDoc.destroy(); } catch { /* ignore */ }
    }
  }
}

export async function convertPdfToWord(file, options = {}) {
  logger.debug('pdf-to-word', 'Starting conversion to DOCX');
  const { numPages, pages, warnings, isScanned } =
    options.parsedModel || (await parsePdfDocumentModel(file, options));

  if (isScanned) {
    throw AppError.unsupported(
      'This document contains only scanned raster images and no extractable digital text. Client-side OCR is currently required to extract text from scanned documents.'
    );
  }

  const title = file.name ? file.name.replace(/\.pdf$/i, '') : 'Converted Document';
  const conversionMode = options.conversionMode || 'fast';
  const pool = !options.pdfjsInstance && hasWorkerSupport() ? getPdfjsOfficePool() : null;
  const blob = await measureAsync('pdf-to-word', 'save', async () => {
    if (pool) {
      const res = await pool.run(
        'build-docx',
        { pages, title, conversionMode },
        { signal: options.signal, onProgress: (percent) => options.onProgress?.({ percent }) }
      );
      return new Blob([res.buffer], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
    }
    return buildDocxPackage(pages, { title, conversionMode });
  });

  await verifyOfficeZipOutput(blob, 'docx');

  logger.debug('pdf-to-word', 'DOCX generation completed');
  return { blob, pageCount: numPages, warnings, isScanned };
}

export async function convertPdfToPowerPoint(file, options = {}) {
  logger.debug('pdf-to-powerpoint', 'Starting conversion to PPTX');
  const { numPages, pages, warnings, isScanned } =
    options.parsedModel || (await parsePdfDocumentModel(file, options));

  if (isScanned) {
    throw AppError.unsupported(
      'This document contains only scanned raster images. True editable presentation slides require digital vector text.'
    );
  }

  const title = file.name ? file.name.replace(/\.pdf$/i, '') : 'Converted Presentation';
  const conversionMode = options.conversionMode || 'fast';
  const pool = !options.pdfjsInstance && hasWorkerSupport() ? getPdfjsOfficePool() : null;
  const blob = await measureAsync('pdf-to-powerpoint', 'save', async () => {
    if (pool) {
      let buffer = null;
      const transfer = [];
      if (conversionMode === 'best') {
        buffer = await file.arrayBuffer();
        transfer.push(buffer);
      }
      const res = await pool.run(
        'build-pptx',
        { pages, title, buffer, conversionMode },
        {
          transfer,
          signal: options.signal,
          onProgress: (percent, detail) =>
            options.onProgress?.({ current: detail?.current || 0, total: detail?.total || 0, percent }),
        }
      );
      buffer = null;
      return new Blob([res.buffer], {
        type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      });
    }
    return buildPptxPackage(pages, { title, conversionMode });
  });

  await verifyOfficeZipOutput(blob, 'pptx');

  logger.debug('pdf-to-powerpoint', 'PPTX generation completed');
  return { blob, slideCount: numPages, warnings, isScanned };
}

export async function convertPdfToExcel(file, options = {}) {
  logger.debug('pdf-to-excel', 'Starting conversion to XLSX');
  const { pages, warnings, isScanned } =
    options.parsedModel || (await parsePdfDocumentModel(file, options));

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
      sheets.push({ name: sheetName, rows: table.rows });
      extractedTables.push({ pageNumber: page.pageNumber, tableIndex: t + 1, rows: table.rows });
    }
  }

  if (sheets.length === 0) {
    warnings.push(
      'No clear grid or column borders were detected. Text lines have been structured into rows for manual review.'
    );
    const fallbackRows = [];
    for (const page of pages) {
      fallbackRows.push([`--- Page ${page.pageNumber} ---`]);
      for (const block of page.blocks) {
        if (block.text) fallbackRows.push([block.text]);
      }
    }
    sheets.push({
      name: 'Extracted Content',
      rows: fallbackRows.length > 0 ? fallbackRows : [['No data extracted']],
    });
  }

  const title = file.name ? file.name.replace(/\.pdf$/i, '') : 'Extracted Table Data';
  const pool = !options.pdfjsInstance && hasWorkerSupport() ? getPdfjsOfficePool() : null;
  const blob = await measureAsync('pdf-to-excel', 'save', async () => {
    if (pool) {
      const res = await pool.run('build-xlsx', { sheets, title }, { signal: options.signal, onProgress: (percent) => options.onProgress?.({ percent }) });
      return new Blob([res.buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
    }
    return buildXlsxPackage(sheets, { title });
  });

  await verifyOfficeZipOutput(blob, 'xlsx');

  logger.debug('pdf-to-excel', 'XLSX generation completed');
  return { blob, sheetCount: sheets.length, extractedTables, warnings };
}
