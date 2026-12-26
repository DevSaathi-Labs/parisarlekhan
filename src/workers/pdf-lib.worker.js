/**
 * @fileoverview Optimized Module Web Worker for all `pdf-lib` operations.
 * Implements:
 * - Parallel source loading with `{ updateMetadata: false }` & up-front encrypt/corrupt precheck
 * - 25-page chunked copyPages & event-loop yielding for smooth progress
 * - In-place page dictionary mutations for Rotate, Crop, and Resize
 * - Single-font embedding & page-size layout caching for Page Numbers & Watermark
 * - Single save with `{ useObjectStreams: true, addDefaultPage: false }`
 */

import { PDFDocument, StandardFonts, PageSizes, rgb, degrees } from 'pdf-lib';
import { LIMITS } from '@/config/limits.js';
import { invertPageSelection } from '@/utils/page-selection.js';
import { buildStreamingZipBytes } from '@/utils/streaming-zip.js';
import {
  CHUNK_SIZE,
  LOAD_OPTIONS,
  SAVE_OPTIONS,
  yieldToEventLoop,
  precheckPdfBuffer,
  copyPagesInChunks,
  resizePageInPlace,
} from '@/utils/pdf-lib-helpers.js';
import {
  COMPRESS_PRESETS,
  analyzePdfResources,
  recompressPdfImages,
  stripMetadataAndThumbnails,
} from '@/utils/pdf-image-recompressor.js';
import { computeRedactRect, stripPageTextUnderRects } from '@/utils/pdf-redaction-stripper.js';

function postProgress(id, percent, detail) {
  self.postMessage({
    id,
    type: 'progress',
    percent: Math.max(0, Math.min(100, Math.round(percent))),
    detail,
  });
}

function makeWorkerError(category, userMessage, diagnosticCode) {
  return { category, userMessage, diagnosticCode };
}

function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) {
    return rgb(0, 0, 0);
  }
  let r = 0, g = 0, b = 0;
  if (hex.length === 7) {
    r = parseInt(hex.slice(1, 3), 16) / 255;
    g = parseInt(hex.slice(3, 5), 16) / 255;
    b = parseInt(hex.slice(5, 7), 16) / 255;
  } else {
    r = parseInt(hex[1] + hex[1], 16) / 255;
    g = parseInt(hex[2] + hex[2], 16) / 255;
    b = parseInt(hex[3] + hex[3], 16) / 255;
  }
  return rgb(isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b);
}

async function loadPdfSafe(buffer, encryptedMessage, fileName = 'document.pdf', corruptMessage = 'Corrupted PDF structure.') {
  const pre = precheckPdfBuffer(buffer, fileName);
  if (!pre.ok) {
    if (pre.diagnosticCode === 'ERR_PASSWORD_PROTECTED' && encryptedMessage) {
      throw makeWorkerError('UNSUPPORTED', encryptedMessage, 'ERR_PASSWORD_PROTECTED');
    }
    throw makeWorkerError(pre.category, pre.userMessage, pre.diagnosticCode);
  }

  try {
    const doc = await PDFDocument.load(buffer, LOAD_OPTIONS);
    if (!doc || typeof doc.getPageIndices !== 'function') {
      throw new Error('Invalid document structure');
    }
    return doc;
  } catch (err) {
    const msg = (err && err.message) || '';
    if (msg.includes('encrypt') || msg.includes('password')) {
      throw makeWorkerError('UNSUPPORTED', encryptedMessage || 'Password-protected PDFs cannot be processed locally.', 'ERR_PASSWORD_PROTECTED');
    }
    throw makeWorkerError('PROCESSING', corruptMessage, 'ERR_LOAD_PDF');
  }
}

function toTransferredBuffer(uint8) {
  const copy = new Uint8Array(uint8);
  return copy.buffer;
}

