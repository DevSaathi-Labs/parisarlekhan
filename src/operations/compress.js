/**
 * @fileoverview Pure browser-side PDF Compressor with genuine image stream recompression,
 * resource analysis, and strict technical honesty.
 *
 * Modes / Presets:
 * - 'low' | 'recommended' | 'extreme': Recompresses embedded images in-place (preserving
 *   100% of selectable text, vector paths, and links) at 150/110/72 DPI & 0.8/0.65/0.5 JPEG quality,
 *   saves with object streams, and rejects fake savings (< 3% reduction -> returns original).
 * - 'structure': Legacy structural object-stream optimization only.
 * - 'rasterize': Explicit opt-in full-page JPEG flattening for extreme scanned docs.
 */

import { getPdfjs } from '@/utils/pdf-loader.js';
import { retryImport } from '@/utils/chunk-error.js';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';
import { renderPageToImageBlob } from '@/operations/pdf-to-images.js';
import { measureAsync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfLibPool, getPdfjsOfficePool, hasWorkerSupport } from '@/workers/pool-registry.js';
import { LOAD_OPTIONS, SAVE_OPTIONS } from '@/utils/pdf-lib-helpers.js';
import { COMPRESS_PRESETS } from '@/utils/compress-presets.js';

export { COMPRESS_PRESETS };

