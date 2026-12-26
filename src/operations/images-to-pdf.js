/**
 * @fileoverview Pure browser-side Images to PDF converter.
 * - Decodes with createImageBitmap in parallel (bounded batches for low-RAM safety)
 * - Embeds JPEGs directly with embedJpg (no re-encode unless > 4000 px)
 * - Embeds PNGs directly unless > 4000 px or huge (>1.5 MB) with no alpha
 * - Sequentially embeds into PDFDocument inside the pdf-lib worker pool
 */

import { AppError } from '@/utils/error-model.js';
import { retryImport } from '@/utils/chunk-error.js';
import { logger } from '@/utils/logger.js';
import { measureAsync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfLibPool, hasWorkerSupport } from '@/workers/pool-registry.js';

export const MAX_IMAGE_DIMENSION = 4000;
const HUGE_PNG_BYTES = 1_500_000;

export const PAGE_SIZE_PRESETS = Object.freeze({
  A4: { width: 595.28, height: 841.89, name: 'A4' },
  Letter: { width: 612.0, height: 792.0, name: 'Letter' },
  Fit: { width: 0, height: 0, name: 'Fit to Image' },
});

export async function processImageForPdf(file, options = {}) {
  const { quality = 0.92 } = options;

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;

      if (width > 12000 || height > 12000 || width * height > 50000000) {
        return reject(
          AppError.validation(
            `"${file.name}" has excessively large dimensions (${width}x${height}). Please resize the image.`
          )
        );
      }

      try {
        const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(width, height));
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        canvas.toBlob(
          async (blob) => {
            canvas.width = 0;
            canvas.height = 0;
            if (!blob) {
              return reject(AppError.processing(`Failed to encode image "${file.name}".`));
            }
            const arrayBuf = await blob.arrayBuffer();
            resolve({ width: targetW, height: targetH, pngBytes: new Uint8Array(arrayBuf) });
          },
          'image/png',
          quality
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

function hasAlphaChannel(ctx, width, height) {
  // Sample up to 64x64 grid to check if any pixel has alpha < 255
  const stepX = Math.max(1, Math.floor(width / 64));
  const stepY = Math.max(1, Math.floor(height / 64));
  const data = ctx.getImageData(0, 0, width, height).data;
  for (let y = 0; y < height; y += stepY) {
    for (let x = 0; x < width; x += stepX) {
      if (data[(y * width + x) * 4 + 3] < 255) {
        return true;
      }
    }
  }
  return false;
}

export function getJpegExifOrientation(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xFFD8) return 1;
  let offset = 2;
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;
    if (marker === 0xFFE1) {
      if (offset + 8 > view.byteLength) return 1;
      if (view.getUint32(offset + 2, false) !== 0x45786966) return 1; // 'Exif'
      const tiffOffset = offset + 8;
      if (tiffOffset + 8 > view.byteLength) return 1;
      const little = view.getUint16(tiffOffset, false) === 0x4949;
      const ifdOffset = tiffOffset + view.getUint32(tiffOffset + 4, little);
      if (ifdOffset + 2 > view.byteLength) return 1;
      const entries = view.getUint16(ifdOffset, little);
      for (let i = 0; i < entries; i++) {
        const entryOffset = ifdOffset + 2 + i * 12;
        if (entryOffset + 12 > view.byteLength) break;
        if (view.getUint16(entryOffset, little) === 0x0112) {
          return view.getUint16(entryOffset + 8, little) || 1;
        }
      }
      return 1;
    }
    if ((marker & 0xFF00) !== 0xFF00) break;
    const size = view.getUint16(offset, false);
    if (size < 2) break;
    offset += size;
  }
  return 1;
}

async function prepareImageFast(file, imageProcessor) {
  const isCustomProcessor = imageProcessor !== processImageForPdf;
  if (!isCustomProcessor && typeof createImageBitmap === 'function') {
    const isJpeg = file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name);
    const isPng = file.type === 'image/png' || /\.png$/i.test(file.name);

    const bitmap = await createImageBitmap(file);
    try {
      const origW = bitmap.width;
      const origH = bitmap.height;
      const needsDownscale = origW > MAX_IMAGE_DIMENSION || origH > MAX_IMAGE_DIMENSION;

      // Fast path 1: JPEG <= 4000px with no EXIF rotation -> embed raw bytes directly, zero re-encode
      if (isJpeg && !needsDownscale) {
        const buffer = await file.arrayBuffer();
        if (getJpegExifOrientation(buffer) <= 1) {
          return { width: origW, height: origH, bytes: buffer, format: 'jpeg' };
        }
      }

      // Fast path 2: Small/medium PNG <= 4000px & <= 1.5 MB -> embed raw bytes directly
      if (isPng && !needsDownscale && file.size <= HUGE_PNG_BYTES) {
        const buffer = await file.arrayBuffer();
        return { width: origW, height: origH, bytes: buffer, format: 'png' };
      }

      // Downscale (> 4000px) or re-encode huge PNG / WebP via OffscreenCanvas
      if (typeof OffscreenCanvas !== 'undefined') {
        const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(origW, origH));
        const targetW = Math.max(1, Math.round(origW * scale));
        const targetH = Math.max(1, Math.round(origH * scale));
        const canvas = new OffscreenCanvas(targetW, targetH);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(bitmap, 0, 0, targetW, targetH);

        let useJpeg = isJpeg || !isPng;
        if (isPng && file.size > HUGE_PNG_BYTES) {
          useJpeg = !hasAlphaChannel(ctx, targetW, targetH);
        }

        if (useJpeg) {
          // Flatten onto white background before JPEG encode
          const flat = new OffscreenCanvas(targetW, targetH);
          const fctx = flat.getContext('2d');
          fctx.fillStyle = '#ffffff';
          fctx.fillRect(0, 0, targetW, targetH);
          fctx.drawImage(canvas, 0, 0);
          const blob = await flat.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
          flat.width = 0;
          flat.height = 0;
          canvas.width = 0;
          canvas.height = 0;
          return { width: targetW, height: targetH, bytes: await blob.arrayBuffer(), format: 'jpeg' };
        }

        const blob = await canvas.convertToBlob({ type: 'image/png' });
        canvas.width = 0;
        canvas.height = 0;
        return { width: targetW, height: targetH, bytes: await blob.arrayBuffer(), format: 'png' };
      }
    } finally {
      bitmap.close();
    }
  }

  const processed = await imageProcessor(file);
  const bytes = processed.pngBytes.buffer.slice(0);
  return { width: processed.width, height: processed.height, bytes, format: 'png' };
}

