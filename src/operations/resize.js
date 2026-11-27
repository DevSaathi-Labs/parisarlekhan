/**
 * @fileoverview Pure browser-side PDF Page Resizer.
 * Standardizes page dimensions to standard presets: A4, A3, Letter, and Legal.
 *
 * Supports explicit scaling modes:
 * - 'contain' (Fit Entire Page): Scales content proportionally to fit within target page margins without clipping.
 * - 'fill' (Stretch to Edges): Stretches page content directly to target width/height (may distort aspect ratio).
 * - 'crop' (Center & Crop): Scales proportionally to cover the full target dimensions, clipping excess outside borders.
 *
 * Preserves vector, text, and font fidelity by embedding original pages as form XObjects
 * without destructive rasterization.
 */

import { PDFDocument, PageSizes } from 'pdf-lib';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';

/**
 * Standard page size presets in points (72 DPI).
 */
export const RESIZE_PRESETS = Object.freeze({
  A4: { width: PageSizes.A4[0], height: PageSizes.A4[1], name: 'A4 (210 x 297 mm)' },
  A3: { width: 841.89, height: 1190.55, name: 'A3 (297 x 420 mm)' },
  Letter: { width: PageSizes.Letter[0], height: PageSizes.Letter[1], name: 'US Letter (8.5 x 11 in)' },
  Legal: { width: 612.0, height: 1008.0, name: 'US Legal (8.5 x 14 in)' },
});

/**
 * Resizes pages of a PDF document to target dimensions.
 *
 * @param {File} pdfFile - Source PDF.
 * @param {Object} options
 * @param {'A4' | 'A3' | 'Letter' | 'Legal'} [options.targetPreset='A4']
 * @param {'portrait' | 'landscape'} [options.orientation='portrait']
 * @param {'contain' | 'fill' | 'crop'} [options.mode='contain'] - Explicit scaling mode.
 * @param {number[]} [options.pageNumbers] - Target 1-based page numbers.
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function resizePdfPages(pdfFile, options = {}) {
  const {
    targetPreset = 'A4',
    orientation = 'portrait',
    mode = 'contain',
    pageNumbers,
  } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');

  const preset = RESIZE_PRESETS[targetPreset] || RESIZE_PRESETS.A4;
  let targetW = preset.width;
  let targetH = preset.height;

  if (orientation === 'landscape') {
    targetW = Math.max(preset.width, preset.height);
    targetH = Math.min(preset.width, preset.height);
  } else {
    targetW = Math.min(preset.width, preset.height);
    targetH = Math.max(preset.width, preset.height);
  }

  logger.debug('resize', 'Resizing PDF pages', { targetPreset, orientation, mode, targetW, targetH });

  const buffer = await pdfFile.arrayBuffer();
  const sourceDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
  const totalPages = sourceDoc.getPageCount();

  const targetPages = Array.isArray(pageNumbers) && pageNumbers.length > 0
    ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
    : Array.from({ length: totalPages }, (_, i) => i + 1);

  const targetPageSet = new Set(targetPages);

  const newDoc = await PDFDocument.create();

  // Embed source pages as Form XObjects to maintain vector text and images without rasterization
  for (let i = 0; i < totalPages; i++) {
    const pageNum = i + 1;
    const origPage = sourceDoc.getPage(i);
    const { width: origW, height: origH } = origPage.getSize();

    if (!targetPageSet.has(pageNum)) {
      // Keep original page as-is
      const [copiedPage] = await newDoc.copyPages(sourceDoc, [i]);
      newDoc.addPage(copiedPage);
      continue;
    }

    const [embeddedPage] = await newDoc.embedPages([origPage]);
    const newPage = newDoc.addPage([targetW, targetH]);

    if (mode === 'fill') {
      // Stretches to fill dimensions directly (distorts aspect ratio)
      newPage.drawPage(embeddedPage, {
        x: 0,
        y: 0,
        width: targetW,
        height: targetH,
      });
    } else if (mode === 'crop') {
      // Scale proportionally to cover target canvas (clips edges that overflow)
      const scaleW = targetW / origW;
      const scaleH = targetH / origH;
      const scale = Math.max(scaleW, scaleH);

      const renderW = origW * scale;
      const renderH = origH * scale;

      const x = (targetW - renderW) / 2;
      const y = (targetH - renderH) / 2;

      newPage.drawPage(embeddedPage, {
        x,
        y,
        width: renderW,
        height: renderH,
      });
    } else {
      // 'contain' (default): Proportional scaling centered inside margins without clipping
      const scaleW = targetW / origW;
      const scaleH = targetH / origH;
      const scale = Math.min(scaleW, scaleH);

      const renderW = origW * scale;
      const renderH = origH * scale;

      const x = (targetW - renderW) / 2;
      const y = (targetH - renderH) / 2;

      newPage.drawPage(embeddedPage, {
        x,
        y,
        width: renderW,
        height: renderH,
      });
    }
  }

  const outputBytes = await newDoc.save();
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob: outputBlob,
    pageCount: totalPages,
    sizeBytes: outputBlob.size,
  };
}