export async function compressPdf(pdfFile, options = {}) {
  const {
    mode = 'recommended',
    preset = mode === 'low' || mode === 'recommended' || mode === 'extreme' ? mode : 'recommended',
    stripMetadata = false,
    quality = 0.75,
    scale = 1.2,
    onProgress,
    signal,
  } = options;

  if (!pdfFile) throw AppError.validation('Source PDF is required.');
  if (signal?.aborted) {
    throw AppError.cancellation('Compression was cancelled.');
  }

  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const originalSize = pdfFile.size;
  const warnings = [];
  let analysis = null;
  let outputBlob = null;
  let isSmaller = false;

  logger.debug('compress', 'Starting compression evaluation', { mode, preset, originalSize });

  if (mode === 'rasterize') {
    warnings.push(
      'Document was optimized using page image compression. Selectable text, hyperlinks, and vector shapes were flattened.'
    );

    let buffer = await measureAsync('compress-pdf', 'file_read', () => pdfFile.arrayBuffer(), { sizeBytes: pdfFile.size, mode });

    const pool = hasWorkerSupport() && typeof OffscreenCanvas !== 'undefined' ? getPdfjsOfficePool() : null;
    if (pool) {
      const res = await measureAsync('compress-pdf', 'process', () =>
        pool.run(
          'compress-rasterize',
          { buffer, options: { quality, scale } },
          { transfer: [buffer], signal, onProgress: (percent, detail) => onProgress?.({ current: detail?.current || 0, total: detail?.total || 0, percent }) }
        )
      );
      buffer = null;
      outputBlob = new Blob([res.buffer], { type: 'application/pdf' });
    } else {
      const { PDFDocument } = await retryImport(() => import('pdf-lib'), 3);
      const pdfjs = await getPdfjs();
      const doc = await measureAsync('compress-pdf', 'parse', () => pdfjs.getDocument({ data: buffer }).promise, { mode });
      buffer = null;
      const totalPages = doc.numPages;

      const procToken = perfStart('compress-pdf', 'process');
      const newPdfDoc = await PDFDocument.create();

      try {
        for (let i = 0; i < totalPages; i++) {
          const page = await doc.getPage(i + 1);
          try {
            const imageBlob = await renderPageToImageBlob(page, {
              format: 'jpeg',
              scale: Math.min(Math.max(scale, 0.8), 1.5),
              quality: Math.min(Math.max(quality, 0.3), 0.9),
            });
            const arrayBuf = await imageBlob.arrayBuffer();
            const embeddedJpg = await newPdfDoc.embedJpg(new Uint8Array(arrayBuf));
            const unscaledViewport = page.getViewport({ scale: 1.0 });
            const newPage = newPdfDoc.addPage([unscaledViewport.width, unscaledViewport.height]);
            newPage.drawImage(embeddedJpg, { x: 0, y: 0, width: unscaledViewport.width, height: unscaledViewport.height });
          } finally {
            if (page?.cleanup) {
              try { page.cleanup(); } catch { /* ignore */ }
            }
          }

          if (typeof onProgress === 'function') {
            const percent = Math.round(((i + 1) / totalPages) * 100);
            onProgress({ current: i + 1, total: totalPages, percent });
          }
        }
        perfEnd(procToken, { pageCount: totalPages, mode });

        const outputBytes = await measureAsync('compress-pdf', 'save', () => newPdfDoc.save(SAVE_OPTIONS), { mode });
        outputBlob = new Blob([outputBytes], { type: 'application/pdf' });
      } finally {
        await doc.destroy();
      }
    }
    isSmaller = outputBlob.size < originalSize;
    if (!isSmaller) {
      outputBlob = pdfFile;
    }
  } else if (mode === 'structure') {
    let buffer = await measureAsync('compress-pdf', 'file_read', () => pdfFile.arrayBuffer(), { sizeBytes: pdfFile.size, mode });

    const pool = hasWorkerSupport() ? getPdfLibPool() : null;
    if (pool) {
      const res = await measureAsync('compress-pdf', 'process', () =>
        pool.run(
          'compress-structure',
          { buffer },
          { transfer: [buffer], signal, onProgress: (percent) => onProgress?.({ current: 1, total: 1, percent }) }
        )
      );
      buffer = null;
      outputBlob = new Blob([res.buffer], { type: 'application/pdf' });
    } else {
      const { PDFDocument } = await retryImport(() => import('pdf-lib'), 3);
      let pdfDoc;
      try {
        pdfDoc = await measureAsync('compress-pdf', 'parse', () => PDFDocument.load(buffer, LOAD_OPTIONS), { mode });
      } catch (err) {
        const msg = (err && err.message) || '';
        if (msg.includes('encrypt') || msg.includes('password')) {
          throw AppError.unsupported('Password-protected PDFs cannot be compressed.');
        }
        throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
      }
      buffer = null;

      const outputBytes = await measureAsync('compress-pdf', 'save', () => pdfDoc.save(SAVE_OPTIONS), { mode });
      outputBlob = new Blob([outputBytes], { type: 'application/pdf' });
    }
    isSmaller = outputBlob.size < originalSize;
    if (!isSmaller) {
      outputBlob = pdfFile;
    }
  } else {
    // Smart image-stream recompression + object-stream optimization (preserves selectable text)
    let buffer = await measureAsync('compress-pdf', 'file_read', () => pdfFile.arrayBuffer(), { sizeBytes: pdfFile.size, preset });

    const pool = hasWorkerSupport() ? getPdfLibPool() : null;
    if (pool) {
      const res = await measureAsync('compress-pdf', 'process', () =>
        pool.run(
          'compress-smart',
          { buffer, originalSize, preset, stripMetadata },
          {
            transfer: [buffer],
            signal,
            onProgress: (percent, detail) =>
              onProgress?.({ current: detail?.current || 0, total: detail?.total || 0, percent }),
          }
        )
      );
      buffer = null;
      analysis = res.analysis;
      if (res.alreadyOptimal || !res.buffer) {
        outputBlob = pdfFile;
        isSmaller = false;
      } else {
        outputBlob = new Blob([res.buffer], { type: 'application/pdf' });
        isSmaller = outputBlob.size < originalSize;
    if (!isSmaller) {
      outputBlob = pdfFile;
    }
      }
    } else {
      const { PDFDocument } = await retryImport(() => import('pdf-lib'), 3);
      let pdfDoc;
      try {
        pdfDoc = await measureAsync('compress-pdf', 'parse', () => PDFDocument.load(buffer, LOAD_OPTIONS), { preset });
      } catch (err) {
        const msg = (err && err.message) || '';
        if (msg.includes('encrypt') || msg.includes('password')) {
          throw AppError.unsupported('Password-protected PDFs cannot be compressed.');
        }
        throw AppError.processing('Corrupted PDF structure.', 'ERR_LOAD_PDF', err);
      }
      buffer = null;
      const { analyzePdfResources, stripMetadataAndThumbnails } = await retryImport(
        () => import('@/utils/pdf-image-recompressor.js'),
        3
      );
      const info = analyzePdfResources(pdfDoc);
      analysis = {
        imageCount: info.imageCount,
        compressibleCount: info.compressibleCount,
        replacedCount: 0,
        savedImageBytes: 0,
        fontCount: info.fontCount,
        totalImageBytes: info.totalImageBytes,
      };
      if (stripMetadata) {
        stripMetadataAndThumbnails(pdfDoc);
      }
      const outputBytes = await measureAsync('compress-pdf', 'save', () => pdfDoc.save(SAVE_OPTIONS), { preset });
      if (outputBytes.byteLength >= originalSize * 0.97) {
        outputBlob = pdfFile;
        isSmaller = false;
      } else {
        outputBlob = new Blob([outputBytes], { type: 'application/pdf' });
        isSmaller = true;
      }
    }
  }

  const compressedSize = outputBlob.size;
  const diff = originalSize - compressedSize;
  const reductionPercent = isSmaller && originalSize > 0
    ? Math.round((diff / originalSize) * 100)
    : 0;
  const durationMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startMs);

  if (!isSmaller) {
    warnings.push(
      'This PDF is already optimal (under 3% reduction possible without degrading readability). Returning the original file.'
    );
  }

  logger.debug('compress', 'Compression finished', {
    originalSize,
    compressedSize,
    isSmaller,
    reductionPercent,
    durationMs,
  });

  return {
    blob: outputBlob,
    originalSize,
    compressedSize,
    reductionPercent,
    isSmaller,
    mode: mode === 'rasterize' || mode === 'structure' ? mode : preset,
    durationMs,
    analysis,
    warnings,
  };
}
