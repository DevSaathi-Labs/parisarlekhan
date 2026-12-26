/**
 * @fileoverview Pure browser-side PDF to Images converter.
 * Distributes pages across the pdfjs-office Web Worker pool (pool size = min(cores-1, 4))
 * with reusable OffscreenCanvas, 16 MP cap, ordered output, and streaming fflate ZIP (level 0).
 */

import { getPdfjs } from '@/utils/pdf-loader.js';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';
import { sanitizeFilename } from '@/utils/download-helper.js';
import { buildStreamingZipBlob } from '@/utils/streaming-zip.js';
import { measureAsync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfjsOfficePool, hasWorkerSupport } from '@/workers/pool-registry.js';
import { getPoolSize } from '@/workers/worker-pool.js';

const MAX_CANVAS_PIXELS = 16_000_000;

export async function renderPageToImageBlob(page, options) {
  const { format = 'png', scale = 2.0, quality = 0.85 } = options;

  let viewport = page.getViewport({ scale });
  const pixels = viewport.width * viewport.height;
  if (pixels > MAX_CANVAS_PIXELS) {
    viewport = page.getViewport({ scale: scale * Math.sqrt(MAX_CANVAS_PIXELS / pixels) });
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));

  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);

  const renderTask = page.render({ canvasContext: context, viewport });
  await renderTask.promise;

  const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const encoderQuality = format === 'jpeg' ? quality : undefined;

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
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

