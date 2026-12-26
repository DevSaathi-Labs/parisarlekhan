/**
 * @fileoverview Lazy-loaded OCR engine using tesseract.js (WASM) in Web Workers.
 * Only loaded when the user explicitly requests OCR on a scanned PDF.
 * Renders pages at 200 DPI (capped at 16 MP) via pdf.js and extracts structured text blocks.
 */

import { getPdfjs } from '@/utils/pdf-loader.js';
import { retryImport } from '@/utils/chunk-error.js';
import { AppError } from '@/utils/error-model.js';

export const OCR_LANGUAGES = Object.freeze([
  { code: 'eng', label: 'English' },
  { code: 'hin', label: 'Hindi' },
  { code: 'fra', label: 'French' },
  { code: 'deu', label: 'German' },
  { code: 'spa', label: 'Spanish' },
]);

const OCR_SCALE = 200 / 72; // 200 DPI
const MAX_CANVAS_PIXELS = 16_000_000;
let activeOcrRun = false;

/**
 * Runs client-side OCR at 200 DPI on a scanned PDF file using lazy-loaded tesseract.js.
 *
 * @param {File | Blob} file
 * @param {Object} [options]
 * @param {string} [options.language='eng']
 * @param {AbortSignal} [options.signal]
 * @param {string} [options.workerPath]
 * @param {string} [options.corePath]
 * @param {string} [options.langPath]
 * @param {(progress: { current: number, total: number, percent: number }) => void} [options.onProgress]
 * @returns {Promise<{ numPages: number, pages: Array<{ pageNumber: number, blocks: any[], textItemsCount: number }>, warnings: string[], isScanned: boolean, hasMultiColumn: boolean }>}
 */
export async function runOcrOnScannedPdf(file, options = {}) {
  const { language = 'eng', signal, onProgress, workerPath, corePath, langPath } = options;

  if (!file) throw AppError.validation('A valid PDF file is required for OCR.');
  if (signal?.aborted) throw AppError.cancellation('OCR was cancelled.');
  if (activeOcrRun) {
    throw AppError.validation('Another OCR job is already running. Please wait for it to finish.');
  }
  activeOcrRun = true;

  try {
    const [{ createWorker }, pdfjs] = await Promise.all([
      retryImport(() => import('tesseract.js'), 3),
      getPdfjs(),
    ]);

    if (signal?.aborted) throw AppError.cancellation('OCR was cancelled.');

    let buffer = await file.arrayBuffer();
    const pdfDoc = await pdfjs.getDocument({ data: buffer }).promise;
    buffer = null;

    const numPages = pdfDoc.numPages;
    const pages = [];
    const workerOptions = {
      ...(workerPath ? { workerPath } : {}),
      ...(corePath ? { corePath } : {}),
      ...(langPath ? { langPath } : {}),
    };
    const worker = await createWorker(language, 1, workerOptions);

    try {
      for (let p = 1; p <= numPages; p++) {
        if (signal?.aborted) throw AppError.cancellation('OCR was cancelled.');

        const pageProxy = await pdfDoc.getPage(p);
        try {
          let viewport = pageProxy.getViewport({ scale: OCR_SCALE });
          const px = viewport.width * viewport.height;
          if (px > MAX_CANVAS_PIXELS) {
            viewport = pageProxy.getViewport({ scale: OCR_SCALE * Math.sqrt(MAX_CANVAS_PIXELS / px) });
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await pageProxy.render({ canvasContext: ctx, viewport }).promise;

          const { data } = await worker.recognize(canvas);
          canvas.width = 0;
          canvas.height = 0;

          const lines = (data?.text || '')
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);

          const blocks = lines.map((text) => ({ type: 'paragraph', text }));
          pages.push({
            pageNumber: p,
            blocks,
            textItemsCount: lines.length,
          });
        } finally {
          if (pageProxy?.cleanup) {
            try { pageProxy.cleanup(); } catch { /* ignore */ }
          }
        }

        onProgress?.({
          current: p,
          total: numPages,
          percent: Math.round((p / numPages) * 100),
        });
      }
    } finally {
      try { await worker.terminate(); } catch { /* ignore */ }
      try { await pdfDoc.destroy(); } catch { /* ignore */ }
    }

    return {
      numPages,
      pages,
      warnings: [`OCR completed at 200 DPI (${language}). Review extracted text for accuracy.`],
      isScanned: false,
      hasMultiColumn: false,
    };
  } finally {
    activeOcrRun = false;
  }
}
