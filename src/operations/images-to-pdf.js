/**
 * @fileoverview Pure browser-side Images to PDF converter.
 * Converts JPG, PNG, and WebP images into a PDF document.
 * Safely handles image aspect ratios (fit-to-page without distortion),
 * preserves or flattens transparent backgrounds cleanly against a white canvas,
 * and handles standard page presets (A4, Letter, Fit to Image).
 */

import { PDFDocument, PageSizes } from 'pdf-lib';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';

/**
 * Standard page size points (72 DPI).
 */
export const PAGE_SIZE_PRESETS = Object.freeze({
  A4: { width: PageSizes.A4[0], height: PageSizes.A4[1], name: 'A4' },
  Letter: { width: PageSizes.Letter[0], height: PageSizes.Letter[1], name: 'Letter' },
  Fit: { width: 0, height: 0, name: 'Fit to Image' },
});

/**
 * Normalizes an image file into an HTMLImageElement or ImageBitmap,
 * flattening transparency onto a white background to avoid black background artifacts.
 *
 * @param {File} file - Image file.
 * @returns {Promise<{ width: number, height: number, pngBytes: Uint8Array }>}
 */
export async function processImageForPdf(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;

      // Reject ridiculously large images that would trigger browser canvas OOM
      if (width > 12000 || height > 12000 || width * height > 50000000) {
        return reject(
          AppError.validation(
            `"${file.name}" has excessively large dimensions (${width}x${height}). Please resize the image.`
          )
        );
      }

      try {
        // Draw onto a canvas with a white background to guarantee transparent areas don't render black
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        // Fill white background
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);

        // Draw image (modern browser decode handles EXIF orientation automatically)
        ctx.drawImage(img, 0, 0);

        canvas.toBlob(
          async (blob) => {
            // Clean canvas memory
            canvas.width = 0;
            canvas.height = 0;

            if (!blob) {
              return reject(AppError.processing(`Failed to encode image "${file.name}".`));
            }

            const arrayBuf = await blob.arrayBuffer();
            resolve({
              width,
              height,
              pngBytes: new Uint8Array(arrayBuf),
            });
          },
          'image/png'
        );
      } catch (err) {
        reject(AppError.processing(`Failed to process image "${file.name}".`, 'ERR_IMG_PROCESS', err));
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(AppError.validation(`"${file.name}" could not be decoded. The image may be corrupt or unsupported.`));
    };

    img.src = objectUrl;
  });
}

/**
 * Converts multiple image files into a single PDF document.
 *
 * @param {File[]} imageFiles - Array of image files in desired order.
 * @param {Object} options
 * @param {'A4' | 'Letter' | 'Fit'} [options.pageSize='A4'] - Target page size.
 * @param {'portrait' | 'landscape'} [options.orientation='portrait'] - Orientation for standard pages.
 * @param {number} [options.margin=20] - Page margin in points.
 * @param {typeof processImageForPdf} [options.imageProcessor=processImageForPdf] - Injectable processor.
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function imagesToPdf(imageFiles, options = {}) {
  const {
    pageSize = 'A4',
    orientation = 'portrait',
    margin = 20,
    imageProcessor = processImageForPdf,
  } = options;

  if (!Array.isArray(imageFiles) || imageFiles.length === 0) {
    throw AppError.validation('At least one image file is required.');
  }

  logger.debug('images-to-pdf', 'Starting conversion', {
    imageCount: imageFiles.length,
    pageSize,
    orientation,
  });

  const pdfDoc = await PDFDocument.create();

  for (let i = 0; i < imageFiles.length; i++) {
    const file = imageFiles[i];
    const { width: imgW, height: imgH, pngBytes } = await imageProcessor(file);

    const embeddedImage = await pdfDoc.embedPng(pngBytes);

    let pageWidth = 0;
    let pageHeight = 0;

    if (pageSize === 'Fit') {
      pageWidth = imgW;
      pageHeight = imgH;
    } else {
      const preset = PAGE_SIZE_PRESETS[pageSize] || PAGE_SIZE_PRESETS.A4;
      if (orientation === 'landscape') {
        pageWidth = Math.max(preset.width, preset.height);
        pageHeight = Math.min(preset.width, preset.height);
      } else {
        pageWidth = Math.min(preset.width, preset.height);
        pageHeight = Math.max(preset.width, preset.height);
      }
    }

    const page = pdfDoc.addPage([pageWidth, pageHeight]);

    if (pageSize === 'Fit') {
      page.drawImage(embeddedImage, {
        x: 0,
        y: 0,
        width: imgW,
        height: imgH,
      });
    } else {
      // Calculate aspect-ratio fit within margins
      const availWidth = Math.max(10, pageWidth - margin * 2);
      const availHeight = Math.max(10, pageHeight - margin * 2);

      const widthRatio = availWidth / imgW;
      const heightRatio = availHeight / imgH;
      const fitScale = Math.min(widthRatio, heightRatio);

      const renderWidth = imgW * fitScale;
      const renderHeight = imgH * fitScale;

      // Center on page
      const xPos = (pageWidth - renderWidth) / 2;
      const yPos = (pageHeight - renderHeight) / 2;

      page.drawImage(embeddedImage, {
        x: xPos,
        y: yPos,
        width: renderWidth,
        height: renderHeight,
      });
    }
  }

  const outputBytes = await pdfDoc.save();
  const blob = new Blob([outputBytes], { type: 'application/pdf' });

  logger.debug('images-to-pdf', 'Conversion finished', { sizeBytes: blob.size });

  return {
    blob,
    pageCount: imageFiles.length,
    sizeBytes: blob.size,
  };
}
