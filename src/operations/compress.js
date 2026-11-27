/**
 * @fileoverview Pure browser-side PDF Compressor with strict technical honesty.
 *
 * TECHNICAL REALITY OF BROWSER-SIDE PDF COMPRESSION:
 * - Pure JavaScript libraries like pdf-lib do not include native lossless stream-deflate
 *   re-compressors, DCT downsamplers, or JBIG2 decoders.
 * - Simply resaving a PDF with pdf-lib often reorganizes the XRef table and can actually INCREASE file size.
 * - Rasterizing whole pages can drastically reduce size for scanned documents, but DELETES selectable text,
 *   vector lines, annotations, hyperlinks, and accessibility tags.
 *
 * OUR HONEST DUAL-MODE ARCHITECTURE:
 * 1. Mode 'structure' (Safe Object Stream Optimization):
 *    Re-serializes document objects with pdf-lib with objects compression.
 *    Strictly checks before/after byte sizes: if output >= input, returns honest failure notice.
 * 2. Mode 'rasterize' (Maximum Downsampling - Scanned/Heavy Documents Only):
 *    Explicitly warned and opt-in! Converts pages to compressed JPEG images on standard resolution
 *    and bundles them into a fresh PDF. Discloses loss of selectable text.
 *    Strictly checks before/after byte sizes.
 */

import { PDFDocument } from 'pdf-lib';
import { getPdfjs } from '@/utils/pdf-loader.js';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';
import { renderPageToImageBlob } from '@/operations/pdf-to-images.js';

/**
 * Compresses a PDF document using structural optimization or explicit rasterization.
 *
 * @param {File} pdfFile - Original PDF file.
 * @param {Object} options
 * @param {'structure' | 'rasterize'} [options.mode='structure']
 * @param {number} [options.quality=0.75] - JPEG quality for rasterize mode (0.4 to 0.9).
 * @param {number} [options.scale=1.2] - Resolution multiplier for rasterize mode.
 * @param {(progress: { current: number, total: number, percent: number }) => void} [options.onProgress]
 * @returns {Promise<{
 *   blob: Blob,
 *   originalSize: number,
 *   compressedSize: number,
 *   reductionPercent: number,
 *   isSmaller: boolean,
 *   mode: string,
 *   warnings: string[]
 * }>}
 */
export async function compressPdf(pdfFile, options = {}) {
  const {
    mode = 'structure',
    quality = 0.75,
    scale = 1.2,
    onProgress,
  } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');

  const originalSize = pdfFile.size;
  const warnings = [];

  logger.debug('compress', 'Starting compression evaluation', { mode, originalSize });

  let outputBlob;

  if (mode === 'rasterize') {
    warnings.push(
      'Document was optimized using page image compression. Selectable text, hyperlinks, and vector shapes were flattened.'
    );

    const buffer = await pdfFile.arrayBuffer();
    const pdfjs = await getPdfjs();
    const loadingTask = pdfjs.getDocument({ data: buffer });
    const doc = await loadingTask.promise;
    const totalPages = doc.numPages;

    const newPdfDoc = await PDFDocument.create();

    for (let i = 0; i < totalPages; i++) {
      const pageNum = i + 1;
      const page = await doc.getPage(pageNum);

      // Render to JPEG with downsampled quality
      const imageBlob = await renderPageToImageBlob(page, {
        format: 'jpeg',
        scale: Math.min(Math.max(scale, 0.8), 1.5),
        quality: Math.min(Math.max(quality, 0.3), 0.9),
      });

      const arrayBuf = await imageBlob.arrayBuffer();
      const embeddedJpg = await newPdfDoc.embedJpg(new Uint8Array(arrayBuf));

      const unscaledViewport = page.getViewport({ scale: 1.0 });
      const newPage = newPdfDoc.addPage([unscaledViewport.width, unscaledViewport.height]);
      newPage.drawImage(embeddedJpg, {
        x: 0,
        y: 0,
        width: unscaledViewport.width,
        height: unscaledViewport.height,
      });

      if (typeof onProgress === 'function') {
        const percent = Math.round(((i + 1) / totalPages) * 100);
        onProgress({ current: i + 1, total: totalPages, percent });
      }
    }

    const outputBytes = await newPdfDoc.save();
    outputBlob = new Blob([outputBytes], { type: 'application/pdf' });
    await doc.destroy();
  } else {
    // Structural optimization
    const buffer = await pdfFile.arrayBuffer();
    let pdfDoc;
    try {
      pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
    } catch (err) {
      const msg = (err && err.message) || '';
      if (msg.includes('encrypt') || msg.includes('password')) {
        throw AppError.unsupported('Password-protected PDFs cannot be compressed.');
      }
      throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
    }

    // Save with pdf-lib object stream optimization
    const outputBytes = await pdfDoc.save({ useObjectStreams: true });
    outputBlob = new Blob([outputBytes], { type: 'application/pdf' });
  }

  const compressedSize = outputBlob.size;
  const isSmaller = compressedSize < originalSize;
  const diff = originalSize - compressedSize;
  const reductionPercent = isSmaller
    ? Math.round((diff / originalSize) * 100)
    : 0;

  if (!isSmaller) {
    warnings.push(
      `No size reduction was achieved. The output is ${compressedSize > originalSize ? 'larger' : 'the same size'} as the original document.`
    );
  }

  logger.debug('compress', 'Compression finished', {
    originalSize,
    compressedSize,
    isSmaller,
    reductionPercent,
  });

  return {
    blob: outputBlob,
    originalSize,
    compressedSize,
    reductionPercent,
    isSmaller,
    mode,
    warnings,
  };
}
