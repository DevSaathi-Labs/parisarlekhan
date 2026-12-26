/**
 * @fileoverview Pure browser-side PDF overlay and annotation operations.
 * Offloads all pdf-lib work to the pdf-lib Web Worker pool with transferable ArrayBuffers.
 */

import { AppError } from '@/utils/error-model.js';
import { retryImport } from '@/utils/chunk-error.js';
import { processImageForPdf } from '@/operations/images-to-pdf.js';
import { measureAsync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfLibPool, hasWorkerSupport } from '@/workers/pool-registry.js';
import { LOAD_OPTIONS, SAVE_OPTIONS } from '@/utils/pdf-lib-helpers.js';
import { computeRedactRect } from '@/utils/redact-geometry.js';

function makeRgb(red, green, blue) {
  return { type: 'RGB', red, green, blue };
}

export const OVERLAY_COLORS = Object.freeze({
  black: makeRgb(0, 0, 0),
  charcoal: makeRgb(0.2, 0.2, 0.2),
  gray: makeRgb(0.5, 0.5, 0.5),
  blue: makeRgb(0.01, 0.45, 0.8),
  red: makeRgb(0.85, 0.15, 0.15),
  green: makeRgb(0.1, 0.6, 0.2),
});

export function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) {
    return OVERLAY_COLORS.black;
  }

  let r = 0, g = 0, b = 0;
  if (hex.length === 7) {
    r = parseInt(hex.slice(1, 3), 16) / 255;
    g = parseInt(hex.slice(3, 5), 16) / 255;
    b = parseInt(hex.slice(5, 7), 16) / 255;
  } else {
    r = parseInt(hex[1] + hex[1], 16) / 255;
    g = parseInt(hex[2] + hex[2], 16) / 255;
    b = parseInt(hex[3] + hex[3], 16) / 255;
  }

  return makeRgb(isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b);
}

export async function addTextOverlay(pdfFile, options = {}) {
  const {
    text,
    fontSize = 14,
    colorHex = '#000000',
    opacity = 1.0,
    xPercent = 50,
    yPercent = 50,
    alignment = 'center',
    pageNumbers,
    rotation = 0,
    signal,
    onProgress,
  } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');
  if (signal?.aborted) {
    throw AppError.cancellation('Add page numbers operation was cancelled.');
  }
  if (!text || typeof text !== 'string' || !text.trim()) {
    throw AppError.validation('Please enter text to overlay.');
  }

  let buffer = await measureAsync('add-text-overlay', 'file_read', () => pdfFile.arrayBuffer(), { sizeBytes: pdfFile.size });

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    const res = await measureAsync('add-text-overlay', 'process', () =>
      pool.run(
        'add-text-overlay',
        { buffer, options: { text, fontSize, colorHex, opacity, xPercent, yPercent, alignment, pageNumbers, rotation } },
        { transfer: [buffer], signal, onProgress: (percent) => onProgress?.({ percent }) }
      )
    );
    buffer = null;
    const outputBlob = new Blob([res.buffer], { type: 'application/pdf' });
    return { blob: outputBlob, pageCount: res.pageCount, sizeBytes: outputBlob.size };
  }

  const { PDFDocument, StandardFonts, degrees } = await retryImport(() => import('pdf-lib'), 3);
  const pdfDoc = await measureAsync('add-text-overlay', 'parse', () => PDFDocument.load(buffer, LOAD_OPTIONS));
  buffer = null;
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;
  const targetPages = Array.isArray(pageNumbers) && pageNumbers.length > 0
    ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
    : Array.from({ length: totalPages }, (_, i) => i + 1);

  const procToken = perfStart('add-text-overlay', 'process');
  const cleanText = text.trim();
  const textWidth = font.widthOfTextAtSize(cleanText, fontSize);
  const textHeight = font.heightAtSize(fontSize);
  const color = hexToRgb(colorHex);

  for (const pageNum of targetPages) {
    const page = pages[pageNum - 1];
    const { width, height } = page.getSize();
    let x = (width * Math.max(0, Math.min(100, xPercent))) / 100;
    let y = (height * Math.max(0, Math.min(100, yPercent))) / 100;
    if (alignment === 'center') x -= textWidth / 2;
    else if (alignment === 'right') x -= textWidth;
    y -= textHeight / 2;
    x = Math.max(5, Math.min(width - textWidth - 5, x));
    y = Math.max(5, Math.min(height - textHeight - 5, y));
    page.drawText(cleanText, {
      x, y, size: fontSize, font, color,
      opacity: Math.max(0.05, Math.min(1.0, opacity)),
      rotate: degrees(Number(rotation) || 0),
    });
  }
  perfEnd(procToken, { pageCount: targetPages.length });

  const outputBytes = await measureAsync('add-text-overlay', 'save', () => pdfDoc.save(SAVE_OPTIONS));
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });
  return { blob: outputBlob, pageCount: totalPages, sizeBytes: outputBlob.size };
}

