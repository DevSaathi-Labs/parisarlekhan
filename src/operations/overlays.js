/**
 * @fileoverview Pure browser-side PDF overlay operations using pdf-lib:
 * - Text overlay (new text content placed on designated pages)
 * - Image overlay (PNG/JPEG placed with proportional scaling)
 * - Page numbers (formatted numbering with start offset, custom placement, and excluded pages)
 * - Watermark (semi-transparent text or image with angle rotation)
 *
 * IMPORTANT:
 * These operations strictly append new content on top of existing pages without mutating
 * or rasterizing underlying page content or claiming to edit embedded original text.
 */

import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';
import { processImageForPdf } from '@/operations/images-to-pdf.js';

/**
 * Standard standard RGB colors for overlay annotations.
 */
export const OVERLAY_COLORS = Object.freeze({
  black: rgb(0, 0, 0),
  charcoal: rgb(0.2, 0.2, 0.2),
  gray: rgb(0.5, 0.5, 0.5),
  blue: rgb(0.01, 0.45, 0.8),
  red: rgb(0.85, 0.15, 0.15),
  green: rgb(0.1, 0.6, 0.2),
});

/**
 * Parses a hex color string (e.g. #0284c7) into pdf-lib RGB values.
 * @param {string} hex
 * @returns {import('pdf-lib').RGB}
 */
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

  return rgb(isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b);
}

