/**
 * @fileoverview Pure browser-side PDF overlay and annotation operations using pdf-lib:
 * - Text overlay & multiple annotations (stamps, labels, headers)
 * - Image overlay (PNG/JPEG placed with proportional scaling and rotation)
 * - Page numbers (formatted numbering with start offset, margin adjustment, prefix/suffix, position, and page ranges)
 * - Watermark (semi-transparent text or image with angle rotation and placement)
 *
 * IMPORTANT & DISCLOSED LIMITATION:
 * These operations strictly append new content on top of existing pages without mutating
 * or rasterizing underlying page content or claiming to edit embedded original text.
 */

import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';
import { processImageForPdf } from '@/operations/images-to-pdf.js';

/**
 * Standard RGB colors for overlay annotations.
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
 * @param {number} [options.rotation=0] - Rotation angle in degrees.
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
    rotation = 0,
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

    let x = (width * Math.max(0, Math.min(100, xPercent))) / 100;
    let y = (height * Math.max(0, Math.min(100, yPercent))) / 100;

    if (alignment === 'center') {
      x -= textWidth / 2;
    } else if (alignment === 'right') {
      x -= textWidth;
    }

    y -= textHeight / 2;

    x = Math.max(5, Math.min(width - textWidth - 5, x));
    y = Math.max(5, Math.min(height - textHeight - 5, y));

    page.drawText(cleanText, {
      x,
      y,
      size: fontSize,
      font,
      color,
      opacity: Math.max(0.05, Math.min(1.0, opacity)),
      rotate: degrees(Number(rotation) || 0),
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
 * @param {number} [options.rotation=0] - Rotation angle in degrees.
 * @param {number[]} [options.pageNumbers] - Target 1-based page numbers.
 * @param {Function} [options.imageProcessor=processImageForPdf]
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function addImageOverlay(pdfFile, imageFile, options = {}) {
  const {
    scale = 0.3,
    opacity = 1.0,
    xPercent = 50,
    yPercent = 50,
    rotation = 0,
    pageNumbers,
    imageProcessor = processImageForPdf,
  } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');
  if (!imageFile) throw AppError.validation('Overlay image file is required.');

  const buffer = await pdfFile.arrayBuffer();
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });

  const { width: imgW, height: imgH, pngBytes } = await imageProcessor(imageFile);
  const embeddedImage = await pdfDoc.embedPng(pngBytes);

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const targetPages = Array.isArray(pageNumbers) && pageNumbers.length > 0
    ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
    : Array.from({ length: totalPages }, (_, i) => i + 1);

  for (const pageNum of targetPages) {
    const page = pages[pageNum - 1];
    const { width: pageW, height: pageH } = page.getSize();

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
      rotate: degrees(Number(rotation) || 0),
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
 * Applies multiple mixed annotations (text labels, stamps, images) to designated PDF pages.
 *
 * @param {File} pdfFile - Source PDF.
 * @param {Array<Object>} annotations - List of annotation objects.
 * @param {Object} [options={}]
 * @param {Function} [options.imageProcessor=processImageForPdf]
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function applyMultipleAnnotationsToPdf(pdfFile, annotations, options = {}) {
  const { imageProcessor = processImageForPdf } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');
  if (!Array.isArray(annotations) || annotations.length === 0) {
    throw AppError.validation('At least one annotation is required.');
  }

  const buffer = await pdfFile.arrayBuffer();
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  for (const ann of annotations) {
    const {
      type = 'text',
      text = '',
      imageFile = null,
      fontSize = 16,
      colorHex = '#000000',
      opacity = 1.0,
      xPercent = 50,
      yPercent = 50,
      scale = 0.25,
      rotation = 0,
      pageNumbers = null,
    } = ann;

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
          x,
          y,
          width: targetWidth,
          height: targetHeight,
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
          x,
          y,
          size: fontSize,
          font,
          color,
          opacity: Math.max(0.05, Math.min(1.0, opacity)),
          rotate: degrees(Number(rotation) || 0),
        });
      }
    }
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
 * Adds sequential page numbers to PDF documents with configurable starting offset,
 * margins, positions, prefixes/suffixes, and page selection.
 *
 * @param {File} pdfFile - Source PDF.
 * @param {Object} options
 * @param {'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right' | 'top-left'} [options.position='bottom-center']
 * @param {number} [options.startNumber=1] - Initial number count.
 * @param {number} [options.numberingOffset=0] - Numerical offset added to numbering sequence.
 * @param {'number' | 'page-n' | 'n-of-total'} [options.format='number'] - Formatting template.
 * @param {string} [options.prefix=''] - Optional prefix (e.g. "Doc A - ").
 * @param {string} [options.suffix=''] - Optional suffix (e.g. " [Final]").
 * @param {number[]} [options.excludePages=[]] - 1-based page numbers to skip.
 * @param {number[]} [options.pageNumbers] - 1-based page numbers to apply numbers to (if provided, overrides excludePages).
 * @param {number} [options.margin=24] - Margin in points from page edges.
 * @param {number} [options.fontSize=10]
 * @param {string} [options.colorHex='#475569']
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function addPageNumbers(pdfFile, options = {}) {
  const {
    position = 'bottom-center',
    startNumber = 1,
    numberingOffset = 0,
    format = 'number',
    prefix = '',
    suffix = '',
    excludePages = [],
    pageNumbers,
    margin = 24,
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

  const targetPageSet = new Set(
    Array.isArray(pageNumbers) && pageNumbers.length > 0
      ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
      : Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => !excludePages.includes(p))
  );

  const activeCount = targetPageSet.size;
  let currentCountIndex = 0;

  for (let i = 0; i < totalPages; i++) {
    const pageNum = i + 1;
    if (!targetPageSet.has(pageNum)) {
      continue;
    }

    const calculatedNum = Number(startNumber) + currentCountIndex + Number(numberingOffset);
    currentCountIndex++;

    const page = pages[i];
    const { width, height } = page.getSize();

    let coreText = `${calculatedNum}`;
    if (format === 'page-n') {
      coreText = `Page ${calculatedNum}`;
    } else if (format === 'n-of-total') {
      coreText = `Page ${calculatedNum} of ${activeCount}`;
    }

    const label = `${prefix}${coreText}${suffix}`;
    const textWidth = font.widthOfTextAtSize(label, fontSize);
    const textHeight = font.heightAtSize(fontSize);
    const m = Math.max(8, Math.min(72, Number(margin)));

    let x = (width - textWidth) / 2;
    let y = m;

    if (position === 'bottom-left') {
      x = m;
      y = m;
    } else if (position === 'bottom-right') {
      x = width - textWidth - m;
      y = m;
    } else if (position === 'top-center') {
      x = (width - textWidth) / 2;
      y = height - m - textHeight;
    } else if (position === 'top-left') {
      x = m;
      y = height - m - textHeight;
    } else if (position === 'top-right') {
      x = width - textWidth - m;
      y = height - m - textHeight;
    }

    x = Math.max(m, Math.min(width - textWidth - m, x));
    y = Math.max(m, Math.min(height - textHeight - m, y));

    page.drawText(label, {
      x,
      y,
      size: fontSize,
      font,
      color,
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
 * Applies a diagonal, centered, or custom watermark (Text or Image) across designated pages.
 *
 * @param {File} pdfFile - Source PDF.
 * @param {Object} options
 * @param {'text' | 'image'} [options.type='text'] - Watermark type.
 * @param {string} [options.watermarkText] - Watermark string (for type='text').
 * @param {File} [options.watermarkImage] - Image file (for type='image').
 * @param {number} [options.fontSize=48] - Font size.
 * @param {number} [options.rotationDegrees=45] - Angle in degrees (e.g. 45, 0, 90).
 * @param {number} [options.opacity=0.25] - Subtle transparency.
 * @param {string} [options.colorHex='#64748b']
 * @param {'center' | 'top' | 'bottom'} [options.position='center']
 * @param {number[]} [options.pageNumbers]
 * @param {Function} [options.imageProcessor=processImageForPdf]
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function addWatermark(pdfFile, options = {}) {
  const {
    type = 'text',
    watermarkText,
    watermarkImage,
    fontSize = 48,
    rotationDegrees = 45,
    opacity = 0.25,
    colorHex = '#64748b',
    position = 'center',
    pageNumbers,
    imageProcessor = processImageForPdf,
  } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');

  const buffer = await pdfFile.arrayBuffer();
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const targetPages = Array.isArray(pageNumbers) && pageNumbers.length > 0
    ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
    : Array.from({ length: totalPages }, (_, i) => i + 1);

  const cleanOpacity = Math.max(0.05, Math.min(1.0, Number(opacity)));
  const rotAngle = Number(rotationDegrees) || 0;

  if (type === 'image' || watermarkImage) {
    if (!watermarkImage) {
      throw AppError.validation('Watermark image file is required.');
    }

    const { width: imgW, height: imgH, pngBytes } = await imageProcessor(watermarkImage);
    const embeddedImage = await pdfDoc.embedPng(pngBytes);

    for (const pageNum of targetPages) {
      const page = pages[pageNum - 1];
      const { width, height } = page.getSize();

      const scale = 0.45;
      const targetW = width * scale;
      const targetH = targetW * (imgH / imgW);

      let centerX = width / 2;
      let centerY = height / 2;

      if (position === 'top') {
        centerY = height * 0.75;
      } else if (position === 'bottom') {
        centerY = height * 0.25;
      }

      page.drawImage(embeddedImage, {
        x: centerX - targetW / 2,
        y: centerY - targetH / 2,
        width: targetW,
        height: targetH,
        opacity: cleanOpacity,
        rotate: degrees(rotAngle),
      });
    }
  } else {
    if (!watermarkText || typeof watermarkText !== 'string' || !watermarkText.trim()) {
      throw AppError.validation('Please enter watermark text.');
    }

    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const color = hexToRgb(colorHex);
    const cleanText = watermarkText.trim();
    const textWidth = font.widthOfTextAtSize(cleanText, fontSize);
    const textHeight = font.heightAtSize(fontSize);

    for (const pageNum of targetPages) {
      const page = pages[pageNum - 1];
      const { width, height } = page.getSize();

      let centerX = width / 2;
      let centerY = height / 2;

      if (position === 'top') {
        centerY = height * 0.75;
      } else if (position === 'bottom') {
        centerY = height * 0.25;
      }

      page.drawText(cleanText, {
        x: centerX - textWidth / 2,
        y: centerY - textHeight / 2,
        size: fontSize,
        font,
        color,
        opacity: cleanOpacity,
        rotate: degrees(rotAngle),
      });
    }
  }

  const outputBytes = await pdfDoc.save();
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob: outputBlob,
    pageCount: totalPages,
    sizeBytes: outputBlob.size,
  };
}
