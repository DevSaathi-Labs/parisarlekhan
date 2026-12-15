/**
 * @fileoverview Shared high-performance helpers for all pdf-lib operations (worker + Node fallback).
 * Enforces batch page copying (25-page chunks), event-loop yielding, fast up-front
 * encrypted/corrupt detection, in-place page mutations, and object-stream saves.
 */

export const CHUNK_SIZE = 25;

export const LOAD_OPTIONS = Object.freeze({ updateMetadata: false });
export const SAVE_OPTIONS = Object.freeze({ useObjectStreams: true, addDefaultPage: false });

/**
 * Yields control back to the event loop between page chunks so progress events
 * and cancellation signals are processed smoothly.
 * @returns {Promise<void>}
 */
export function yieldToEventLoop() {
  if (typeof globalThis !== 'undefined' && globalThis.scheduler && typeof globalThis.scheduler.yield === 'function') {
    return globalThis.scheduler.yield();
  }
  if (typeof MessageChannel !== 'undefined') {
    return new Promise((resolve) => {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => resolve();
      ch.port2.postMessage(null);
    });
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Fast up-front binary pre-check for PDF magic header and /Encrypt dictionary
 * before invoking full pdf-lib XRef parsing.
 *
 * @param {ArrayBuffer} buffer
 * @param {string} [fileName='document.pdf']
 * @returns {{ ok: boolean, category?: string, userMessage?: string, diagnosticCode?: string }}
 */
export function precheckPdfBuffer(buffer, fileName = 'document.pdf') {
  if (!buffer || buffer.byteLength < 8) {
    return {
      ok: false,
      category: 'PROCESSING',
      userMessage: `"${fileName}" is empty or corrupted.`,
      diagnosticCode: 'ERR_CORRUPT_PDF',
    };
  }

  const bytes = new Uint8Array(buffer);
  // Check %PDF-
  if (bytes[0] !== 0x25 || bytes[1] !== 0x50 || bytes[2] !== 0x44 || bytes[3] !== 0x46) {
    return {
      ok: false,
      category: 'PROCESSING',
      userMessage: `"${fileName}" does not have a valid PDF header signature.`,
      diagnosticCode: 'ERR_INVALID_SIGNATURE',
    };
  }

  // Fast scan of tail (last 4 KB) for /Encrypt in trailer and startxref/%%EOF integrity
  const tailStart = Math.max(0, bytes.length - 4096);
  const decoder = new TextDecoder('latin1');
  const tailText = decoder.decode(bytes.subarray(tailStart));
  if (tailText.includes('/Encrypt')) {
    return {
      ok: false,
      category: 'UNSUPPORTED',
      userMessage: `"${fileName}" is password-protected and cannot be processed locally.`,
      diagnosticCode: 'ERR_PASSWORD_PROTECTED',
    };
  }
  if (!tailText.includes('startxref') && !tailText.includes('%%EOF')) {
    return {
      ok: false,
      category: 'PROCESSING',
      userMessage: `"${fileName}" is corrupted or truncated (missing PDF cross-reference table).`,
      diagnosticCode: 'ERR_CORRUPT_PDF',
    };
  }

  return { ok: true };
}

/**
 * Copies `indices` from `sourceDoc` into `targetDoc` in chunks of `CHUNK_SIZE` (~25 pages),
 * yielding between chunks for smooth progress reporting.
 *
 * @param {import('pdf-lib').PDFDocument} targetDoc
 * @param {import('pdf-lib').PDFDocument} sourceDoc
 * @param {number[]} indices
 * @param {{ chunkSize?: number, onChunk?: (done: number, total: number) => void }} [opts]
 */
export async function copyPagesInChunks(targetDoc, sourceDoc, indices, opts = {}) {
  const { chunkSize = CHUNK_SIZE, onChunk } = opts;
  const total = indices.length;

  for (let start = 0; start < total; start += chunkSize) {
    const slice = indices.slice(start, start + chunkSize);
    const copied = await targetDoc.copyPages(sourceDoc, slice);
    for (let j = 0; j < copied.length; j++) {
      targetDoc.addPage(copied[j]);
    }
    const done = Math.min(total, start + slice.length);
    if (typeof onChunk === 'function') {
      onChunk(done, total);
    }
    if (done < total) {
      await yieldToEventLoop();
    }
  }
}

/**
 * Mutates a page in place to resize its MediaBox/CropBox and scale/translate its content stream.
 * Skips pages that already match target dimensions.
 *
 * @param {import('pdf-lib').PDFPage} page
 * @param {number} targetW
 * @param {number} targetH
 * @param {'contain' | 'fill' | 'crop'} mode
 * @returns {boolean} true if mutated, false if skipped
 */
export function resizePageInPlace(page, targetW, targetH, mode = 'contain') {
  const { width: origW, height: origH } = page.getSize();
  const rot = ((page.getRotation().angle % 360) + 360) % 360;
  const isQuarterTurn = rot === 90 || rot === 270;
  const effTargetW = isQuarterTurn ? targetH : targetW;
  const effTargetH = isQuarterTurn ? targetW : targetH;

  if (Math.abs(origW - effTargetW) < 0.01 && Math.abs(origH - effTargetH) < 0.01) {
    return false;
  }

  let scaleX = 1;
  let scaleY = 1;
  let tx = 0;
  let ty = 0;

  if (mode === 'fill') {
    scaleX = effTargetW / origW;
    scaleY = effTargetH / origH;
  } else {
    const scale = mode === 'crop'
      ? Math.max(effTargetW / origW, effTargetH / origH)
      : Math.min(effTargetW / origW, effTargetH / origH);
    scaleX = scale;
    scaleY = scale;
    tx = (effTargetW - origW * scale) / 2;
    ty = (effTargetH - origH * scale) / 2;
  }

  page.scaleContent(scaleX, scaleY);
  if (Math.abs(tx) > 0.01 || Math.abs(ty) > 0.01) {
    page.translateContent(tx, ty);
  }
  page.setSize(effTargetW, effTargetH);
  return true;
}
