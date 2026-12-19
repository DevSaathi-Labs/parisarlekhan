/**
 * @fileoverview Pure browser-side Sandboxed HTML to PDF converter.
 */

import { AppError } from '@/utils/error-model.js';
import { retryImport } from '@/utils/chunk-error.js';
import { logger } from '@/utils/logger.js';
import { measureAsync, measureSync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfLibPool, hasWorkerSupport } from '@/workers/pool-registry.js';

const FORBIDDEN_CONTAINER_TAGS = new Set([
  'script',
  'noscript',
  'iframe',
  'object',
  'embed',
  'applet',
]);

const FORBIDDEN_SINGLE_TAGS = new Set([
  'script',
  'noscript',
  'iframe',
  'object',
  'embed',
  'applet',
  'base',
  'meta',
  'link',
]);

const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href', 'data']);

function isSafeUrlValue(rawValue) {
  let cleaned = '';
  for (let i = 0; i < rawValue.length; i += 1) {
    const code = rawValue.charCodeAt(i);
    if (code > 32 && code !== 127) {
      cleaned += rawValue[i];
    }
  }
  const lower = cleaned.toLowerCase();
  if (!lower || lower.startsWith('#') || lower.startsWith('/')) return true;
  if (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    lower.startsWith('mailto:') ||
    lower.startsWith('blob:') ||
    lower.startsWith('data:image/')
  ) {
    return true;
  }
  const colonIdx = lower.indexOf(':');
  const slashIdx = lower.indexOf('/');
  if (colonIdx !== -1 && (slashIdx === -1 || colonIdx < slashIdx)) {
    return false;
  }
  return true;
}

function parseAttributes(attrSource) {
  const attrs = [];
  let i = 0;
  const len = attrSource.length;

  while (i < len) {
    while (i < len && attrSource[i] <= ' ') i += 1;
    if (i >= len) break;

    const nameStart = i;
    while (i < len && attrSource[i] > ' ' && attrSource[i] !== '=' && attrSource[i] !== '/') {
      i += 1;
    }
    const name = attrSource.slice(nameStart, i);
    if (!name) {
      i += 1;
      continue;
    }

    while (i < len && attrSource[i] <= ' ') i += 1;
    let value = null;
    if (i < len && attrSource[i] === '=') {
      i += 1;
      while (i < len && attrSource[i] <= ' ') i += 1;
      if (i < len && (attrSource[i] === '"' || attrSource[i] === "'")) {
        const quote = attrSource[i];
        i += 1;
        const valStart = i;
        while (i < len && attrSource[i] !== quote) i += 1;
        value = attrSource.slice(valStart, i);
        if (i < len && attrSource[i] === quote) i += 1;
      } else {
        const valStart = i;
        while (i < len && attrSource[i] > ' ') i += 1;
        value = attrSource.slice(valStart, i);
      }
    }

    attrs.push({ name, value });
  }

  return attrs;
}

function sanitizeStyleAttribute(styleValue) {
  const lower = styleValue.toLowerCase();
  if (
    lower.includes('expression(') ||
    lower.includes('expression (') ||
    lower.includes('@import') ||
    lower.includes('behavior:') ||
    lower.includes('javascript:') ||
    lower.includes('vbscript:')
  ) {
    return null;
  }
  return styleValue;
}

function findTagEnd(html, start) {
  let quote = null;
  for (let idx = start; idx < html.length; idx += 1) {
    const ch = html[idx];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return idx;
    }
  }
  return -1;
}

function sanitizeStyleBlockText(cssText) {
  return cssText
    .replace(/@import\s+[^;]+;/gi, '')
    .replace(/expression\s*\(|behavior\s*:/gi, '');
}

export function sanitizeHtml(rawHtml) {
  if (!rawHtml || typeof rawHtml !== 'string') {
    return '';
  }

  let out = '';
  let i = 0;
  const len = rawHtml.length;
  const lowerHtml = rawHtml.toLowerCase();

  while (i < len) {
    const lt = rawHtml.indexOf('<', i);
    if (lt === -1) {
      out += rawHtml.slice(i);
      break;
    }
    if (lt > i) {
      out += rawHtml.slice(i, lt);
    }

    const gt = findTagEnd(rawHtml, lt + 1);
    if (gt === -1) {
      break;
    }

    const rawTagBody = rawHtml.slice(lt + 1, gt).trim();
    const isClosing = rawTagBody.startsWith('/');
    const bodyWithoutSlash = isClosing ? rawTagBody.slice(1).trim() : rawTagBody;
    let spaceIdx = -1;
    for (let k = 0; k < bodyWithoutSlash.length; k += 1) {
      if (bodyWithoutSlash[k] <= ' ' || bodyWithoutSlash[k] === '/') {
        spaceIdx = k;
        break;
      }
    }
    const tagName = (spaceIdx === -1 ? bodyWithoutSlash : bodyWithoutSlash.slice(0, spaceIdx)).toLowerCase();

    if (!tagName || tagName.startsWith('!')) {
      i = gt + 1;
      continue;
    }

    if (!isClosing && FORBIDDEN_CONTAINER_TAGS.has(tagName)) {
      const closeMarker = `</${tagName}`;
      const closePos = lowerHtml.indexOf(closeMarker, gt + 1);
      if (closePos === -1) {
        i = gt + 1;
      } else {
        const closeEnd = rawHtml.indexOf('>', closePos + closeMarker.length);
        i = closeEnd === -1 ? len : closeEnd + 1;
      }
      continue;
    }

    if (FORBIDDEN_SINGLE_TAGS.has(tagName)) {
      i = gt + 1;
      continue;
    }

    if (isClosing) {
      out += `</${tagName}>`;
      i = gt + 1;
      continue;
    }

    const attrPart = spaceIdx === -1 ? '' : bodyWithoutSlash.slice(spaceIdx);
    const selfClosing = attrPart.trimEnd().endsWith('/');
    const cleanAttrPart = selfClosing ? attrPart.replace(/\/\s*$/, '') : attrPart;
    const attrs = parseAttributes(cleanAttrPart);

    const safeAttrs = [];
    for (const attr of attrs) {
      const lowerName = attr.name.toLowerCase();
      if (lowerName.startsWith('on') || lowerName === 'srcdoc') {
        continue;
      }
      if (URL_ATTRS.has(lowerName)) {
        const val = attr.value ?? '';
        if (!isSafeUrlValue(val)) {
          if (lowerName === 'href') {
            safeAttrs.push('href="#"');
          }
          continue;
        }
      }
      if (lowerName === 'style' && attr.value !== null) {
        const safeStyle = sanitizeStyleAttribute(attr.value);
        if (safeStyle === null) continue;
      }
      if (attr.value === null) {
        safeAttrs.push(lowerName);
      } else {
        const escapedVal = attr.value.replace(/"/g, '&quot;');
        safeAttrs.push(`${lowerName}="${escapedVal}"`);
      }
    }

    const attrStr = safeAttrs.length > 0 ? ` ${safeAttrs.join(' ')}` : '';
    out += selfClosing ? `<${tagName}${attrStr} />` : `<${tagName}${attrStr}>`;
    if (tagName === 'style' && !isClosing && !selfClosing) {
      const closePos = lowerHtml.indexOf('</style', gt + 1);
      if (closePos !== -1) {
        out += sanitizeStyleBlockText(rawHtml.slice(gt + 1, closePos));
        const closeEnd = findTagEnd(rawHtml, closePos + 7);
        out += '</style>';
        i = closeEnd === -1 ? len : closeEnd + 1;
        continue;
      }
    }
    i = gt + 1;
  }

  return out;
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