export async function addImageOverlay(pdfFile, imageFile, options = {}) {
  const {
    scale = 0.3,
    opacity = 1.0,
    xPercent = 50,
    yPercent = 50,
    rotation = 0,
    pageNumbers,
    imageProcessor = processImageForPdf,
    signal,
    onProgress,
  } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');
  if (signal?.aborted) {
    throw AppError.cancellation('Add page numbers operation was cancelled.');
  }
  if (!imageFile) throw AppError.validation('Overlay image file is required.');

  let [buffer, imgData] = await Promise.all([
    measureAsync('add-image-overlay', 'file_read', () => pdfFile.arrayBuffer(), { sizeBytes: pdfFile.size }),
    imageProcessor(imageFile),
  ]);

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    const imageBytes = imgData.pngBytes.buffer.slice(0);
    const res = await measureAsync('add-image-overlay', 'process', () =>
      pool.run(
        'add-image-overlay',
        { buffer, imageBytes, imgW: imgData.width, imgH: imgData.height, options: { scale, opacity, xPercent, yPercent, rotation, pageNumbers } },
        { transfer: [buffer, imageBytes], signal, onProgress: (percent) => onProgress?.({ percent }) }
      )
    );
    buffer = null;
    const outputBlob = new Blob([res.buffer], { type: 'application/pdf' });
    return { blob: outputBlob, pageCount: res.pageCount, sizeBytes: outputBlob.size };
  }

  const { PDFDocument, degrees } = await retryImport(() => import('pdf-lib'), 3);
  const pdfDoc = await measureAsync('add-image-overlay', 'parse', () => PDFDocument.load(buffer, LOAD_OPTIONS));
  buffer = null;

  const procToken = perfStart('add-image-overlay', 'process');
  const embeddedImage = await pdfDoc.embedPng(imgData.pngBytes);
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;
  const targetPages = Array.isArray(pageNumbers) && pageNumbers.length > 0
    ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
    : Array.from({ length: totalPages }, (_, i) => i + 1);

  for (const pageNum of targetPages) {
    const page = pages[pageNum - 1];
    const { width: pageW, height: pageH } = page.getSize();
    const targetWidth = pageW * Math.max(0.05, Math.min(0.9, scale));
    const targetHeight = targetWidth * (imgData.height / imgData.width);
    let x = (pageW * Math.max(0, Math.min(100, xPercent))) / 100 - targetWidth / 2;
    let y = (pageH * Math.max(0, Math.min(100, yPercent))) / 100 - targetHeight / 2;
    x = Math.max(5, Math.min(pageW - targetWidth - 5, x));
    y = Math.max(5, Math.min(pageH - targetHeight - 5, y));
    page.drawImage(embeddedImage, {
      x, y, width: targetWidth, height: targetHeight,
      opacity: Math.max(0.05, Math.min(1.0, opacity)),
      rotate: degrees(Number(rotation) || 0),
    });
  }
  perfEnd(procToken, { pageCount: targetPages.length });

  const outputBytes = await measureAsync('add-image-overlay', 'save', () => pdfDoc.save(SAVE_OPTIONS));
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });
  return { blob: outputBlob, pageCount: totalPages, sizeBytes: outputBlob.size };
}

