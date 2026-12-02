/**
 * @fileoverview Pure browser-side PDF to Images converter.
 * Uses PDF.js to render pages onto off-screen canvases in a controlled, sequential manner.
 * Supports PNG and JPEG formats, explicit quality settings, individual image downloads,
 * and ZIP archiving via JSZip for batch downloads.
 */

import { getPdfjs } from '@/utils/pdf-loader.js';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';
import { sanitizeFilename } from '@/utils/download-helper.js';
import { createBudgetedZip } from '@/utils/zip-budget.js';

/**
 * Renders a specific PDF page to an image Blob.
 *
 * @param {any} page - PDF.js page object.
 * @param {Object} options
 * @param {'png' | 'jpeg'} options.format
 * @param {number} options.scale - Zoom multiplier (e.g. 1.5, 2.0).
 * @param {number} [options.quality=0.85] - JPEG quality between 0.1 and 1.0.
 * @returns {Promise<Blob>}
 */
export async function renderPageToImageBlob(page, options) {
  const { format = 'png', scale = 1.5, quality = 0.85 } = options;

  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;

  const context = canvas.getContext('2d');

  // Fill with white background first for JPEG or transparent page safety
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);

  const renderTask = page.render({
    canvasContext: context,
    viewport,
  });

  await renderTask.promise;

  const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const encoderQuality = format === 'jpeg' ? quality : undefined;

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        // Explicitly release canvas memory
        canvas.width = 0;
        canvas.height = 0;

        if (!blob) {
          return reject(AppError.processing('Failed to export canvas to image blob.'));
        }
        resolve(blob);
      },
      mimeType,
      encoderQuality
    );
  });
}

/**
 * Converts selected pages of a PDF document into an array of image files and an optional ZIP archive.
 *
 * @param {File} pdfFile - Source PDF.
 * @param {Object} options
 * @param {'png' | 'jpeg'} [options.format='png'] - Output format.
 * @param {number} [options.scale=1.5] - Render scale (1.0 to 2.5).
 * @param {number} [options.quality=0.85] - Quality for JPEG.
 * @param {number[]} [options.pageNumbers] - 1-based page numbers to convert.
 * @param {(progress: { current: number, total: number, percent: number }) => void} [options.onProgress]
 * @returns {Promise<{ images: Array<{ pageNumber: number, name: string, blob: Blob }>, zipBlob: Blob }>}
 */
export async function pdfToImages(pdfFile, options = {}) {
  const {
    format = 'png',
    scale = 1.5,
    quality = 0.85,
    pageNumbers,
    onProgress,
  } = options;

  if (!pdfFile) throw AppError.validation('A valid PDF file is required.');

  // Bound scale between 1.0 and 2.5 to prevent GPU canvas exhaustion
  const boundedScale = Math.min(Math.max(scale, 1.0), 2.5);

  logger.debug('pdf-to-images', 'Starting conversion', { format, scale: boundedScale });

  const buffer = await pdfFile.arrayBuffer();
  const pdfjs = await getPdfjs();

  let loadingTask = null;
  let doc = null;

  try {
    loadingTask = pdfjs.getDocument({
      data: buffer,
      stopAtErrors: false,
    });

    loadingTask.onPassword = (callback) => {
      callback(new Error('PASSWORD_PROTECTED'));
    };

    doc = await loadingTask.promise;
    const totalPages = doc.numPages;

    const pagesToConvert = Array.isArray(pageNumbers) && pageNumbers.length > 0
      ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
      : Array.from({ length: totalPages }, (_, i) => i + 1);

    if (pagesToConvert.length === 0) {
      throw AppError.validation('No valid pages selected for conversion.');
    }

    const archive = createBudgetedZip({ context: 'pdf-to-images' });
    const images = [];
    const baseName = sanitizeFilename(pdfFile.name).replace(/\.pdf$/i, '');
    const extension = format === 'jpeg' ? 'jpg' : 'png';

    // Render pages sequentially to avoid overloading browser canvas memory
    for (let i = 0; i < pagesToConvert.length; i++) {
      const pageNum = pagesToConvert[i];
      const page = await doc.getPage(pageNum);

      let blob;
      try {
        blob = await renderPageToImageBlob(page, {
          format,
          scale: boundedScale,
          quality,
        });
      } finally {
        if (page?.cleanup) {
          try {
            page.cleanup();
          } catch {
            // Safe ignore
          }
        }
      }

      const imageName = `${baseName}_page_${pageNum}.${extension}`;
      // Measure Blob.size directly via zip-budget without duplicating into an extra ArrayBuffer
      archive.addEntry(imageName, blob);

      images.push({
        pageNumber: pageNum,
        name: imageName,
        blob,
      });

      if (typeof onProgress === 'function') {
        const current = i + 1;
        const total = pagesToConvert.length;
        const percent = Math.round((current / total) * 100);
        onProgress({ current, total, percent });
      }
    }

    const zipBlob = await archive.generate({ type: 'blob' });

    return {
      images,
      zipBlob,
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    const msg = (err && err.message) || '';
    if (msg.includes('PASSWORD_PROTECTED') || (err && err.name === 'PasswordException')) {
      throw AppError.unsupported('Password-protected PDFs cannot be converted to images.');
    }
    throw AppError.processing(err.message || 'Failed to convert PDF pages to images.', 'ERR_PDF_TO_IMG', err);
  } finally {
    if (doc) {
      try {
        await doc.destroy();
      } catch {
        // Safe ignore
      }
    }
  }
}
