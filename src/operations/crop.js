/**
 * @fileoverview Pure browser-side PDF Crop operation using pdf-lib.
 * Adjusts the PDF /CropBox viewport for designated pages.
 *
 * IMPORTANT & DISCLOSED LIMITATION:
 * Modifying the PDF CropBox changes the visual display and printing boundaries.
 * In accordance with the PDF specification (ISO 32000-1), content outside
 * the crop box is visually hidden in compliant PDF viewers, but remains present
 * in the PDF data stream. This does NOT permanently delete or securely redact
 * underlying vector text or image data.
 */

import { PDFDocument } from 'pdf-lib';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';

/**
 * Converts screen/preview coordinates (top-left origin) to PDF coordinates (bottom-left origin).
 *
 * @param {Object} previewCrop - Crop rectangle in preview coordinates.
 * @param {number} previewCrop.x - Distance from left in preview px.
 * @param {number} previewCrop.y - Distance from top in preview px.
 * @param {number} previewCrop.width - Width in preview px.
 * @param {number} previewCrop.height - Height in preview px.
 * @param {Object} dimensions
 * @param {number} dimensions.previewWidth - Total rendered preview width in px.
 * @param {number} dimensions.previewHeight - Total rendered preview height in px.
 * @param {number} dimensions.pdfWidth - Physical PDF page width in points.
 * @param {number} dimensions.pdfHeight - Physical PDF page height in points.
 * @returns {{ x: number, y: number, width: number, height: number }} PDF coordinates.
 */
export function mapPreviewToPdfCoordinates(previewCrop, dimensions) {
  const { previewWidth, previewHeight, pdfWidth, pdfHeight } = dimensions;

  if (!previewWidth || !previewHeight || !pdfWidth || !pdfHeight) {
    throw AppError.validation('Invalid dimensions provided for coordinate mapping.');
  }

  const scaleX = pdfWidth / previewWidth;
  const scaleY = pdfHeight / previewHeight;

  // Convert width and height to PDF points
  const targetW = previewCrop.width * scaleX;
  const targetH = previewCrop.height * scaleY;

  // Convert X and Y: Screen top-left to PDF bottom-left
  const targetX = previewCrop.x * scaleX;
  const targetY = pdfHeight - (previewCrop.y + previewCrop.height) * scaleY;

  // Clamping to ensure valid non-zero bounding box within page
  const clampedX = Math.max(0, Math.min(pdfWidth - 5, targetX));
  const clampedY = Math.max(0, Math.min(pdfHeight - 5, targetY));
  const clampedW = Math.max(5, Math.min(pdfWidth - clampedX, targetW));
  const clampedH = Math.max(5, Math.min(pdfHeight - clampedY, targetH));

  return {
    x: clampedX,
    y: clampedY,
    width: clampedW,
    height: clampedH,
  };
}

/**
 * Crops PDF pages by adjusting /CropBox boundaries.
 *
 * @param {File} file - Source PDF file.
 * @param {Object} options
 * @param {'all' | 'current' | 'custom'} [options.targetScope='all'] - Scope of pages.
 * @param {number[]} [options.selectedPages=[]] - 1-based page numbers when targetScope is 'custom' or 'current'.
 * @param {{ x: number, y: number, width: number, height: number }} [options.cropBox] - PDF coordinates.
 * @param {Record<number, { x: number, y: number, width: number, height: number }>} [options.perPageCrops]
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function cropPdfPages(file, options = {}) {
  const {
    targetScope = 'all',
    selectedPages = [],
    cropBox,
    perPageCrops,
  } = options;

  if (!file) throw AppError.validation('Source PDF file is required.');

  if (!cropBox && !perPageCrops) {
    throw AppError.validation('Please specify crop boundaries.');
  }

  logger.debug('crop', 'Cropping PDF pages', { targetScope, hasPerPage: Boolean(perPageCrops) });

  const buffer = await file.arrayBuffer();
  let pdfDoc;
  try {
    pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
  } catch (err) {
    const msg = (err && err.message) || '';
    if (msg.includes('encrypt') || msg.includes('password')) {
      throw AppError.unsupported('Password-protected PDFs cannot be cropped.');
    }
    throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
  }

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const targetPageSet = new Set(
    targetScope === 'all'
      ? Array.from({ length: totalPages }, (_, i) => i + 1)
      : selectedPages
  );

  if (targetPageSet.size === 0) {
    throw AppError.validation('Select at least one page to apply crop.');
  }

  for (let i = 0; i < totalPages; i++) {
    const pageNum = i + 1;
    if (!targetPageSet.has(pageNum)) continue;

    const page = pages[i];
    const { width: pWidth, height: pHeight } = page.getSize();

    const box = perPageCrops?.[pageNum] || cropBox;
    if (!box) continue;

    const safeX = Math.max(0, Math.min(pWidth - 5, box.x));
    const safeY = Math.max(0, Math.min(pHeight - 5, box.y));
    const safeW = Math.max(5, Math.min(pWidth - safeX, box.width));
    const safeH = Math.max(5, Math.min(pHeight - safeY, box.height));

    page.setCropBox(safeX, safeY, safeW, safeH);
  }

  const outputBytes = await pdfDoc.save();
  const outputBlob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob: outputBlob,
    pageCount: totalPages,
    sizeBytes: outputBlob.size,
  };
}
