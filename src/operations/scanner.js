/**
 * @fileoverview Pure browser-side Document Scanner Image Processing utilities.
 * Handles brightness, contrast, grayscale conversion, and high-contrast B&W thresholding
 * entirely within browser Canvas memory without uploading images to a server.
 */

import { AppError } from '@/utils/error-model.js';
import { perfStart, perfEnd } from '@/utils/perf.js';
import { getScannerPool, hasWorkerSupport } from '@/workers/pool-registry.js';

/**
 * Applies brightness, contrast, grayscale, and rotation filters to an ImageData or Canvas.
 *
 * @param {HTMLCanvasElement} sourceCanvas - Canvas containing the source frame.
 * @param {Object} options
 * @param {number} [options.brightness=0] - -100 to 100.
 * @param {number} [options.contrast=0] - -100 to 100.
 * @param {'color' | 'grayscale' | 'bw'} [options.filterMode='color'] - Scan enhancement mode.
 * @param {number} [options.rotation=0] - 0, 90, 180, 270 degrees.
 * @returns {HTMLCanvasElement} Processed canvas.
 */
export function processScannedFrame(sourceCanvas, options = {}) {
  const perfToken = perfStart('scan-to-pdf', 'process');
  const {
    brightness = 0,
    contrast = 0,
    filterMode = 'color',
    rotation = 0,
  } = options;

  if (!sourceCanvas || !sourceCanvas.width || !sourceCanvas.height) {
    perfEnd(perfToken, { status: 'error' });
    throw AppError.validation('Invalid source canvas for scan processing.');
  }

  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;

  // Determine rotated dimensions
  const is90or270 = rotation === 90 || rotation === 270;
  const outW = is90or270 ? srcH : srcW;
  const outH = is90or270 ? srcW : srcH;

  const destCanvas = document.createElement('canvas');
  destCanvas.width = outW;
  destCanvas.height = outH;
  const ctx = destCanvas.getContext('2d');

  // Handle rotation
  if (rotation !== 0) {
    ctx.translate(outW / 2, outH / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(sourceCanvas, -srcW / 2, -srcH / 2);
    ctx.resetTransform();
  } else {
    ctx.drawImage(sourceCanvas, 0, 0);
  }

  // If no pixel-level adjustments needed, return directly
  if (brightness === 0 && contrast === 0 && filterMode === 'color') {
    perfEnd(perfToken, { filterMode, fastPath: true });
    return destCanvas;
  }

  const imageData = ctx.getImageData(0, 0, outW, outH);
  const data = imageData.data;

  // Contrast factor: F = (259 * (contrast + 255)) / (255 * (259 - contrast))
  const c = Math.max(-100, Math.min(100, Number(contrast)));
  const contrastFactor = (259 * (c + 255)) / (255 * (259 - c));
  const b = Math.max(-100, Math.min(100, Number(brightness))) * 2.55;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let bVal = data[i + 2];

    // Apply brightness
    if (b !== 0) {
      r += b;
      g += b;
      bVal += b;
    }

    // Apply contrast
    if (c !== 0) {
      r = contrastFactor * (r - 128) + 128;
      g = contrastFactor * (g - 128) + 128;
      bVal = contrastFactor * (bVal - 128) + 128;
    }

    // Apply color mode filters
    if (filterMode === 'grayscale') {
      const gray = 0.299 * r + 0.587 * g + 0.114 * bVal;
      r = gray;
      g = gray;
      bVal = gray;
    } else if (filterMode === 'bw') {
      // High-contrast document thresholding
      const gray = 0.299 * r + 0.587 * g + 0.114 * bVal;
      const bw = gray > 128 ? 255 : 0;
      r = bw;
      g = bw;
      bVal = bw;
    }

    data[i] = Math.max(0, Math.min(255, r));
    data[i + 1] = Math.max(0, Math.min(255, g));
    data[i + 2] = Math.max(0, Math.min(255, bVal));
  }

  ctx.putImageData(imageData, 0, 0);
  perfEnd(perfToken, { filterMode, width: outW, height: outH });
  return destCanvas;
}

/**
 * Converts a Canvas to a File object.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {string} fileName
 * @param {string} [mimeType='image/jpeg']
 * @param {number} [quality=0.92]
 * @returns {Promise<File>}
 */
export function canvasToFile(canvas, fileName, mimeType = 'image/jpeg', quality = 0.75) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(AppError.processing('Failed to convert canvas to image blob.', 'ERR_CANVAS_BLOB'));
          return;
        }
        const file = new File([blob], fileName, { type: mimeType });
        resolve(file);
      },
      mimeType,
      quality
    );
  });
}

/**
 * Processes a video frame, File, or ImageBitmap off the main thread via scanner.worker.js,
 * compressing to JPEG quality 0.75 and optionally computing downscaled (~1000px) edge bounds.
 *
 * @param {HTMLVideoElement | HTMLCanvasElement | Blob | ImageBitmap} source
 * @param {Object} [options]
 * @returns {Promise<{ file: File, width: number, height: number, bounds: any }>}
 */
export async function processScannedFrameInWorker(source, options = {}) {
  const {
    fileName = `scan_page_${Date.now()}.jpg`,
    brightness = 0,
    contrast = 0,
    filterMode = 'color',
    rotation = 0,
    quality = 0.75,
    maxDim = 0,
    op = 'process-frame',
    signal,
  } = options;

  const pool = hasWorkerSupport() && typeof createImageBitmap === 'function' ? getScannerPool() : null;
  if (!pool) {
    // Fallback for environments without Worker/createImageBitmap
    const canvas = document.createElement('canvas');
    canvas.width = source.videoWidth || source.width || 1280;
    canvas.height = source.videoHeight || source.height || 720;
    canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
    const processed = processScannedFrame(canvas, { brightness, contrast, filterMode, rotation });
    const file = await canvasToFile(processed, fileName, 'image/jpeg', quality);
    canvas.width = 0;
    canvas.height = 0;
    processed.width = 0;
    processed.height = 0;
    return { file, width: file.width || 0, height: file.height || 0, bounds: null };
  }

  const bitmap = source instanceof ImageBitmap ? source : await createImageBitmap(source);
  const res = await pool.run(
    op,
    { bitmap, brightness, contrast, filterMode, rotation, quality, maxDim },
    { transfer: [bitmap], signal }
  );
  const file = new File([res.buffer], fileName, { type: 'image/jpeg' });
  return { file, width: res.width, height: res.height, bounds: res.bounds };
}