async function rasterizeRedactedPages(pdfBuffer, redactAnnotations) {
  if (typeof OffscreenCanvas === 'undefined' || redactAnnotations.length === 0) {
    return [];
  }

  const { getPdfjs } = await retryImport(() => import('@/utils/pdf-loader.js'), 3);
  const pdfjs = await getPdfjs();
  const pdfDoc = await pdfjs.getDocument({ data: pdfBuffer.slice(0) }).promise;
  const totalPages = pdfDoc.numPages;

  const rectsByPage = new Map();
  for (const ann of redactAnnotations) {
    const targetPages =
      Array.isArray(ann.pageNumbers) && ann.pageNumbers.length > 0
        ? ann.pageNumbers.filter((p) => p >= 1 && p <= totalPages)
        : Array.from({ length: totalPages }, (_, i) => i + 1);
    for (const p of targetPages) {
      if (!rectsByPage.has(p)) rectsByPage.set(p, []);
      rectsByPage.get(p).push(ann);
    }
  }

  const MAX_CANVAS_PIXELS = 16_000_000;
  const results = [];

  try {
    for (const [pageNumber, pageAnnList] of rectsByPage.entries()) {
      const page = await pdfDoc.getPage(pageNumber);
      try {
        const baseVp = page.getViewport({ scale: 1 });
        let scale = 2.0;
        if (baseVp.width * scale * (baseVp.height * scale) > MAX_CANVAS_PIXELS) {
          scale = Math.sqrt(MAX_CANVAS_PIXELS / (baseVp.width * baseVp.height));
        }
        const viewport = page.getViewport({ scale });
        const canvas = new OffscreenCanvas(Math.max(1, Math.round(viewport.width)), Math.max(1, Math.round(viewport.height)));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: ctx, viewport }).promise;

        // Permanently paint solid redaction boxes over the rasterized pixels
        for (const ann of pageAnnList) {
          const rect = computeRedactRect(baseVp.width, baseVp.height, ann);
          const cx = rect.x * scale;
          const cy = (baseVp.height - (rect.y + rect.height)) * scale;
          const cw = rect.width * scale;
          const ch = rect.height * scale;
          ctx.fillStyle = ann.colorHex || '#000000';
          ctx.fillRect(cx, cy, cw, ch);
        }

        const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
        const jpegBytes = await blob.arrayBuffer();
        results.push({ pageNumber, jpegBytes, width: baseVp.width, height: baseVp.height });
      } finally {
        page.cleanup?.();
      }
    }
  } finally {
    await pdfDoc.destroy();
  }

  return results;
}