export async function imagesToPdf(imageFiles, options = {}) {
  const {
    pageSize = 'A4',
    orientation = 'portrait',
    margin = 20,
    fitMode = 'contain',
    imageProcessor = processImageForPdf,
    signal,
    onProgress,
  } = options;

  if (!Array.isArray(imageFiles) || imageFiles.length === 0) {
    throw AppError.validation('At least one image file is required.');
  }
  if (signal?.aborted) {
    throw AppError.cancellation('Operation was cancelled.');
  }

  logger.debug('images-to-pdf', 'Starting conversion', {
    imageCount: imageFiles.length,
    pageSize,
    orientation,
    fitMode,
  });

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    // Bounded parallel decode (6 at a time) to keep peak RAM low on 3 GB phones
    const prepared = [];
    const DECODE_BATCH = 6;
    for (let i = 0; i < imageFiles.length; i += DECODE_BATCH) {
      if (signal?.aborted) throw AppError.cancellation('Operation was cancelled.');
      const batch = imageFiles.slice(i, i + DECODE_BATCH);
      const decoded = await Promise.all(batch.map((f) => prepareImageFast(f, imageProcessor)));
      prepared.push(...decoded);
      onProgress?.({ percent: Math.round((prepared.length / imageFiles.length) * 40) });
    }

    const transfer = prepared.map((p) => p.bytes);
    const res = await measureAsync('images-to-pdf', 'process', () =>
      pool.run(
        'images-to-pdf',
        { images: prepared, options: { pageSize, orientation, margin, fitMode } },
        {
          transfer,
          signal,
          onProgress: (percent) => onProgress?.({ percent: 40 + Math.round(percent * 0.6) }),
        }
      )
    );
    const blob = new Blob([res.buffer], { type: 'application/pdf' });
    return { blob, pageCount: res.pageCount, sizeBytes: blob.size };
  }

  const { PDFDocument } = await retryImport(() => import('pdf-lib'), 3);
  const procToken = perfStart('images-to-pdf', 'process');
  const pdfDoc = await PDFDocument.create();

  for (let i = 0; i < imageFiles.length; i++) {
    const file = imageFiles[i];
    let imgW;
    let imgH;
    let embeddedImage;

    if (imageProcessor === processImageForPdf && typeof document === 'undefined') {
      const raw = new Uint8Array(await file.arrayBuffer());
      const isJpeg = file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name) || (raw[0] === 0xff && raw[1] === 0xd8);
      embeddedImage = isJpeg ? await pdfDoc.embedJpg(raw) : await pdfDoc.embedPng(raw);
      imgW = embeddedImage.width;
      imgH = embeddedImage.height;
    } else {
      const processed = await imageProcessor(file);
      imgW = processed.width;
      imgH = processed.height;
      embeddedImage = await pdfDoc.embedPng(processed.pngBytes);
    }

    let pageWidth = 0;
    let pageHeight = 0;
    if (pageSize === 'Fit' || fitMode === 'original') {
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
    if (pageSize === 'Fit' || fitMode === 'original') {
      page.drawImage(embeddedImage, { x: 0, y: 0, width: imgW, height: imgH });
    } else {
      const m = Math.max(0, Number(margin) || 0);
      const availWidth = Math.max(10, pageWidth - m * 2);
      const availHeight = Math.max(10, pageHeight - m * 2);
      let renderWidth = availWidth;
      let renderHeight = availHeight;
      if (fitMode === 'contain') {
        const fitScale = Math.min(availWidth / imgW, availHeight / imgH);
        renderWidth = imgW * fitScale;
        renderHeight = imgH * fitScale;
      } else if (fitMode === 'fill') {
        const fillScale = Math.max(availWidth / imgW, availHeight / imgH);
        renderWidth = imgW * fillScale;
        renderHeight = imgH * fillScale;
      }
      page.drawImage(embeddedImage, {
        x: (pageWidth - renderWidth) / 2,
        y: (pageHeight - renderHeight) / 2,
        width: renderWidth,
        height: renderHeight,
      });
    }
  }
  perfEnd(procToken, { pageCount: imageFiles.length });

  const outputBytes = await measureAsync('images-to-pdf', 'save', () =>
    pdfDoc.save({ useObjectStreams: true, addDefaultPage: false })
  );
  const blob = new Blob([outputBytes], { type: 'application/pdf' });

  logger.debug('images-to-pdf', 'Conversion finished', { sizeBytes: blob.size });

  return {
    blob,
    pageCount: imageFiles.length,
    sizeBytes: blob.size,
  };
}
