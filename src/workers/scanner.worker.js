/**
 * @fileoverview Dedicated Web Worker for Scan-to-PDF image processing.
 * Performs downscaled (~1000px) edge detection / preview analysis and full-size
 * brightness, contrast, grayscale/B&W, rotation, and JPEG (0.75) encoding off the main thread.
 */

function detectDocumentBounds(data, width, height) {
  // Lightweight gradient magnitude scan on downscaled frame to estimate content bounding box
  let minX = width, minY = height, maxX = 0, maxY = 0;
  let edgeCount = 0;
  const threshold = 35;

  for (let y = 1; y < height - 1; y += 2) {
    for (let x = 1; x < width - 1; x += 2) {
      const idx = (y * width + x) * 4;
      const right = ((y * width + (x + 1)) * 4);
      const down = (((y + 1) * width + x) * 4);
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      const lumR = 0.299 * data[right] + 0.587 * data[right + 1] + 0.114 * data[right + 2];
      const lumD = 0.299 * data[down] + 0.587 * data[down + 1] + 0.114 * data[down + 2];
      const grad = Math.abs(lum - lumR) + Math.abs(lum - lumD);
      if (grad > threshold) {
        edgeCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (edgeCount < 10) {
    return { x: 0, y: 0, width, height, edgeCount };
  }
  return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY), edgeCount };
}

function applyFiltersToImageData(data, { brightness = 0, contrast = 0, filterMode = 'color' }) {
  const c = Math.max(-100, Math.min(100, Number(contrast)));
  const contrastFactor = (259 * (c + 255)) / (255 * (259 - c));
  const b = Math.max(-100, Math.min(100, Number(brightness))) * 2.55;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let bVal = data[i + 2];

    if (b !== 0) {
      r += b;
      g += b;
      bVal += b;
    }
    if (c !== 0) {
      r = contrastFactor * (r - 128) + 128;
      g = contrastFactor * (g - 128) + 128;
      bVal = contrastFactor * (bVal - 128) + 128;
    }
    if (filterMode === 'grayscale') {
      const gray = 0.299 * r + 0.587 * g + 0.114 * bVal;
      r = gray;
      g = gray;
      bVal = gray;
    } else if (filterMode === 'bw') {
      const gray = 0.299 * r + 0.587 * g + 0.114 * bVal;
      const bw = gray > 128 ? 255 : 0;
      r = bw;
      g = bw;
      bVal = bw;
    }

    data[i] = r < 0 ? 0 : r > 255 ? 255 : r;
    data[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
    data[i + 2] = bVal < 0 ? 0 : bVal > 255 ? 255 : bVal;
  }
}

const ALLOWED_SCAN_OPS = new Set(['process-frame', 'analyze-preview']);

self.onmessage = async (event) => {
  if (event.origin && event.origin !== self.location.origin) {
    return;
  }
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  const { id, op, payload } = data;
  const hasValidId = (typeof id === 'string' && id.length > 0) || (typeof id === 'number' && Number.isFinite(id));
  if (!hasValidId || typeof op !== 'string' || !ALLOWED_SCAN_OPS.has(op) || !payload || typeof payload !== 'object') {
    if (hasValidId) {
      self.postMessage({
        id,
        type: 'error',
        error: { category: 'VALIDATION', userMessage: 'Invalid scanner worker message.', diagnosticCode: 'ERR_INVALID_WORKER_MSG' },
      });
    }
    return;
  }
  try {
    const {
      bitmap,
      brightness = 0,
      contrast = 0,
      filterMode = 'color',
      rotation = 0,
      quality = 0.75,
      maxDim = 0,
    } = payload;

    if (!bitmap) {
      throw new Error('ImageBitmap is required for scanner worker.');
    }

    const srcW = bitmap.width;
    const srcH = bitmap.height;
    const scale = maxDim > 0 ? Math.min(1, maxDim / Math.max(srcW, srcH)) : 1;
    const scaledW = Math.max(1, Math.round(srcW * scale));
    const scaledH = Math.max(1, Math.round(srcH * scale));

    const is90or270 = rotation === 90 || rotation === 270;
    const outW = is90or270 ? scaledH : scaledW;
    const outH = is90or270 ? scaledW : scaledH;

    const canvas = new OffscreenCanvas(outW, outH);
    const ctx = canvas.getContext('2d');

    if (rotation !== 0) {
      ctx.translate(outW / 2, outH / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(bitmap, -scaledW / 2, -scaledH / 2, scaledW, scaledH);
      ctx.resetTransform();
    } else {
      ctx.drawImage(bitmap, 0, 0, scaledW, scaledH);
    }
    bitmap.close();

    let bounds = null;
    const needsPixelLoop = brightness !== 0 || contrast !== 0 || filterMode !== 'color' || op === 'analyze-preview';
    if (needsPixelLoop) {
      const imageData = ctx.getImageData(0, 0, outW, outH);
      if (op === 'analyze-preview') {
        bounds = detectDocumentBounds(imageData.data, outW, outH);
      }
      if (brightness !== 0 || contrast !== 0 || filterMode !== 'color') {
        applyFiltersToImageData(imageData.data, { brightness, contrast, filterMode });
        ctx.putImageData(imageData, 0, 0);
      }
    }

    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    canvas.width = 0;
    canvas.height = 0;
    const buffer = await blob.arrayBuffer();

    self.postMessage({ id, type: 'result', data: { buffer, width: outW, height: outH, bounds } }, [buffer]);
  } catch (err) {
    self.postMessage({
      id,
      type: 'error',
      error: { category: 'PROCESSING', userMessage: err?.message || 'Scan processing failed.', diagnosticCode: 'ERR_SCAN_WORKER' },
    });
  }
};
