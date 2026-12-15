/**
 * @fileoverview Pure browser-side Sandboxed HTML to PDF converter.
 */

import { AppError } from '@/utils/error-model.js';
import { retryImport } from '@/utils/chunk-error.js';
import { logger } from '@/utils/logger.js';
import { measureAsync, measureSync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfLibPool, hasWorkerSupport } from '@/workers/pool-registry.js';

export function sanitizeHtml(rawHtml) {
  if (!rawHtml || typeof rawHtml !== 'string') {
    return '';
  }

  let cleaned = rawHtml
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, '')
    .replace(/<\/?(object|embed|applet|iframe|base|meta|link)\b[^>]*>/gi, '')
    .replace(/@import\s+[^;]+;/gi, '')
    .replace(/expression\s*\(|behavior\s*:/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*[^>\s]+/gi, '')
    .replace(/(href|src|action|formaction)\s*=\s*(['"])\s*(javascript|vbscript|data:\s*text\/html):.*?\2/gi, '$1="#"');

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(cleaned, 'text/html');
    const forbidden = doc.querySelectorAll('script, noscript, iframe, object, embed, applet, base, meta, link');
    forbidden.forEach((el) => el.remove());

    const allEls = doc.querySelectorAll('*');
    allEls.forEach((el) => {
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim().toLowerCase();
        if (name.startsWith('on')) {
          el.removeAttribute(attr.name);
        } else if (
          ['href', 'src', 'action', 'formaction', 'xlink:href'].includes(name) &&
          (val.startsWith('javascript:') || val.startsWith('vbscript:') || val.startsWith('data:text/html'))
        ) {
          el.setAttribute(attr.name, name === 'href' ? '#' : '');
        }
      }
    });
    cleaned = doc.body.innerHTML;
  }

  return cleaned;
}

const ALLOWED_PAGE_SIZES = new Set(['A4', 'Letter', 'Legal', 'A3', 'A5']);
const ALLOWED_ORIENTATIONS = new Set(['portrait', 'landscape']);

export function wrapHtmlWithPrintStyles(sanitizedHtml, options = {}) {
  const pageSize = ALLOWED_PAGE_SIZES.has(options.pageSize) ? options.pageSize : 'A4';
  const orientation = ALLOWED_ORIENTATIONS.has(options.orientation)
    ? options.orientation
    : 'portrait';
  const rawMargin = Number(options.marginMm);
  const marginMm = Number.isFinite(rawMargin) ? Math.min(100, Math.max(0, rawMargin)) : 15;
  const pageRule = `@page { size: ${pageSize} ${orientation}; margin: ${marginMm}mm; }`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:;">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Document Export</title>
  <style>
    ${pageRule}
    *, *::before, *::after { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 11pt; line-height: 1.5; color: #111827; margin: 0; padding: ${marginMm}mm;
      background: #ffffff; -webkit-print-color-adjust: exact; print-color-adjust: exact;
    }
    h1, h2, h3, h4, h5, h6 { color: #0f172a; page-break-after: avoid; break-after: avoid; }
    table { width: 100%; border-collapse: collapse; page-break-inside: auto; }
    tr { page-break-inside: avoid; page-break-after: auto; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left; }
    th { background-color: #f1f5f9; font-weight: 600; }
    img { max-width: 100%; height: auto; page-break-inside: avoid; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
${sanitizedHtml}
</body>
</html>`;
}

export function parseHtmlContentBlocks(html) {
  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const blocks = [];

    const elements = doc.body.querySelectorAll('h1, h2, h3, p, li, blockquote, pre');
    if (elements.length > 0) {
      elements.forEach((el) => {
        const text = el.textContent.trim();
        if (text) {
          blocks.push({ tag: el.tagName.toLowerCase(), text });
        }
      });
      return blocks;
    }

    const textContent = doc.body.textContent.trim();
    if (textContent) {
      return textContent.split('\n\n').filter(Boolean).map((t) => ({ tag: 'p', text: t.trim() }));
    }
  }

  const clean = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return clean ? [{ tag: 'p', text: clean }] : [];
}

export async function convertHtmlToPdf(rawHtml, options = {}) {
  const { pageSize = 'A4', orientation = 'portrait', margin = 36, title, signal, onProgress } = options;

  if (!rawHtml || typeof rawHtml !== 'string' || !rawHtml.trim()) {
    throw AppError.validation('Please provide HTML content or select an HTML file.');
  }
  if (signal?.aborted) {
    throw AppError.cancellation('HTML to PDF conversion was cancelled.');
  }

  logger.debug('html-to-pdf', 'Sanitizing and compiling HTML');

  const sanitized = measureSync('html-to-pdf', 'parse', () => sanitizeHtml(rawHtml));
  const blocks = measureSync('html-to-pdf', 'parse', () => parseHtmlContentBlocks(sanitized));

  if (blocks.length === 0) {
    throw AppError.validation('No printable content could be parsed from the HTML input.');
  }

  const pool = hasWorkerSupport() ? getPdfLibPool() : null;
  if (pool) {
    const res = await measureAsync('html-to-pdf', 'process', () =>
      pool.run(
        'html-to-pdf',
        { blocks, options: { pageSize, orientation, margin, title } },
        { signal, onProgress: (percent) => onProgress?.({ percent }) }
      )
    );
    const blob = new Blob([res.buffer], { type: 'application/pdf' });
    return { blob, pageCount: res.pageCount, sizeBytes: blob.size };
  }

  const { PDFDocument, StandardFonts, rgb, PageSizes } = await retryImport(() => import('pdf-lib'), 3);
  const procToken = perfStart('html-to-pdf', 'process');
  const pdfDoc = await PDFDocument.create();
  if (title) pdfDoc.setTitle(title);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const baseWidth = pageSize === 'Letter' ? PageSizes.Letter[0] : PageSizes.A4[0];
  const baseHeight = pageSize === 'Letter' ? PageSizes.Letter[1] : PageSizes.A4[1];

  const pageWidth = orientation === 'landscape' ? Math.max(baseWidth, baseHeight) : Math.min(baseWidth, baseHeight);
  const pageHeight = orientation === 'landscape' ? Math.min(baseWidth, baseHeight) : Math.max(baseWidth, baseHeight);

  let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let cursorY = pageHeight - margin - 20;
  const maxLineWidth = pageWidth - margin * 2;

  for (const block of blocks) {
    const isHeader = block.tag.startsWith('h');
    const font = isHeader ? fontBold : fontRegular;
    const fontSize = block.tag === 'h1' ? 22 : block.tag === 'h2' ? 16 : block.tag === 'h3' ? 14 : 11;
    const lineHeight = fontSize * 1.4;

    const words = block.text.split(' ');
    let currentLine = '';

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      const testWidth = font.widthOfTextAtSize(testLine, fontSize);

      if (testWidth > maxLineWidth) {
        if (cursorY - lineHeight < margin) {
          currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
          cursorY = pageHeight - margin - 20;
        }
        currentPage.drawText(currentLine, { x: margin, y: cursorY, size: fontSize, font, color: rgb(0.1, 0.1, 0.1) });
        cursorY -= lineHeight;
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }

    if (currentLine) {
      if (cursorY - lineHeight < margin) {
        currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
        cursorY = pageHeight - margin - 20;
      }
      currentPage.drawText(currentLine, { x: margin, y: cursorY, size: fontSize, font, color: rgb(0.1, 0.1, 0.1) });
      cursorY -= lineHeight + (isHeader ? 8 : 4);
    }
  }
  perfEnd(procToken, { blockCount: blocks.length });

  const outputBytes = await measureAsync('html-to-pdf', 'save', () => pdfDoc.save());
  const blob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob,
    pageCount: pdfDoc.getPageCount(),
    sizeBytes: blob.size,
  };
}

/**
 * Waits for an isolated preview iframe's document, web fonts (`document.fonts.ready`),
 * and all `<img>` elements to finish loading before triggering native vector print.
 *
 * @param {HTMLIFrameElement | null} iframe
 * @param {number} [timeoutMs=5000]
 * @returns {Promise<void>}
 */
export async function waitForIframeReady(iframe, timeoutMs = 5000) {
  if (!iframe) return;

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) return;

  const timeoutPromise = new Promise((resolve) => setTimeout(resolve, timeoutMs));

  const readyPromise = (async () => {
    if (doc.readyState !== 'complete') {
      await new Promise((resolve) => {
        const onLoad = () => {
          iframe.removeEventListener('load', onLoad);
          resolve();
        };
        iframe.addEventListener('load', onLoad);
      });
    }

    const activeDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!activeDoc) return;

    if (activeDoc.fonts && typeof activeDoc.fonts.ready?.then === 'function') {
      await activeDoc.fonts.ready.catch(() => {});
    }

    const images = Array.from(activeDoc.images || []);
    if (images.length > 0) {
      await Promise.all(
        images.map((img) => {
          if (img.complete) {
            return typeof img.decode === 'function' ? img.decode().catch(() => {}) : Promise.resolve();
          }
          return new Promise((resolve) => {
            const done = () => {
              img.removeEventListener('load', done);
              img.removeEventListener('error', done);
              resolve();
            };
            img.addEventListener('load', done);
            img.addEventListener('error', done);
          });
        })
      );
    }
  })();

  await Promise.race([readyPromise, timeoutPromise]);
}