export async function applyMultipleAnnotationsToPdf(pdfFile, annotations, options = {}) {
  const { imageProcessor = processImageForPdf, signal, onProgress } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');
  if (signal?.aborted) {
    throw AppError.cancellation('Add page numbers operation was cancelled.');
  }
  if (!Array.isArray(annotations) || annotations.length === 0) {
    throw AppError.validation('At least one annotation is required.');
  }
  if (signal?.aborted) {
    throw AppError.cancellation('Edit PDF operation was cancelled.');
  }

  let buffer = await measureAsync('edit-pdf', 'file_read', () => pdfFile.arrayBuffer(), { sizeBytes: pdfFile.size });
  const redactAnnotations = annotations.filter((a) => a.type === 'redact');
  const redactedPages = await rasterizeRedactedPages(buffer, redactAnnotations);

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    const transfer = [buffer];
    for (const rp of redactedPages) {
      transfer.push(rp.jpegBytes);
    }
    const preparedAnnotations = await Promise.all(
      annotations.map(async (ann) => {
        if (ann.type === 'image' && ann.imageFile) {
          const imgData = await imageProcessor(ann.imageFile);
          const buf = imgData.pngBytes.buffer.slice(0);
          transfer.push(buf);
          const { imageFile, ...rest } = ann;
          return { ...rest, imageData: { width: imgData.width, height: imgData.height, pngBytes: buf } };
        }
        const { imageFile, ...rest } = ann;
        return rest;
      })
    );

    const res = await measureAsync('edit-pdf', 'process', () =>
      pool.run(
        'edit-pdf',
        { buffer, annotations: preparedAnnotations, redactedPages },
        { transfer, signal, onProgress: (percent) => onProgress?.({ percent }) }
      )
    );
    buffer = null;
    const outputBlob = new Blob([res.buffer], { type: 'application/pdf' });
    return { blob: outputBlob, pageCount: res.pageCount, sizeBytes: outputBlob.size };
  }

  const { PDFDocument, StandardFonts, degrees, rgb } = await retryImport(() => import('pdf-lib'), 3);
  const pdfDoc = await measureAsync('edit-pdf', 'parse', () => PDFDocument.load(buffer, LOAD_OPTIONS));
  buffer = null;
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  let pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const procToken = perfStart('edit-pdf', 'process');

  // 1. Replace any rasterized redacted pages first (zero surviving text operators)
  const rasterizedPageSet = new Set();
  for (const rp of redactedPages) {
    const idx = rp.pageNumber - 1;
    if (idx < 0 || idx >= pages.length) continue;
    const { width: fallbackW, height: fallbackH } = pages[idx].getSize();
    const pageW = rp.width || fallbackW;
    const pageH = rp.height || fallbackH;
    const embeddedJpg = await pdfDoc.embedJpg(rp.jpegBytes);
    pdfDoc.removePage(idx);
    const freshPage = pdfDoc.insertPage(idx, [pageW, pageH]);
    freshPage.drawImage(embeddedJpg, { x: 0, y: 0, width: pageW, height: pageH });
    rasterizedPageSet.add(rp.pageNumber);
  }
  pages = pdfDoc.getPages();

  // 2. Fallback operator-level redaction for non-rasterized environments (e.g. Node/Vitest)
  if (redactAnnotations.length > 0) {
    const rectsByPage = new Map();
    for (const ann of redactAnnotations) {
      const targetPages = Array.isArray(ann.pageNumbers) && ann.pageNumbers.length > 0
        ? ann.pageNumbers.filter((p) => p >= 1 && p <= totalPages)
        : Array.from({ length: totalPages }, (_, i) => i + 1);
      for (const pageNum of targetPages) {
        if (rasterizedPageSet.has(pageNum)) continue;
        if (!rectsByPage.has(pageNum)) rectsByPage.set(pageNum, []);
        const page = pages[pageNum - 1];
        const { width: pageW, height: pageH } = page.getSize();
        rectsByPage.get(pageNum).push(computeRedactRect(pageW, pageH, ann));
      }
    }
    const { stripPageTextUnderRects } = await retryImport(
      () => import('@/utils/pdf-redaction-stripper.js'),
      3
    );
    for (const [pageNum, rects] of rectsByPage.entries()) {
      const page = pages[pageNum - 1];
      stripPageTextUnderRects(pdfDoc, page, rects);
      for (const rect of rects) {
        page.drawRectangle({
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          color: rgb(0, 0, 0),
        });
      }
    }
  }

  for (const ann of annotations) {
    const {
      type = 'text', text = '', imageFile = null, fontSize = 16, colorHex = '#000000',
      opacity = 1.0, xPercent = 50, yPercent = 50, scale = 0.25, rotation = 0, pageNumbers = null,
    } = ann;
    if (type === 'redact') continue;

    const targetPages = Array.isArray(pageNumbers) && pageNumbers.length > 0
      ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
      : Array.from({ length: totalPages }, (_, i) => i + 1);

    if (type === 'image' && imageFile) {
      const { width: imgW, height: imgH, pngBytes } = await imageProcessor(imageFile);
      const embeddedImage = await pdfDoc.embedPng(pngBytes);
      for (const pageNum of targetPages) {
        const page = pages[pageNum - 1];
        const { width: pageW, height: pageH } = page.getSize();
        const targetWidth = pageW * Math.max(0.05, Math.min(0.9, scale));
        const targetHeight = targetWidth * (imgH / imgW);
        const x = (pageW * Math.max(0, Math.min(100, xPercent))) / 100 - targetWidth / 2;
        const y = (pageH * Math.max(0, Math.min(100, yPercent))) / 100 - targetHeight / 2;
        page.drawImage(embeddedImage, {
          x, y, width: targetWidth, height: targetHeight,
          opacity: Math.max(0.05, Math.min(1.0, opacity)),
          rotate: degrees(Number(rotation) || 0),
        });
      }
    } else if (type === 'text' && text && text.trim()) {
      const cleanText = text.trim();
      const textWidth = font.widthOfTextAtSize(cleanText, fontSize);
      const textHeight = font.heightAtSize(fontSize);
      const color = hexToRgb(colorHex);
      for (const pageNum of targetPages) {
        const page = pages[pageNum - 1];
        const { width: pageW, height: pageH } = page.getSize();
        const x = (pageW * Math.max(0, Math.min(100, xPercent))) / 100 - textWidth / 2;
        const y = (pageH * Math.max(0, Math.min(100, yPercent))) / 100 - textHeight / 2;
        page.drawText(cleanText, {
          x, y, size: fontSize, font, color,
          opacity: Math.max(0.05, Math.min(1.0, opacity)),
          rotate: degrees(Number(rotation) || 0),
        });
      }
    }
  }
  perfEnd(procToken, { annotationCount: annotations.length });

  const outputBytes = await measureAsync('edit-pdf', 'save', () => pdfDoc.save(SAVE_OPTIONS));
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });
  return { blob: outputBlob, pageCount: totalPages, sizeBytes: outputBlob.size };
}