const HANDLERS = {
  async merge(id, { buffers, fileNames = [] }) {
    postProgress(id, 5);
    // Up-front precheck + parallel PDFDocument.load across all input files
    const sourceDocs = await Promise.all(
      buffers.map((buf, idx) => {
        const name = fileNames[idx] || `File ${idx + 1}`;
        return loadPdfSafe(
          buf,
          `"${name}" is password-protected and cannot be merged locally.`,
          name,
          `"${name}" is corrupted or contains invalid PDF structures.`
        );
      })
    );
    // Release input buffer references immediately after parse
    for (let i = 0; i < buffers.length; i++) buffers[i] = null;

    let totalPageCount = 0;
    const allIndices = sourceDocs.map((doc) => {
      const indices = doc.getPageIndices();
      totalPageCount += indices.length;
      return indices;
    });

    if (totalPageCount > LIMITS.MAX_PAGE_COUNT) {
      throw makeWorkerError('VALIDATION', `Merged document would exceed the platform limit of ${LIMITS.MAX_PAGE_COUNT} pages.`, 'ERR_PAGE_LIMIT');
    }

    postProgress(id, 20);
    const mergedDoc = await PDFDocument.create();
    let copiedSoFar = 0;

    for (let i = 0; i < sourceDocs.length; i++) {
      await copyPagesInChunks(mergedDoc, sourceDocs[i], allIndices[i], {
        chunkSize: CHUNK_SIZE,
        onChunk: (done) => {
          const currentTotal = copiedSoFar + done;
          postProgress(id, 20 + (currentTotal / Math.max(1, totalPageCount)) * 70);
        },
      });
      copiedSoFar += allIndices[i].length;
    }

    const outputBytes = await mergedDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount: totalPageCount }, transfer: [outBuf] };
  },

  async 'extract-pages'(id, { buffer, pageNumbers }) {
    postProgress(id, 10);
    const sourceDoc = await loadPdfSafe(buffer, 'Password-protected PDFs cannot be split.');
    const totalPages = sourceDoc.getPageCount();
    const zeroBasedIndices = pageNumbers.map((p) => {
      if (typeof p !== 'number' || isNaN(p) || p < 1 || p > totalPages) {
        throw makeWorkerError('VALIDATION', `Page ${p} is outside document boundaries (1-${totalPages}).`, 'ERR_VALIDATION');
      }
      return p - 1;
    });

    const newDoc = await PDFDocument.create();
    await copyPagesInChunks(newDoc, sourceDoc, zeroBasedIndices, {
      chunkSize: CHUNK_SIZE,
      onChunk: (done, total) => postProgress(id, 15 + (done / Math.max(1, total)) * 75),
    });

    const outputBytes = await newDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount: zeroBasedIndices.length }, transfer: [outBuf] };
  },

  async 'remove-pages'(id, { buffer, pagesToRemove }) {
    postProgress(id, 10);
    const sourceDoc = await loadPdfSafe(buffer, 'Password-protected PDFs cannot be modified.');
    const totalPages = sourceDoc.getPageCount();
    for (const p of pagesToRemove) {
      if (typeof p !== 'number' || !Number.isInteger(p) || p < 1 || p > totalPages) {
        throw makeWorkerError('VALIDATION', `Page ${p} is outside document boundaries (1-${totalPages}).`, 'ERR_VALIDATION');
      }
    }
    const remaining = invertPageSelection(pagesToRemove, totalPages);
    if (remaining.length === 0) {
      throw makeWorkerError('VALIDATION', 'Cannot remove all pages from the document. The output must contain at least one page.', 'ERR_VALIDATION');
    }

    const zeroBasedIndices = remaining.map((p) => p - 1);
    const newDoc = await PDFDocument.create();
    await copyPagesInChunks(newDoc, sourceDoc, zeroBasedIndices, {
      chunkSize: CHUNK_SIZE,
      onChunk: (done, total) => postProgress(id, 15 + (done / Math.max(1, total)) * 75),
    });

    const outputBytes = await newDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount: zeroBasedIndices.length }, transfer: [outBuf] };
  },

  async 'split-groups'(id, { buffer, groups, baseName }) {
    postProgress(id, 10);
    const sourceDoc = await loadPdfSafe(buffer, 'Password-protected PDFs cannot be split.');
    const totalPages = sourceDoc.getPageCount();
    const resultFiles = [];
    const zipEntries = [];
    const transfer = [];

    for (let i = 0; i < groups.length; i++) {
      const group = groups[i];
      const zeroBasedIndices = group.pageNumbers.map((p) => {
        if (p < 1 || p > totalPages) {
          throw makeWorkerError('VALIDATION', `Page ${p} is out of bounds.`, 'ERR_VALIDATION');
        }
        return p - 1;
      });

      const subDoc = await PDFDocument.create();
      await copyPagesInChunks(subDoc, sourceDoc, zeroBasedIndices, { chunkSize: CHUNK_SIZE });
      const subBytes = await subDoc.save(SAVE_OPTIONS);
      const fileName = `${baseName}_part_${i + 1}.pdf`;
      const subBuf = toTransferredBuffer(subBytes);
      transfer.push(subBuf);
      resultFiles.push({ name: fileName, buffer: subBuf, pageCount: zeroBasedIndices.length });
      zipEntries.push({ name: fileName, data: new Uint8Array(subBuf), level: 0 });
      postProgress(id, 10 + ((i + 1) / groups.length) * 75);
    }

    const zipBytes = await buildStreamingZipBytes(zipEntries);
    const zipBuf = toTransferredBuffer(zipBytes);
    transfer.push(zipBuf);
    postProgress(id, 100);
    return { result: { files: resultFiles, zipBuffer: zipBuf }, transfer };
  },

  async organize(id, { buffer, newPageOrder, pageRotations }) {
    postProgress(id, 10);
    const sourceDoc = await loadPdfSafe(buffer, 'Password-protected PDFs cannot be reorganized.');
    const totalPages = sourceDoc.getPageCount();
    const zeroBasedIndices = newPageOrder.map((pageNum) => {
      if (typeof pageNum !== 'number' || isNaN(pageNum) || pageNum < 1 || pageNum > totalPages) {
        throw makeWorkerError('VALIDATION', `Invalid page reference "${pageNum}". Valid page numbers range from 1 to ${totalPages}.`, 'ERR_VALIDATION');
      }
      return pageNum - 1;
    });

    const newDoc = await PDFDocument.create();
    for (let start = 0; start < zeroBasedIndices.length; start += CHUNK_SIZE) {
      const slice = zeroBasedIndices.slice(start, start + CHUNK_SIZE);
      const copiedPages = await newDoc.copyPages(sourceDoc, slice);
      for (let j = 0; j < copiedPages.length; j++) {
        const page = copiedPages[j];
        const originalPageNum = newPageOrder[start + j];
        if (pageRotations && typeof pageRotations[originalPageNum] === 'number') {
          const delta = pageRotations[originalPageNum];
          if (delta !== 0) {
            const currentAngle = page.getRotation().angle;
            const newAngle = ((currentAngle + delta) % 360 + 360) % 360;
            page.setRotation(degrees(newAngle));
          }
        }
        newDoc.addPage(page);
      }
      const done = Math.min(zeroBasedIndices.length, start + slice.length);
      postProgress(id, 15 + (done / Math.max(1, zeroBasedIndices.length)) * 75);
      if (done < zeroBasedIndices.length) await yieldToEventLoop();
    }

    const outputBytes = await newDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount: newPageOrder.length }, transfer: [outBuf] };
  },

  async rotate(id, { buffer, options }) {
    const { rotationAngle = 90, direction = 'clockwise', target = 'all', selectedPages = [], pageRotations = null } = options || {};
    postProgress(id, 10);
    // In-place dictionary mutation: never re-parses content streams
    const pdfDoc = await loadPdfSafe(buffer, 'Password-protected PDFs cannot be rotated.');
    const pages = pdfDoc.getPages();
    const totalPages = pages.length;

    if (pageRotations && typeof pageRotations === 'object') {
      const entries = Object.entries(pageRotations);
      for (let i = 0; i < entries.length; i++) {
        const [pageNumStr, deltaAngle] = entries[i];
        const pageNum = parseInt(pageNumStr, 10);
        if (pageNum >= 1 && pageNum <= totalPages && typeof deltaAngle === 'number') {
          const normalizedDelta = ((deltaAngle % 360) + 360) % 360;
          if (normalizedDelta === 0) continue; // skip unchanged pages
          const page = pages[pageNum - 1];
          const currentRotation = page.getRotation().angle;
          page.setRotation(degrees(((currentRotation + normalizedDelta) % 360 + 360) % 360));
        }
        if ((i + 1) % CHUNK_SIZE === 0) {
          postProgress(id, 15 + ((i + 1) / entries.length) * 75);
          await yieldToEventLoop();
        }
      }
    } else {
      const delta = direction === 'counterclockwise'
        ? (360 - (rotationAngle % 360)) % 360
        : rotationAngle % 360;

      if (delta !== 0) {
        const isAll = target === 'all';
        const targetPageSet = isAll ? null : new Set(selectedPages);

        for (let i = 0; i < totalPages; i++) {
          if (isAll || targetPageSet.has(i + 1)) {
            const page = pages[i];
            const currentRotation = page.getRotation().angle;
            page.setRotation(degrees(((currentRotation + delta) % 360 + 360) % 360));
          }
          if ((i + 1) % CHUNK_SIZE === 0) {
            postProgress(id, 15 + ((i + 1) / totalPages) * 75);
            await yieldToEventLoop();
          }
        }
      }
    }

    postProgress(id, 92);
    const outputBytes = await pdfDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount: totalPages }, transfer: [outBuf] };
  },

  async 'compress-structure'(id, { buffer }) {
    postProgress(id, 20);
    const pdfDoc = await loadPdfSafe(buffer, 'Password-protected PDFs cannot be compressed.');
    postProgress(id, 70);
    const outputBytes = await pdfDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf }, transfer: [outBuf] };
  },

  async 'compress-smart'(id, { buffer, originalSize, preset = 'recommended', stripMetadata = false }) {
    postProgress(id, 5);
    const pdfDoc = await loadPdfSafe(buffer, 'Password-protected PDFs cannot be compressed.');
    postProgress(id, 15);

    const analysis = analyzePdfResources(pdfDoc);
    const presetCfg = COMPRESS_PRESETS[preset] || COMPRESS_PRESETS.recommended;

    let replacedCount = 0;
    let savedImageBytes = 0;

    if (analysis.compressibleCount > 0) {
      const concurrency = Math.max(1, Math.min((self.navigator?.hardwareConcurrency || 2) - 1, 4));
      const recompRes = await recompressPdfImages(pdfDoc, analysis, {
        targetDpi: presetCfg.targetDpi,
        quality: presetCfg.quality,
        concurrency,
        onProgress: (done, total) => {
          postProgress(id, 15 + (done / Math.max(1, total)) * 70, { current: done, total });
        },
      });
      replacedCount = recompRes.replacedCount;
      savedImageBytes = recompRes.savedImageBytes;
    }

    if (stripMetadata) {
      stripMetadataAndThumbnails(pdfDoc);
    }

    // If no images were replaced and no metadata was stripped, check if object streams alone help
    postProgress(id, 90);
    const outputBytes = await pdfDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);

    const isMeaningfulReduction = outputBytes.byteLength < originalSize * 0.97;
    const summary = {
      imageCount: analysis.imageCount,
      compressibleCount: analysis.compressibleCount,
      replacedCount,
      savedImageBytes,
      fontCount: analysis.fontCount,
      totalImageBytes: analysis.totalImageBytes,
    };

    if (!isMeaningfulReduction) {
      return {
        result: { alreadyOptimal: true, compressedSize: outputBytes.byteLength, analysis: summary },
        transfer: [],
      };
    }

    const outBuf = toTransferredBuffer(outputBytes);
    return {
      result: { alreadyOptimal: false, buffer: outBuf, compressedSize: outBuf.byteLength, analysis: summary },
      transfer: [outBuf],
    };
  },

  async resize(id, { buffer, options }) {
    const { targetW, targetH, mode = 'contain', pageNumbers } = options;
    postProgress(id, 10);
    // In-place page dictionary + content CTM mutation without embedding whole docs
    const pdfDoc = await loadPdfSafe(buffer, 'Password-protected PDFs cannot be resized.');
    const pages = pdfDoc.getPages();
    const totalPages = pages.length;

    const hasSubset = Array.isArray(pageNumbers) && pageNumbers.length > 0;
    const targetPageSet = hasSubset
      ? new Set(pageNumbers.filter((p) => p >= 1 && p <= totalPages))
      : null;

    for (let i = 0; i < totalPages; i++) {
      if (!hasSubset || targetPageSet.has(i + 1)) {
        resizePageInPlace(pages[i], targetW, targetH, mode);
      }
      if ((i + 1) % CHUNK_SIZE === 0 || i === totalPages - 1) {
        postProgress(id, 15 + ((i + 1) / totalPages) * 75);
        if (i + 1 < totalPages) await yieldToEventLoop();
      }
    }

    const outputBytes = await pdfDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount: totalPages }, transfer: [outBuf] };
  },

  async crop(id, { buffer, options }) {
    const { targetScope = 'all', selectedPages = [], cropBox, perPageCrops } = options;
    postProgress(id, 15);
    const pdfDoc = await loadPdfSafe(buffer, 'Password-protected PDFs cannot be cropped.');
    const pages = pdfDoc.getPages();
    const totalPages = pages.length;

    const isAll = targetScope === 'all';
    const targetPageSet = isAll ? null : new Set(selectedPages);
    if (!isAll && targetPageSet.size === 0) {
      throw makeWorkerError('VALIDATION', 'Select at least one page to apply crop.', 'ERR_VALIDATION');
    }

    for (let i = 0; i < totalPages; i++) {
      const pageNum = i + 1;
      if (!isAll && !targetPageSet.has(pageNum)) continue; // skip unchanged pages
      const page = pages[i];
      const box = perPageCrops?.[pageNum] || cropBox;
      if (!box) continue;
      const { width: pWidth, height: pHeight } = page.getSize();
      const safeX = Math.max(0, Math.min(pWidth - 5, box.x));
      const safeY = Math.max(0, Math.min(pHeight - 5, box.y));
      const safeW = Math.max(5, Math.min(pWidth - safeX, box.width));
      const safeH = Math.max(5, Math.min(pHeight - safeY, box.height));
      page.setCropBox(safeX, safeY, safeW, safeH);

      if ((i + 1) % CHUNK_SIZE === 0 && i + 1 < totalPages) {
        postProgress(id, 15 + ((i + 1) / totalPages) * 75);
        await yieldToEventLoop();
      }
    }

    postProgress(id, 92);
    const outputBytes = await pdfDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount: totalPages }, transfer: [outBuf] };
  },

  async 'add-text-overlay'(id, { buffer, options }) {
    const { text, fontSize = 14, colorHex = '#000000', opacity = 1.0, xPercent = 50, yPercent = 50, alignment = 'center', pageNumbers, rotation = 0 } = options;
    postProgress(id, 10);
    const pdfDoc = await loadPdfSafe(buffer);
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const pages = pdfDoc.getPages();
    const totalPages = pages.length;
    const targetPages = Array.isArray(pageNumbers) && pageNumbers.length > 0
      ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
      : Array.from({ length: totalPages }, (_, i) => i + 1);

    const cleanText = text.trim();
    const textWidth = font.widthOfTextAtSize(cleanText, fontSize);
    const textHeight = font.heightAtSize(fontSize);
    const color = hexToRgb(colorHex);
    const clampedOpacity = Math.max(0.05, Math.min(1.0, opacity));
    const rot = degrees(Number(rotation) || 0);
    const xPct = Math.max(0, Math.min(100, xPercent)) / 100;
    const yPct = Math.max(0, Math.min(100, yPercent)) / 100;
    const posCache = new Map();

    for (let idx = 0; idx < targetPages.length; idx++) {
      const page = pages[targetPages[idx] - 1];
      const { width, height } = page.getSize();
      const dimKey = `${width}x${height}`;
      let coords = posCache.get(dimKey);
      if (!coords) {
        let x = width * xPct;
        let y = height * yPct - textHeight / 2;
        if (alignment === 'center') x -= textWidth / 2;
        else if (alignment === 'right') x -= textWidth;
        coords = {
          x: Math.max(5, Math.min(width - textWidth - 5, x)),
          y: Math.max(5, Math.min(height - textHeight - 5, y)),
        };
        posCache.set(dimKey, coords);
      }
      page.drawText(cleanText, { x: coords.x, y: coords.y, size: fontSize, font, color, opacity: clampedOpacity, rotate: rot });

      if ((idx + 1) % CHUNK_SIZE === 0 && idx + 1 < targetPages.length) {
        postProgress(id, 15 + ((idx + 1) / targetPages.length) * 75);
        await yieldToEventLoop();
      }
    }

    postProgress(id, 92);
    const outputBytes = await pdfDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount: totalPages }, transfer: [outBuf] };
  },

  async 'add-image-overlay'(id, { buffer, imageBytes, imgW, imgH, options }) {
    const { scale = 0.3, opacity = 1.0, xPercent = 50, yPercent = 50, rotation = 0, pageNumbers } = options;
    postProgress(id, 15);
    const pdfDoc = await loadPdfSafe(buffer);
    const embeddedImage = await pdfDoc.embedPng(imageBytes);
    const pages = pdfDoc.getPages();
    const totalPages = pages.length;
    const targetPages = Array.isArray(pageNumbers) && pageNumbers.length > 0
      ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
      : Array.from({ length: totalPages }, (_, i) => i + 1);

    const clampedScale = Math.max(0.05, Math.min(0.9, scale));
    const clampedOpacity = Math.max(0.05, Math.min(1.0, opacity));
    const rot = degrees(Number(rotation) || 0);

    for (let idx = 0; idx < targetPages.length; idx++) {
      const page = pages[targetPages[idx] - 1];
      const { width: pageW, height: pageH } = page.getSize();
      const targetWidth = pageW * clampedScale;
      const targetHeight = targetWidth * (imgH / imgW);
      let x = (pageW * Math.max(0, Math.min(100, xPercent))) / 100 - targetWidth / 2;
      let y = (pageH * Math.max(0, Math.min(100, yPercent))) / 100 - targetHeight / 2;
      x = Math.max(5, Math.min(pageW - targetWidth - 5, x));
      y = Math.max(5, Math.min(pageH - targetHeight - 5, y));
      page.drawImage(embeddedImage, { x, y, width: targetWidth, height: targetHeight, opacity: clampedOpacity, rotate: rot });

      if ((idx + 1) % CHUNK_SIZE === 0 && idx + 1 < targetPages.length) {
        postProgress(id, 15 + ((idx + 1) / targetPages.length) * 75);
        await yieldToEventLoop();
      }
    }

    const outputBytes = await pdfDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount: totalPages }, transfer: [outBuf] };
  },

  async 'edit-pdf'(id, { buffer, annotations, redactedPages = [] }) {
    postProgress(id, 10);
    const pdfDoc = await loadPdfSafe(buffer);
    // Embed font ONCE per document
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    let pages = pdfDoc.getPages();
    const totalPages = pages.length;

    // 1. Replace any rasterized redacted pages first (zero surviving text operators)
    const rasterizedPageSet = new Set();
    for (const rp of redactedPages) {
      const idx = rp.pageNumber - 1;
      if (idx < 0 || idx >= pages.length) continue;
      const { width: fallbackW, height: fallbackH } = pages[idx].getSize();
      const pageW = rp.width || fallbackW;
      const pageH = rp.height || fallbackH;
      const embeddedJpg = await pdfDoc.embedJpg(rp.jpegBytes);
      pdfDoc.removePage(idx);
      const freshPage = pdfDoc.insertPage(idx, [pageW, pageH]);
      freshPage.drawImage(embeddedJpg, { x: 0, y: 0, width: pageW, height: pageH });
      rasterizedPageSet.add(rp.pageNumber);
    }
    pages = pdfDoc.getPages();

    // 2. Fallback operator-level redaction if any redact annotations weren't rasterized
    const redactAnnotations = annotations.filter((a) => a.type === 'redact');
    if (redactAnnotations.length > 0) {
      const rectsByPage = new Map();
      for (const ann of redactAnnotations) {
        const targetPages = Array.isArray(ann.pageNumbers) && ann.pageNumbers.length > 0
          ? ann.pageNumbers.filter((p) => p >= 1 && p <= totalPages)
          : Array.from({ length: totalPages }, (_, i) => i + 1);
        for (const pageNum of targetPages) {
          if (rasterizedPageSet.has(pageNum)) continue;
          if (!rectsByPage.has(pageNum)) rectsByPage.set(pageNum, []);
          const page = pages[pageNum - 1];
          const { width: pageW, height: pageH } = page.getSize();
          rectsByPage.get(pageNum).push(computeRedactRect(pageW, pageH, ann));
        }
      }
      for (const [pageNum, rects] of rectsByPage.entries()) {
        const page = pages[pageNum - 1];
        stripPageTextUnderRects(pdfDoc, page, rects);
        for (const rect of rects) {
          page.drawRectangle({
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
            color: rgb(0, 0, 0),
          });
        }
      }
    }

    for (let aIdx = 0; aIdx < annotations.length; aIdx++) {
      const ann = annotations[aIdx];
      if (ann.type === 'redact') {
        postProgress(id, 15 + ((aIdx + 1) / annotations.length) * 75);
        continue;
      }
      const { type = 'text', text = '', imageData = null, fontSize = 16, colorHex = '#000000', opacity = 1.0, xPercent = 50, yPercent = 50, scale = 0.25, rotation = 0, pageNumbers = null } = ann;
      const targetPages = Array.isArray(pageNumbers) && pageNumbers.length > 0
        ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
        : Array.from({ length: totalPages }, (_, i) => i + 1);

      if (type === 'image' && imageData) {
        const embeddedImage = await pdfDoc.embedPng(imageData.pngBytes);
        for (let idx = 0; idx < targetPages.length; idx++) {
          const page = pages[targetPages[idx] - 1];
          const { width: pageW, height: pageH } = page.getSize();
          const targetWidth = pageW * Math.max(0.05, Math.min(0.9, scale));
          const targetHeight = targetWidth * (imageData.height / imageData.width);
          const x = (pageW * Math.max(0, Math.min(100, xPercent))) / 100 - targetWidth / 2;
          const y = (pageH * Math.max(0, Math.min(100, yPercent))) / 100 - targetHeight / 2;
          page.drawImage(embeddedImage, {
            x, y, width: targetWidth, height: targetHeight,
            opacity: Math.max(0.05, Math.min(1.0, opacity)),
            rotate: degrees(Number(rotation) || 0),
          });
          if ((idx + 1) % CHUNK_SIZE === 0) await yieldToEventLoop();
        }
      } else if (type === 'text' && text && text.trim()) {
        const cleanText = text.trim();
        const textWidth = font.widthOfTextAtSize(cleanText, fontSize);
        const textHeight = font.heightAtSize(fontSize);
        const color = hexToRgb(colorHex);
        const clampedOpacity = Math.max(0.05, Math.min(1.0, opacity));
        const rot = degrees(Number(rotation) || 0);
        for (let idx = 0; idx < targetPages.length; idx++) {
          const page = pages[targetPages[idx] - 1];
          const { width: pageW, height: pageH } = page.getSize();
          const x = (pageW * Math.max(0, Math.min(100, xPercent))) / 100 - textWidth / 2;
          const y = (pageH * Math.max(0, Math.min(100, yPercent))) / 100 - textHeight / 2;
          page.drawText(cleanText, { x, y, size: fontSize, font, color, opacity: clampedOpacity, rotate: rot });
          if ((idx + 1) % CHUNK_SIZE === 0) await yieldToEventLoop();
        }
      }
      postProgress(id, 15 + ((aIdx + 1) / annotations.length) * 75);
    }

    const outputBytes = await pdfDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount: totalPages }, transfer: [outBuf] };
  },

  async 'add-page-numbers'(id, { buffer, options }) {
    const { position = 'bottom-center', startNumber = 1, numberingOffset = 0, format = 'number', prefix = '', suffix = '', excludePages = [], pageNumbers, margin = 24, fontSize = 10, colorHex = '#475569' } = options;
    postProgress(id, 10);
    const pdfDoc = await loadPdfSafe(buffer);
    // Embed font ONCE per document & precompute textHeight
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const textHeight = font.heightAtSize(fontSize);
    const color = hexToRgb(colorHex);
    const m = Math.max(8, Math.min(72, Number(margin)));
    const pages = pdfDoc.getPages();
    const totalPages = pages.length;

    const targetPageSet = new Set(
      Array.isArray(pageNumbers) && pageNumbers.length > 0
        ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
        : Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => !excludePages.includes(p))
    );

    const activeCount = targetPageSet.size;
    let currentCountIndex = 0;

    for (let i = 0; i < totalPages; i++) {
      const pageNum = i + 1;
      if (!targetPageSet.has(pageNum)) continue;
      const calculatedNum = Number(startNumber) + currentCountIndex + Number(numberingOffset);
      currentCountIndex++;
      const page = pages[i];
      const box = typeof page.getCropBox === 'function' ? page.getCropBox() : { x: 0, y: 0, ...page.getSize() };
      const { x: boxX, y: boxY, width, height } = box;
      let coreText = `${calculatedNum}`;
      if (format === 'page-n') coreText = `Page ${calculatedNum}`;
      else if (format === 'n-of-total') coreText = `Page ${calculatedNum} of ${activeCount}`;
      const label = `${prefix}${coreText}${suffix}`;
      try {
        font.encodeText(label);
      } catch {
        throw makeWorkerError('VALIDATION', 'Page number prefix/suffix contains unsupported non-Latin characters for standard PDF fonts.', 'ERR_VALIDATION');
      }
      const textWidth = font.widthOfTextAtSize(label, fontSize);
      let x = boxX + (width - textWidth) / 2;
      let y = boxY + m;
      if (position === 'bottom-left') { x = boxX + m; y = boxY + m; }
      else if (position === 'bottom-right') { x = boxX + width - textWidth - m; y = boxY + m; }
      else if (position === 'top-center') { x = boxX + (width - textWidth) / 2; y = boxY + height - m - textHeight; }
      else if (position === 'top-left') { x = boxX + m; y = boxY + height - m - textHeight; }
      else if (position === 'top-right') { x = boxX + width - textWidth - m; y = boxY + height - m - textHeight; }
      x = Math.max(boxX + m, Math.min(boxX + width - textWidth - m, x));
      y = Math.max(boxY + m, Math.min(boxY + height - textHeight - m, y));
      page.drawText(label, { x, y, size: fontSize, font, color });

      if ((i + 1) % CHUNK_SIZE === 0 && i + 1 < totalPages) {
        postProgress(id, 15 + ((i + 1) / totalPages) * 75);
        await yieldToEventLoop();
      }
    }

    postProgress(id, 92);
    const outputBytes = await pdfDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount: totalPages }, transfer: [outBuf] };
  },

  async 'add-watermark'(id, { buffer, imageData, options }) {
    const { type = 'text', watermarkText, fontSize = 48, rotationDegrees = 45, opacity = 0.25, colorHex = '#64748b', position = 'center', pageNumbers } = options;
    postProgress(id, 10);
    const pdfDoc = await loadPdfSafe(buffer);
    const pages = pdfDoc.getPages();
    const totalPages = pages.length;
    const targetPages = Array.isArray(pageNumbers) && pageNumbers.length > 0
      ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
      : Array.from({ length: totalPages }, (_, i) => i + 1);
    const cleanOpacity = Math.max(0.05, Math.min(1.0, Number(opacity)));
    const rotAngle = degrees(Number(rotationDegrees) || 0);
    const posCache = new Map();

    if (type === 'image' || imageData) {
      const embeddedImage = await pdfDoc.embedPng(imageData.pngBytes);
      const aspect = imageData.height / imageData.width;
      for (let idx = 0; idx < targetPages.length; idx++) {
        const page = pages[targetPages[idx] - 1];
        const { width, height } = page.getSize();
        const dimKey = `${width}x${height}`;
        let layout = posCache.get(dimKey);
        if (!layout) {
          const targetW = width * 0.45;
          const targetH = targetW * aspect;
          const centerY = position === 'top' ? height * 0.75 : position === 'bottom' ? height * 0.25 : height / 2;
          layout = { x: width / 2 - targetW / 2, y: centerY - targetH / 2, w: targetW, h: targetH };
          posCache.set(dimKey, layout);
        }
        page.drawImage(embeddedImage, { x: layout.x, y: layout.y, width: layout.w, height: layout.h, opacity: cleanOpacity, rotate: rotAngle });
        if ((idx + 1) % CHUNK_SIZE === 0 && idx + 1 < targetPages.length) {
          postProgress(id, 15 + ((idx + 1) / targetPages.length) * 75);
          await yieldToEventLoop();
        }
      }
    } else {
      // Embed font ONCE and precompute textWidth & textHeight ONCE
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const color = hexToRgb(colorHex);
      const cleanText = watermarkText.trim();
      const textWidth = font.widthOfTextAtSize(cleanText, fontSize);
      const textHeight = font.heightAtSize(fontSize);

      for (let idx = 0; idx < targetPages.length; idx++) {
        const page = pages[targetPages[idx] - 1];
        const { width, height } = page.getSize();
        const dimKey = `${width}x${height}`;
        let layout = posCache.get(dimKey);
        if (!layout) {
          const centerY = position === 'top' ? height * 0.75 : position === 'bottom' ? height * 0.25 : height / 2;
          layout = { x: width / 2 - textWidth / 2, y: centerY - textHeight / 2 };
          posCache.set(dimKey, layout);
        }
        page.drawText(cleanText, { x: layout.x, y: layout.y, size: fontSize, font, color, opacity: cleanOpacity, rotate: rotAngle });
        if ((idx + 1) % CHUNK_SIZE === 0 && idx + 1 < targetPages.length) {
          postProgress(id, 15 + ((idx + 1) / targetPages.length) * 75);
          await yieldToEventLoop();
        }
      }
    }

    postProgress(id, 92);
    const outputBytes = await pdfDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount: totalPages }, transfer: [outBuf] };
  },

  async 'images-to-pdf'(id, { images, options }) {
    const { pageSize = 'A4', orientation = 'portrait', margin = 20, fitMode = 'contain' } = options;
    const presets = {
      A4: { width: PageSizes.A4[0], height: PageSizes.A4[1] },
      Letter: { width: PageSizes.Letter[0], height: PageSizes.Letter[1] },
    };
    const pdfDoc = await PDFDocument.create();

    for (let i = 0; i < images.length; i++) {
      const { width: imgW, height: imgH, bytes, format } = images[i];
      const embeddedImage = format === 'jpeg' ? await pdfDoc.embedJpg(bytes) : await pdfDoc.embedPng(bytes);

      let pageWidth = 0;
      let pageHeight = 0;
      if (pageSize === 'Fit' || fitMode === 'original') {
        pageWidth = imgW;
        pageHeight = imgH;
      } else {
        const preset = presets[pageSize] || presets.A4;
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
      postProgress(id, 10 + ((i + 1) / images.length) * 80);
      if ((i + 1) % CHUNK_SIZE === 0 && i + 1 < images.length) await yieldToEventLoop();
    }

    const outputBytes = await pdfDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount: images.length }, transfer: [outBuf] };
  },

  async 'html-to-pdf'(id, { blocks, options }) {
    postProgress(id, 15);
    const { renderHtmlBlocksToPdfDoc } = await import('@/operations/html-pdf-layout.js');
    const pdfDoc = await PDFDocument.create();
    const fonts = {
      regular: await pdfDoc.embedFont(StandardFonts.Helvetica),
      bold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
      italic: await pdfDoc.embedFont(StandardFonts.HelveticaOblique),
      mono: await pdfDoc.embedFont(StandardFonts.Courier),
    };

    const pageCount = await renderHtmlBlocksToPdfDoc(pdfDoc, blocks, options, fonts, rgb, {
      chunkSize: CHUNK_SIZE,
      onProgress: (percent) => postProgress(id, percent),
      yieldFn: yieldToEventLoop,
    });

    const outputBytes = await pdfDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount }, transfer: [outBuf] };
  },

  async 'assemble-assignment'(id, { pdfBuffers = [], pdfNames = [], pageDescriptors = [], pageSize = 'A4' }) {
    if (!Array.isArray(pageDescriptors) || pageDescriptors.length === 0) {
      throw makeWorkerError('VALIDATION', 'At least one page is required to generate the assignment PDF.', 'ERR_EMPTY_PAGES');
    }

    postProgress(id, 5, 'Initializing document compiler');
    const outputDoc = await PDFDocument.create();
    const targetDims = pageSize === 'Letter' ? PageSizes.Letter : PageSizes.A4;
    const targetW = targetDims[0];
    const targetH = targetDims[1];
    const margin = 20;
    const availW = targetW - margin * 2;
    const availH = targetH - margin * 2;

    // Bound parsed source PDFDocument cache (max 2 open PDFs) to limit peak worker RAM
    const sourceDocCache = new Map();
    const total = pageDescriptors.length;

    try {
      for (let i = 0; i < total; i++) {
        const desc = pageDescriptors[i];
        const rotationAngle = Number(desc.rotationAngle) || 0;

        if (desc.sourceType === 'image') {
          const embeddedImg = await outputDoc.embedPng(desc.pngBytes);
          const page = outputDoc.addPage([targetW, targetH]);
          const scale = Math.min(availW / desc.width, availH / desc.height);
          const drawW = desc.width * scale;
          const drawH = desc.height * scale;
          page.drawImage(embeddedImg, {
            x: margin + (availW - drawW) / 2,
            y: margin + (availH - drawH) / 2,
            width: drawW,
            height: drawH,
          });
          if (rotationAngle !== 0) {
            page.setRotation(degrees(rotationAngle));
          }
        } else if (desc.sourceType === 'pdf') {
          const pdfIdx = desc.pdfIdx;
          const buf = pdfBuffers[pdfIdx];
          const fileName = pdfNames[pdfIdx] || 'document.pdf';
          if (!buf) {
            throw makeWorkerError('PROCESSING', `Missing source PDF buffer for "${fileName}".`, 'ERR_MISSING_BUFFER');
          }
          let srcDoc = sourceDocCache.get(pdfIdx);
          if (!srcDoc) {
            if (sourceDocCache.size >= 2) {
              const oldestKey = sourceDocCache.keys().next().value;
              sourceDocCache.delete(oldestKey);
            }
            srcDoc = await loadPdfSafe(
              buf,
              `"${fileName}" is password-protected and cannot be compiled.`,
              fileName,
              `"${fileName}" is corrupted.`
            );
            sourceDocCache.set(pdfIdx, srcDoc);
          }

          const zeroIndex = desc.sourcePageIndex - 1;
          if (zeroIndex < 0 || zeroIndex >= srcDoc.getPageCount()) {
            throw makeWorkerError(
              'VALIDATION',
              `Invalid page index ${desc.sourcePageIndex} for source file "${fileName}".`,
              'ERR_PAGE_INDEX'
            );
          }

          const [copiedPage] = await outputDoc.copyPages(srcDoc, [zeroIndex]);
          if (rotationAngle !== 0) {
            const existingAngle = copiedPage.getRotation().angle || 0;
            copiedPage.setRotation(degrees((existingAngle + rotationAngle) % 360));
          }
          outputDoc.addPage(copiedPage);
        } else {
          throw makeWorkerError('UNSUPPORTED', `Unsupported source type "${String(desc.sourceType)}".`, 'ERR_UNSUPPORTED_SOURCE');
        }

        const pct = 10 + ((i + 1) / total) * 80;
        postProgress(id, pct, `Processing page ${i + 1} of ${total} (${desc.sourceType})`);
        if ((i + 1) % CHUNK_SIZE === 0 && i + 1 < total) {
          await yieldToEventLoop();
        }
      }
    } finally {
      sourceDocCache.clear();
    }

    const pageCount = outputDoc.getPageCount();
    if (pageCount === 0) {
      throw makeWorkerError('PROCESSING', 'No pages were assembled into the output PDF.', 'ERR_EMPTY_OUTPUT');
    }

    postProgress(id, 95, 'Saving assembled PDF stream');
    const outputBytes = await outputDoc.save(SAVE_OPTIONS);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(outputBytes);
    return { result: { buffer: outBuf, pageCount }, transfer: [outBuf] };
  },
};

self.onmessage = async (event) => {
  if (event.origin && event.origin !== self.location.origin) {
    return;
  }
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  const { id, op, payload } = data;
  const hasValidId = (typeof id === 'string' && id.length > 0) || (typeof id === 'number' && Number.isFinite(id));
  if (!hasValidId || typeof op !== 'string' || !Object.hasOwn(HANDLERS, op) || !payload || typeof payload !== 'object') {
    if (hasValidId) {
      self.postMessage({
        id,
        type: 'error',
        error: makeWorkerError('UNSUPPORTED', `Invalid or unknown worker operation: ${String(op)}`, 'ERR_UNKNOWN_OP'),
      });
    }
    return;
  }
  const handler = HANDLERS[op];

  try {
    const { result, transfer } = await handler(id, payload);
    self.postMessage({ id, type: 'result', data: result }, transfer || []);
  } catch (err) {
    const workerErr = err && err.category
      ? err
      : makeWorkerError('PROCESSING', (err && err.message) || 'Worker operation failed.', 'ERR_WORKER_OP');
    self.postMessage({ id, type: 'error', error: workerErr });
  }
};
