/**
 * @fileoverview Module Web Worker for `pdfjs-dist` parsing, layout extraction,
 * OffscreenCanvas rasterization, and OpenXML (DOCX/PPTX/XLSX) generation via `fflate`.
 */

import {
  extractPageTextItems,
  reconstructSemanticBlocks,
  computeMedianFontHeight,
  detectColumnsHistogram,
} from '@/operations/office/pdf-layout-extractor.js';
import { buildDocxBytes } from '@/operations/office/docx-builder.js';
import { buildPptxBytes } from '@/operations/office/pptx-builder.js';
import { buildXlsxBytes } from '@/operations/office/xlsx-builder.js';
import { buildStreamingZipBytes } from '@/utils/streaming-zip.js';

let pdfjsInstance = null;

async function getWorkerPdfjs() {
  if (pdfjsInstance) return pdfjsInstance;
  const pdfjs = await import('pdfjs-dist');
  const origin = typeof self !== 'undefined' && self.location ? self.location.origin : '';
  pdfjs.GlobalWorkerOptions.workerSrc = `${origin}/workers/pdf.worker.4.10.38.min.mjs`;
  pdfjsInstance = pdfjs;
  return pdfjsInstance;
}

function postProgress(id, percent, detail) {
  self.postMessage({ id, type: 'progress', percent: Math.max(0, Math.min(100, Math.round(percent))), detail });
}

function makeWorkerError(category, userMessage, diagnosticCode) {
  return { category, userMessage, diagnosticCode };
}

function toTransferredBuffer(uint8) {
  const copy = new Uint8Array(uint8);
  return copy.buffer;
}