export async function addPageNumbers(pdfFile, options = {}) {
  const {
    position = 'bottom-center', startNumber = 1, numberingOffset = 0, format = 'number',
    prefix = '', suffix = '', excludePages = [], pageNumbers, margin = 24, fontSize = 10,
    colorHex = '#475569', signal, onProgress,
  } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');
  if (signal?.aborted) {
    throw AppError.cancellation('Add page numbers operation was cancelled.');
  }

  let buffer = await measureAsync('add-page-numbers', 'file_read', () => pdfFile.arrayBuffer(), { sizeBytes: pdfFile.size });

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    const res = await measureAsync('add-page-numbers', 'process', () =>
      pool.run(
        'add-page-numbers',
        { buffer, options: { position, startNumber, numberingOffset, format, prefix, suffix, excludePages, pageNumbers, margin, fontSize, colorHex } },
        { transfer: [buffer], signal, onProgress: (percent) => onProgress?.({ percent }) }
      )
    );
    buffer = null;
    const outputBlob = new Blob([res.buffer], { type: 'application/pdf' });
    return { blob: outputBlob, pageCount: res.pageCount, sizeBytes: outputBlob.size };
  }

  const { PDFDocument, StandardFonts } = await retryImport(() => import('pdf-lib'), 3);
  const pdfDoc = await measureAsync('add-page-numbers', 'parse', () => PDFDocument.load(buffer, LOAD_OPTIONS));
  buffer = null;
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const color = hexToRgb(colorHex);

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const procToken = perfStart('add-page-numbers', 'process');
  const targetPageSet = new Set(
    Array.isArray(pageNumbers) && pageNumbers.length > 0
      ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
      : Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => !excludePages.includes(p))
  );

  const activeCount = targetPageSet.size;
  let currentCountIndex = 0;

  for (let i = 0; i < totalPages; i++) {
    const pageNum = i + 1;
    if (!targetPageSet.has(pageNum)) continue;
    const calculatedNum = Number(startNumber) + currentCountIndex + Number(numberingOffset);
    currentCountIndex++;
    const page = pages[i];
    const box = typeof page.getCropBox === 'function' ? page.getCropBox() : { x: 0, y: 0, ...page.getSize() };
    const { x: boxX, y: boxY, width, height } = box;
    let coreText = `${calculatedNum}`;
    if (format === 'page-n') coreText = `Page ${calculatedNum}`;
    else if (format === 'n-of-total') coreText = `Page ${calculatedNum} of ${activeCount}`;
    const label = `${prefix}${coreText}${suffix}`;
    try {
      font.encodeText(label);
    } catch {
      throw AppError.validation('Page number prefix/suffix contains unsupported non-Latin characters for standard PDF fonts.');
    }
    const textWidth = font.widthOfTextAtSize(label, fontSize);
    const textHeight = font.heightAtSize(fontSize);
    const m = Math.max(8, Math.min(72, Number(margin)));
    let x = boxX + (width - textWidth) / 2;
    let y = boxY + m;
    if (position === 'bottom-left') { x = boxX + m; y = boxY + m; }
    else if (position === 'bottom-right') { x = boxX + width - textWidth - m; y = boxY + m; }
    else if (position === 'top-center') { x = boxX + (width - textWidth) / 2; y = boxY + height - m - textHeight; }
    else if (position === 'top-left') { x = boxX + m; y = boxY + height - m - textHeight; }
    else if (position === 'top-right') { x = boxX + width - textWidth - m; y = boxY + height - m - textHeight; }
    x = Math.max(boxX + m, Math.min(boxX + width - textWidth - m, x));
    y = Math.max(boxY + m, Math.min(boxY + height - textHeight - m, y));
    page.drawText(label, { x, y, size: fontSize, font, color });
  }
  perfEnd(procToken, { pageCount: activeCount });

  const outputBytes = await measureAsync('add-page-numbers', 'save', () => pdfDoc.save(SAVE_OPTIONS));
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });
  return { blob: outputBlob, pageCount: totalPages, sizeBytes: outputBlob.size };
}