/**
 * Adds custom text overlays to designated PDF pages.
 *
 * @param {File} pdfFile - Source PDF.
 * @param {Object} options
 * @param {string} options.text - Text content to render.
 * @param {number} [options.fontSize=14] - Font size in points.
 * @param {string} [options.colorHex='#000000'] - Text color.
 * @param {number} [options.opacity=1.0] - Opacity (0.1 to 1.0).
 * @param {number} [options.xPercent=50] - Horizontal position percentage (0 = left, 100 = right).
 * @param {number} [options.yPercent=50] - Vertical position percentage (0 = bottom, 100 = top).
 * @param {'left' | 'center' | 'right'} [options.alignment='center']
 * @param {number[]} [options.pageNumbers] - 1-based page numbers (omitted means all pages).
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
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
  } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');
  if (!text || typeof text !== 'string' || !text.trim()) {
    throw AppError.validation('Please enter text to overlay.');
  }

  const buffer = await pdfFile.arrayBuffer();
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const targetPages = Array.isArray(pageNumbers) && pageNumbers.length > 0
    ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
    : Array.from({ length: totalPages }, (_, i) => i + 1);

  const cleanText = text.trim();
  const textWidth = font.widthOfTextAtSize(cleanText, fontSize);
  const textHeight = font.heightAtSize(fontSize);
  const color = hexToRgb(colorHex);

  for (const pageNum of targetPages) {
    const page = pages[pageNum - 1];
    const { width, height } = page.getSize();

    // Calculate base position from percentage
    let x = (width * Math.max(0, Math.min(100, xPercent))) / 100;
    let y = (height * Math.max(0, Math.min(100, yPercent))) / 100;

    // Adjust for horizontal alignment
    if (alignment === 'center') {
      x -= textWidth / 2;
    } else if (alignment === 'right') {
      x -= textWidth;
    }

    // Adjust for vertical baseline so anchor is centered/predictable
    y -= textHeight / 2;

    // Prevent text from clipping silently outside boundaries
    x = Math.max(10, Math.min(width - textWidth - 10, x));
    y = Math.max(10, Math.min(height - textHeight - 10, y));

    page.drawText(cleanText, {
      x,
      y,
      size: fontSize,
      font,
      color,
      opacity: Math.max(0.05, Math.min(1.0, opacity)),
    });
  }

  const outputBytes = await pdfDoc.save();
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob: outputBlob,
    pageCount: totalPages,
    sizeBytes: outputBlob.size,
  };
}

/**
 * Adds an image overlay (PNG/JPEG) onto designated PDF pages with proportional scaling.
 *
 * @param {File} pdfFile - Source PDF.
 * @param {File} imageFile - Overlay image file.
 * @param {Object} options
 * @param {number} [options.scale=0.3] - Image scale relative to page width (0.1 to 1.0).
 * @param {number} [options.opacity=1.0] - Opacity (0.1 to 1.0).
 * @param {number} [options.xPercent=50] - Horizontal center percentage.
 * @param {number} [options.yPercent=50] - Vertical center percentage.
 * @param {number[]} [options.pageNumbers] - Target 1-based page numbers.
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function addImageOverlay(pdfFile, imageFile, options = {}) {
  const {
    scale = 0.3,
    opacity = 1.0,
    xPercent = 50,
    yPercent = 50,
    pageNumbers,
  } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');
  if (!imageFile) throw AppError.validation('Overlay image file is required.');

  const buffer = await pdfFile.arrayBuffer();
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });

  // Process image with transparency flattening
  const { width: imgW, height: imgH, pngBytes } = await processImageForPdf(imageFile);
  const embeddedImage = await pdfDoc.embedPng(pngBytes);

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const targetPages = Array.isArray(pageNumbers) && pageNumbers.length > 0
    ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
    : Array.from({ length: totalPages }, (_, i) => i + 1);

  for (const pageNum of targetPages) {
    const page = pages[pageNum - 1];
    const { width: pageW, height: pageH } = page.getSize();

    // Scale proportionally relative to page width
    const targetWidth = pageW * Math.max(0.05, Math.min(0.9, scale));
    const aspectRatio = imgH / imgW;
    const targetHeight = targetWidth * aspectRatio;

    let x = (pageW * Math.max(0, Math.min(100, xPercent))) / 100 - targetWidth / 2;
    let y = (pageH * Math.max(0, Math.min(100, yPercent))) / 100 - targetHeight / 2;

    x = Math.max(5, Math.min(pageW - targetWidth - 5, x));
    y = Math.max(5, Math.min(pageH - targetHeight - 5, y));

    page.drawImage(embeddedImage, {
      x,
      y,
      width: targetWidth,
      height: targetHeight,
      opacity: Math.max(0.05, Math.min(1.0, opacity)),
    });
  }

  const outputBytes = await pdfDoc.save();
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob: outputBlob,
    pageCount: totalPages,
    sizeBytes: outputBlob.size,
  };
}

/**
 * Adds sequential page numbers to PDF documents.
 *
 * @param {File} pdfFile - Source PDF.
 * @param {Object} options
 * @param {'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right' | 'top-left'} [options.position='bottom-center']
 * @param {number} [options.startNumber=1] - Initial number count.
 * @param {'number' | 'page-n' | 'n-of-total'} [options.format='number'] - Formatting template.
 * @param {number[]} [options.excludePages=[]] - 1-based page numbers to skip.
 * @param {number} [options.fontSize=10]
 * @param {string} [options.colorHex='#475569']
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function addPageNumbers(pdfFile, options = {}) {
  const {
    position = 'bottom-center',
    startNumber = 1,
    format = 'number',
    excludePages = [],
    fontSize = 10,
    colorHex = '#475569',
  } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');

  const buffer = await pdfFile.arrayBuffer();
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const color = hexToRgb(colorHex);

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;
  const excludedSet = new Set(excludePages);

  // Count active pages to calculate total when using 'n-of-total'
  const activeCount = pages.filter((_, idx) => !excludedSet.has(idx + 1)).length;

  let currentNum = startNumber;

  for (let i = 0; i < totalPages; i++) {
    const pageNum = i + 1;
    if (excludedSet.has(pageNum)) {
      continue;
    }

    const page = pages[i];
    const { width, height } = page.getSize();

    let label = `${currentNum}`;
    if (format === 'page-n') {
      label = `Page ${currentNum}`;
    } else if (format === 'n-of-total') {
      label = `Page ${currentNum} of ${activeCount}`;
    }

    const textWidth = font.widthOfTextAtSize(label, fontSize);
    const margin = 24;

    let x = (width - textWidth) / 2;
    let y = margin;

    if (position === 'bottom-left') {
      x = margin;
      y = margin;
    } else if (position === 'bottom-right') {
      x = width - textWidth - margin;
      y = margin;
    } else if (position === 'top-center') {
      x = (width - textWidth) / 2;
      y = height - margin - fontSize;
    } else if (position === 'top-left') {
      x = margin;
      y = height - margin - fontSize;
    } else if (position === 'top-right') {
      x = width - textWidth - margin;
      y = height - margin - fontSize;
    }

    page.drawText(label, {
      x,
      y,
      size: fontSize,
      font,
      color,
    });

    currentNum++;
  }

  const outputBytes = await pdfDoc.save();
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob: outputBlob,
    pageCount: totalPages,
    sizeBytes: outputBlob.size,
  };
}

/**
 * Applies a diagonal or centered watermark across designated pages.
 *
 * @param {File} pdfFile - Source PDF.
 * @param {Object} options
 * @param {string} options.watermarkText - Watermark string.
 * @param {number} [options.fontSize=48] - Font size.
 * @param {number} [options.rotationDegrees=45] - Angle in degrees (e.g. 45 or 0).
 * @param {number} [options.opacity=0.25] - Subtle transparency.
 * @param {string} [options.colorHex='#64748b']
 * @param {number[]} [options.pageNumbers]
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function addWatermark(pdfFile, options = {}) {
  const {
    watermarkText,
    fontSize = 48,
    rotationDegrees = 45,
    opacity = 0.25,
    colorHex = '#64748b',
    pageNumbers,
  } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');
  if (!watermarkText || typeof watermarkText !== 'string' || !watermarkText.trim()) {
    throw AppError.validation('Please enter watermark text.');
  }

  const buffer = await pdfFile.arrayBuffer();
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const color = hexToRgb(colorHex);

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const targetPages = Array.isArray(pageNumbers) && pageNumbers.length > 0
    ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
    : Array.from({ length: totalPages }, (_, i) => i + 1);

  const cleanText = watermarkText.trim();
  const textWidth = font.widthOfTextAtSize(cleanText, fontSize);
  const textHeight = font.heightAtSize(fontSize);

  for (const pageNum of targetPages) {
    const page = pages[pageNum - 1];
    const { width, height } = page.getSize();

    // Center watermark on page
    const centerX = width / 2;
    const centerY = height / 2;

    page.drawText(cleanText, {
      x: centerX - textWidth / 2,
      y: centerY - textHeight / 2,
      size: fontSize,
      font,
      color,
      opacity: Math.max(0.05, Math.min(0.8, opacity)),
      rotate: degrees(rotationDegrees),
    });
  }

  const outputBytes = await pdfDoc.save();
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob: outputBlob,
    pageCount: totalPages,
    sizeBytes: outputBlob.size,
  };
}