const HANDLERS = {
  async 'parse-office-model'(id, { buffer }) {
    postProgress(id, 5, { current: 0, total: 0 });
    const pdfjs = await getWorkerPdfjs();
    let loadingTask;
    let pdfDoc;
    try {
      loadingTask = pdfjs.getDocument({ data: buffer });
      loadingTask.onPassword = (cb) => cb(new Error('PASSWORD_PROTECTED'));
      pdfDoc = await loadingTask.promise;
    } catch (err) {
      const msg = (err?.message || '').toLowerCase();
      if (msg.includes('password') || msg.includes('encrypted') || err?.name === 'PasswordException') {
        throw makeWorkerError('UNSUPPORTED', 'PDF is password-protected or encrypted. Please remove password first.', 'ERR_PASSWORD_PROTECTED');
      }
      throw makeWorkerError('PROCESSING', 'Failed to parse PDF document structure.', 'ERR_PDF_PARSE_FAILED');
    }

    try {
      const numPages = pdfDoc.numPages;
      const pages = new Array(numPages);
      const warnings = [];
      let totalTextCount = 0;
      let hasMultiColumn = false;
      let cachedMedianFontHeight = null;

      // Bounded concurrency = 4 pages at a time, freeing each page with page.cleanup()
      const CONCURRENCY = 4;
      for (let start = 1; start <= numPages; start += CONCURRENCY) {
        const end = Math.min(numPages, start + CONCURRENCY - 1);
        const batchNums = [];
        for (let p = start; p <= end; p++) batchNums.push(p);

        const rawPages = await Promise.all(
          batchNums.map(async (p) => {
            const pageProxy = await pdfDoc.getPage(p);
            try {
              return { pageNumber: p, ...(await extractPageTextItems(pageProxy)) };
            } finally {
              if (pageProxy?.cleanup) {
                try { pageProxy.cleanup(); } catch { /* ignore */ }
              }
            }
          })
        );

        // Cache document-wide median font height from first batch
        if (cachedMedianFontHeight === null) {
          const sampleItems = rawPages.flatMap((r) => r.items);
          cachedMedianFontHeight = computeMedianFontHeight(sampleItems);
        }

        for (const r of rawPages) {
          totalTextCount += r.items.length;
          if (!r.hasText) {
            warnings.push(`Page ${r.pageNumber} appears to be an image-only or scanned page with no digital text stream.`);
          }
          if (!hasMultiColumn && detectColumnsHistogram(r.items, r.width)) {
            hasMultiColumn = true;
          }
          const blocks = reconstructSemanticBlocks(r.items, { medianFontHeight: cachedMedianFontHeight });
          pages[r.pageNumber - 1] = {
            pageNumber: r.pageNumber,
            blocks,
            textItemsCount: r.items.length,
          };
        }

        postProgress(id, 10 + (end / numPages) * 85, { current: end, total: numPages });
      }

      if (hasMultiColumn) {
        warnings.unshift(
          'Multi-column layout detected. Text is extracted in reading order, and complex column alignments may need minor manual adjustment.'
        );
      }

      const isScanned = totalTextCount === 0;
      if (isScanned) {
        warnings.push(
          'Document contains no digital text streams. Use the OCR option below to extract text at 200 DPI.'
        );
      }
      postProgress(id, 100, { current: numPages, total: numPages });
      return { result: { numPages, pages, warnings, isScanned, hasMultiColumn }, transfer: [] };
    } finally {
      try { await pdfDoc.destroy(); } catch { /* ignore */ }
    }
  },

  async 'build-docx'(id, { pages, title }) {
    postProgress(id, 30);
    const bytes = await buildDocxBytes(pages, { title: title || 'Converted Document' });
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(bytes);
    return { result: { buffer: outBuf }, transfer: [outBuf] };
  },

  async 'build-pptx'(id, { pages, title, buffer = null, conversionMode = 'fast' }) {
    postProgress(id, 10);
    let slideImages = null;

    if (conversionMode === 'best' && buffer && typeof OffscreenCanvas !== 'undefined') {
      const pdfjs = await getWorkerPdfjs();
      const doc = await pdfjs.getDocument({ data: buffer, stopAtErrors: false }).promise;
      const canvas = new OffscreenCanvas(1, 1);
      const ctx = canvas.getContext('2d');
      slideImages = [];

      try {
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          try {
            const viewport = page.getViewport({ scale: 1.5 });
            const w = Math.max(1, Math.ceil(viewport.width));
            const h = Math.max(1, Math.ceil(viewport.height));
            if (canvas.width !== w || canvas.height !== h) {
              canvas.width = w;
              canvas.height = h;
            }
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
            await page.render({ canvasContext: ctx, viewport }).promise;
            const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
            slideImages.push(new Uint8Array(await blob.arrayBuffer()));
          } finally {
            if (page?.cleanup) {
              try { page.cleanup(); } catch { /* ignore */ }
            }
          }
          postProgress(id, 10 + (i / doc.numPages) * 70, { current: i, total: doc.numPages });
        }
      } finally {
        canvas.width = 0;
        canvas.height = 0;
        try { await doc.destroy(); } catch { /* ignore */ }
      }
    }

    postProgress(id, 85);
    const bytes = await buildPptxBytes(pages, { title: title || 'Converted Presentation', slideImages });
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(bytes);
    return { result: { buffer: outBuf }, transfer: [outBuf] };
  },

  async 'build-xlsx'(id, { sheets }) {
    postProgress(id, 30);
    const bytes = await buildXlsxBytes(sheets);
    postProgress(id, 100);
    const outBuf = toTransferredBuffer(bytes);
    return { result: { buffer: outBuf }, transfer: [outBuf] };
  },

  async 'render-pdf-to-images'(id, { buffer, options, baseName }) {
    if (typeof OffscreenCanvas === 'undefined') {
      throw makeWorkerError('UNSUPPORTED', 'OffscreenCanvas not available in worker.', 'ERR_NO_OFFSCREEN_CANVAS');
    }
    const { format = 'png', scale = 2.0, quality = 0.85, pageNumbers, skipZip = false } = options;
    const boundedScale = Math.min(Math.max(scale, 1.0), 3.0);
    const MAX_CANVAS_PIXELS = 16_000_000;
    const pdfjs = await getWorkerPdfjs();
    let loadingTask;
    let doc;

    try {
      loadingTask = pdfjs.getDocument({ data: buffer, stopAtErrors: false });
      loadingTask.onPassword = (cb) => cb(new Error('PASSWORD_PROTECTED'));
      doc = await loadingTask.promise;
    } catch (err) {
      const msg = (err?.message || '').toLowerCase();
      if (msg.includes('password') || err?.name === 'PasswordException') {
        throw makeWorkerError('UNSUPPORTED', 'Password-protected PDFs cannot be converted to images.', 'ERR_PASSWORD_PROTECTED');
      }
      throw makeWorkerError('PROCESSING', err?.message || 'Failed to parse PDF.', 'ERR_PDF_TO_IMG');
    }

    const canvas = new OffscreenCanvas(1, 1);
    const ctx = canvas.getContext('2d');

    try {
      const totalPages = doc.numPages;
      const pagesToConvert = Array.isArray(pageNumbers) && pageNumbers.length > 0
        ? pageNumbers.filter((p) => p >= 1 && p <= totalPages)
        : Array.from({ length: totalPages }, (_, i) => i + 1);

      if (pagesToConvert.length === 0) {
        throw makeWorkerError('VALIDATION', 'No valid pages selected for conversion.', 'ERR_VALIDATION');
      }

      const extension = format === 'jpeg' ? 'jpg' : 'png';
      const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
      const images = [];
      const zipEntries = [];
      const transfer = [];

      for (let i = 0; i < pagesToConvert.length; i++) {
        const pageNum = pagesToConvert[i];
        const page = await doc.getPage(pageNum);
        try {
          let viewport = page.getViewport({ scale: boundedScale });
          const pixelCount = viewport.width * viewport.height;
          if (pixelCount > MAX_CANVAS_PIXELS) {
            viewport = page.getViewport({ scale: boundedScale * Math.sqrt(MAX_CANVAS_PIXELS / pixelCount) });
          }

          const targetW = Math.max(1, Math.ceil(viewport.width));
          const targetH = Math.max(1, Math.ceil(viewport.height));
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
          await page.render({ canvasContext: ctx, viewport }).promise;

          const blob = await canvas.convertToBlob({
            type: mimeType,
            quality: format === 'jpeg' ? quality : undefined,
          });

          const imgBuf = await blob.arrayBuffer();
          const imageName = `${baseName}_page_${pageNum}.${extension}`;
          transfer.push(imgBuf);
          images.push({ pageNumber: pageNum, name: imageName, buffer: imgBuf, mimeType });
          if (!skipZip && pagesToConvert.length > 1) {
            zipEntries.push({ name: imageName, data: new Uint8Array(imgBuf), level: 0 });
          }
        } finally {
          if (page?.cleanup) {
            try { page.cleanup(); } catch { /* ignore */ }
          }
        }
        postProgress(id, 5 + ((i + 1) / pagesToConvert.length) * 85, { current: i + 1, total: pagesToConvert.length });
      }

      let zipBuf = null;
      if (!skipZip && zipEntries.length > 1) {
        const zipBytes = await buildStreamingZipBytes(zipEntries);
        zipBuf = toTransferredBuffer(zipBytes);
        transfer.push(zipBuf);
      }
      postProgress(id, 100);
      return { result: { images, zipBuffer: zipBuf }, transfer };
    } finally {
      canvas.width = 0;
      canvas.height = 0;
      if (doc) {
        try { await doc.destroy(); } catch { /* ignore */ }
      }
    }
  },

  async 'compress-rasterize'(id, { buffer, options }) {
    if (typeof OffscreenCanvas === 'undefined') {
      throw makeWorkerError('UNSUPPORTED', 'OffscreenCanvas not available in worker.', 'ERR_NO_OFFSCREEN_CANVAS');
    }
    const { quality = 0.75, scale = 1.2 } = options;
    const pdfjs = await getWorkerPdfjs();
    const { PDFDocument } = await import('pdf-lib');

    const doc = await pdfjs.getDocument({ data: buffer }).promise;
    try {
      const totalPages = doc.numPages;
      const newPdfDoc = await PDFDocument.create();
      const boundedScale = Math.min(Math.max(scale, 0.8), 1.5);
      const boundedQuality = Math.min(Math.max(quality, 0.3), 0.9);

      for (let i = 0; i < totalPages; i++) {
        const page = await doc.getPage(i + 1);
        try {
          const viewport = page.getViewport({ scale: boundedScale });
          const canvas = new OffscreenCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;
          const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: boundedQuality });
          canvas.width = 0;
          canvas.height = 0;

          const jpgBuf = await blob.arrayBuffer();
          const embeddedJpg = await newPdfDoc.embedJpg(new Uint8Array(jpgBuf));
          const unscaled = page.getViewport({ scale: 1.0 });
          const newPage = newPdfDoc.addPage([unscaled.width, unscaled.height]);
          newPage.drawImage(embeddedJpg, { x: 0, y: 0, width: unscaled.width, height: unscaled.height });
        } finally {
          if (page?.cleanup) {
            try { page.cleanup(); } catch { /* ignore */ }
          }
        }
        postProgress(id, 5 + ((i + 1) / totalPages) * 85, { current: i + 1, total: totalPages });
      }

      const outputBytes = await newPdfDoc.save({ useObjectStreams: true, addDefaultPage: false });
      postProgress(id, 100);
      const outBuf = toTransferredBuffer(outputBytes);
      return { result: { buffer: outBuf }, transfer: [outBuf] };
    } finally {
      try { await doc.destroy(); } catch { /* ignore */ }
    }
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