export async function addWatermark(pdfFile, options = {}) {
  const {
    type = 'text', watermarkText, watermarkImage, fontSize = 48, rotationDegrees = 45,
    opacity = 0.25, colorHex = '#64748b', position = 'center', pageNumbers,
    imageProcessor = processImageForPdf, signal, onProgress,
  } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');
  if (signal?.aborted) {
    throw AppError.cancellation('Add page numbers operation was cancelled.');
  }
  if ((type === 'image' || watermarkImage) && !watermarkImage) {
    throw AppError.validation('Watermark image file is required.');
  }
  if (type !== 'image' && !watermarkImage && (!watermarkText || typeof watermarkText !== 'string' || !watermarkText.trim())) {
    throw AppError.validation('Please enter watermark text.');
  }
  if (signal?.aborted) {
    throw AppError.cancellation('Add watermark operation was cancelled.');
  }

  let buffer = await measureAsync('add-watermark', 'file_read', () => pdfFile.arrayBuffer(), { sizeBytes: pdfFile.size });

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    const transfer = [buffer];
    let imageData = null;
    if (type === 'image' || watermarkImage) {
      const processed = await imageProcessor(watermarkImage);
      const buf = processed.pngBytes.buffer.slice(0);
      transfer.push(buf);
      imageData = { width: processed.width, height: processed.height, pngBytes: buf };
    }
    const res = await measureAsync('add-watermark', 'process', () =>
      pool.run(
        'add-watermark',
        { buffer, imageData, options: { type, watermarkText, fontSize, rotationDegrees, opacity, colorHex, position, pageNumbers } },
        { transfer, signal, onProgress: (percent) => onProgress?.({ percent }) }
      )
    );
    buffer = null;
    const outputBlob = new Blob([res.buffer], { type: 'application/pdf' });
    return { blob: outputBlob, pageCount: res.pageCount, sizeBytes: outputBlob.size };
  }

  const { PDFDocument, StandardFonts, degrees } = await retryImport(() => import('pdf-lib'), 3);
  const pdfDoc = await measureAsync('add-watermark', 'parse', () => PDFDocument.load(buffer, LOAD_OPTIONS));
  buffer = null;

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;
  const procToken = perfStart('add-watermark', 'process');
  const targetPages = Array.isArray(pageNumbers) && pageNumbers.length > 0
    ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
    : Array.from({ length: totalPages }, (_, i) => i + 1);
  const cleanOpacity = Math.max(0.05, Math.min(1.0, Number(opacity)));
  const rotAngle = Number(rotationDegrees) || 0;

  if (type === 'image' || watermarkImage) {
    const { width: imgW, height: imgH, pngBytes } = await imageProcessor(watermarkImage);
    const embeddedImage = await pdfDoc.embedPng(pngBytes);
    for (const pageNum of targetPages) {
      const page = pages[pageNum - 1];
      const { width, height } = page.getSize();
      const targetW = width * 0.45;
      const targetH = targetW * (imgH / imgW);
      const centerX = width / 2;
      const centerY = position === 'top' ? height * 0.75 : position === 'bottom' ? height * 0.25 : height / 2;
      page.drawImage(embeddedImage, {
        x: centerX - targetW / 2, y: centerY - targetH / 2,
        width: targetW, height: targetH, opacity: cleanOpacity, rotate: degrees(rotAngle),
      });
    }
  } else {
    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const color = hexToRgb(colorHex);
    const cleanText = watermarkText.trim();
    try {
      font.encodeText(cleanText);
    } catch {
      throw AppError.validation('Watermark text contains unsupported non-Latin characters for standard PDF fonts.');
    }
    const textWidth = font.widthOfTextAtSize(cleanText, fontSize);
    const textHeight = font.heightAtSize(fontSize);
    for (const pageNum of targetPages) {
      const page = pages[pageNum - 1];
      const { width, height } = page.getSize();
      const centerX = width / 2;
      const centerY = position === 'top' ? height * 0.75 : position === 'bottom' ? height * 0.25 : height / 2;
      page.drawText(cleanText, {
        x: centerX - textWidth / 2, y: centerY - textHeight / 2,
        size: fontSize, font, color, opacity: cleanOpacity, rotate: degrees(rotAngle),
      });
    }
  }
  perfEnd(procToken, { pageCount: targetPages.length });

  const outputBytes = await measureAsync('add-watermark', 'save', () => pdfDoc.save(SAVE_OPTIONS));
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });
  return { blob: outputBlob, pageCount: totalPages, sizeBytes: outputBlob.size };
}