export async function pdfToImages(pdfFile, options = {}) {
  const {
    format = 'png',
    scale = 2.0,
    quality = 0.85,
    pageNumbers,
    onProgress,
    signal,
  } = options;

  if (!pdfFile) throw AppError.validation('A valid PDF file is required.');
  if (signal?.aborted) {
    throw AppError.cancellation('Conversion was cancelled.');
  }

  const boundedScale = Math.min(Math.max(scale, 1.0), 3.0);
  const baseName = sanitizeFilename(pdfFile.name).replace(/\.pdf$/i, '');

  logger.debug('pdf-to-images', 'Starting conversion', { format, scale: boundedScale });

  let buffer = await measureAsync('pdf-to-images', 'file_read', () => pdfFile.arrayBuffer(), { sizeBytes: pdfFile.size });

  const pool = hasWorkerSupport() && typeof OffscreenCanvas !== 'undefined' ? getPdfjsOfficePool() : null;
  if (pool) {
    const poolSize = getPoolSize();
    // Parallelize across poolSize workers when explicit pageNumbers > 1 and buffer <= 15 MB
    // WebKit reports detached-receiver errors when parallel workers render pages.
    const canShard =
      navigator.vendor !== 'Apple Computer, Inc.' &&
      Array.isArray(pageNumbers) &&
      pageNumbers.length >= 2 &&
      poolSize > 1 &&
      buffer.byteLength <= 15 * 1024 * 1024;

    if (canShard) {
      const workerCount = Math.min(poolSize, pageNumbers.length);
      const buckets = Array.from({ length: workerCount }, () => []);
      for (let i = 0; i < pageNumbers.length; i++) {
        buckets[i % workerCount].push(pageNumbers[i]);
      }

      let completedPages = 0;
      const totalPages = pageNumbers.length;

      const shardBuffers = buckets.map((_, idx) =>
        idx === buckets.length - 1 ? buffer : buffer.slice(0)
      );

      const shardResults = await measureAsync('pdf-to-images', 'process', () =>
        Promise.all(
          buckets.map((bucketPages, idx) => {
            const shardBuf = shardBuffers[idx];
            return pool.run(
              'render-pdf-to-images',
              { buffer: shardBuf, options: { format, scale: boundedScale, quality, pageNumbers: bucketPages, skipZip: true }, baseName },
              {
                transfer: [shardBuf],
                signal,
                onProgress: () => {
                  completedPages = Math.min(totalPages, completedPages + 1);
                  onProgress?.({
                    current: completedPages,
                    total: totalPages,
                    percent: Math.round((completedPages / totalPages) * 90),
                  });
                },
              }
            );
          })
        )
      );
      buffer = null;

      // Merge & sort shards strictly by original pageNumbers order
      const orderMap = new Map(pageNumbers.map((p, idx) => [p, idx]));
      const allRawImages = shardResults
        .flatMap((r) => r.images)
        .sort((a, b) => (orderMap.get(a.pageNumber) ?? 0) - (orderMap.get(b.pageNumber) ?? 0));

      const images = allRawImages.map((img) => ({
        pageNumber: img.pageNumber,
        name: img.name,
        blob: new Blob([img.buffer], { type: img.mimeType }),
      }));

      let zipBlob = null;
      if (images.length > 1) {
        zipBlob = await measureAsync('pdf-to-images', 'save', () =>
          buildStreamingZipBlob(allRawImages.map((img) => ({ name: img.name, data: img.buffer, level: 0 })))
        );
      }
      onProgress?.({ current: totalPages, total: totalPages, percent: 100 });
      return { images, zipBlob };
    }

    // Single-worker path (or large >15 MB PDF to avoid duplicating buffer on low-RAM phones)
    const res = await measureAsync('pdf-to-images', 'process', () =>
      pool.run(
        'render-pdf-to-images',
        { buffer, options: { format, scale: boundedScale, quality, pageNumbers }, baseName },
        {
          transfer: [buffer],
          signal,
          onProgress: (percent, detail) =>
            onProgress?.({ current: detail?.current || 0, total: detail?.total || 0, percent }),
        }
      )
    );
    buffer = null;
    const images = res.images.map((img) => ({
      pageNumber: img.pageNumber,
      name: img.name,
      blob: new Blob([img.buffer], { type: img.mimeType }),
    }));
    const zipBlob = res.zipBuffer ? new Blob([res.zipBuffer], { type: 'application/zip' }) : null;
    return { images, zipBlob };
  }

  // Fallback for Node / environments without OffscreenCanvas
  const pdfjs = await getPdfjs();
  let loadingTask = null;
  let doc = null;

  try {
    loadingTask = pdfjs.getDocument({ data: buffer, stopAtErrors: false });
    loadingTask.onPassword = (callback) => callback(new Error('PASSWORD_PROTECTED'));
    doc = await measureAsync('pdf-to-images', 'parse', () => loadingTask.promise);
    buffer = null;
    const totalPages = doc.numPages;

    const pagesToConvert = Array.isArray(pageNumbers) && pageNumbers.length > 0
      ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
      : Array.from({ length: totalPages }, (_, i) => i + 1);

    if (pagesToConvert.length === 0) {
      throw AppError.validation('No valid pages selected for conversion.');
    }

    const images = [];
    const zipEntries = [];
    const extension = format === 'jpeg' ? 'jpg' : 'png';

    const procToken = perfStart('pdf-to-images', 'process');
    for (let i = 0; i < pagesToConvert.length; i++) {
      if (signal?.aborted) throw AppError.cancellation('Conversion was cancelled.');
      const pageNum = pagesToConvert[i];
      const page = await doc.getPage(pageNum);

      let blob;
      try {
        blob = await renderPageToImageBlob(page, { format, scale: boundedScale, quality });
      } finally {
        if (page?.cleanup) {
          try { page.cleanup(); } catch { /* ignore */ }
        }
      }

      const imageName = `${baseName}_page_${pageNum}.${extension}`;
      if (pagesToConvert.length > 1) {
        const imgBytes = new Uint8Array(await blob.arrayBuffer());
        zipEntries.push({ name: imageName, data: imgBytes, level: 0 });
      }
      images.push({ pageNumber: pageNum, name: imageName, blob });

      if (typeof onProgress === 'function') {
        const current = i + 1;
        const total = pagesToConvert.length;
        onProgress({ current, total, percent: Math.round((current / total) * 100) });
      }
    }
    perfEnd(procToken, { pageCount: pagesToConvert.length, format, scale: boundedScale });

    const zipBlob = zipEntries.length > 1
      ? await measureAsync('pdf-to-images', 'save', () => buildStreamingZipBlob(zipEntries))
      : null;
    return { images, zipBlob };
  } catch (err) {
    if (err instanceof AppError) throw err;
    const msg = (err && err.message) || '';
    if (msg.includes('PASSWORD_PROTECTED') || (err && err.name === 'PasswordException')) {
      throw AppError.unsupported('Password-protected PDFs cannot be converted to images.');
    }
    throw AppError.processing(err.message || 'Failed to convert PDF pages to images.', 'ERR_PDF_TO_IMG', err);
  } finally {
    if (doc) {
      try { await doc.destroy(); } catch { /* ignore */ }
    }
  }
}
