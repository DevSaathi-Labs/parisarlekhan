/**
 * @fileoverview Pure browser-side Sandboxed HTML to PDF converter.
 */

import DOMPurify from 'dompurify';
import { AppError } from '@/utils/error-model.js';
import { retryImport } from '@/utils/chunk-error.js';
import { logger } from '@/utils/logger.js';
import { measureAsync, measureSync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfLibPool, hasWorkerSupport } from '@/workers/pool-registry.js';
import { renderHtmlBlocksToPdfDoc } from '@/operations/html-pdf-layout.js';

export const MAX_HTML_FILE_BYTES = 5 * 1024 * 1024; // 5 MB text HTML guard

const ALLOWED_SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'blob:']);
const ALLOWED_DATA_IMAGE_PREFIXES = [
  'data:image/png;base64,',
  'data:image/jpeg;base64,',
  'data:image/jpg;base64,',
  'data:image/webp;base64,',
  'data:image/gif;base64,',
];

const SAFE_HTML_TAGS = [
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'div', 'span', 'section', 'article', 'header', 'footer', 'main',
  'ul', 'ol', 'li', 'dl', 'dt', 'dd',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption',
  'a', 'img', 'figure', 'figcaption',
  'strong', 'em', 'b', 'i', 'u', 's', 'small', 'sub', 'sup',
  'blockquote', 'pre', 'code', 'br', 'hr', 'button', 'style',
];

const SAFE_HTML_ATTRS = [
  'href', 'src', 'alt', 'title', 'width', 'height',
  'colspan', 'rowspan', 'align', 'valign', 'style', 'class', 'id', 'lang', 'dir',
];

const SAFE_HTML_TAG_SET = new Set(SAFE_HTML_TAGS);

const FORBIDDEN_CONTAINER_TAGS = new Set([
  'script',
  'noscript',
  'iframe',
  'object',
  'embed',
  'applet',
  'svg',
  'math',
  'form',
]);

const FORBIDDEN_SINGLE_TAGS = new Set([
  'script',
  'noscript',
  'iframe',
  'object',
  'embed',
  'applet',
  'svg',
  'math',
  'form',
  'input',
  'textarea',
  'select',
  'option',
  'base',
  'meta',
  'link',
]);

const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href', 'data']);

export function isSafeUrlValue(rawValue) {
  let cleaned = '';
  for (let i = 0; i < String(rawValue || '').length; i += 1) {
    const code = rawValue.charCodeAt(i);
    if (code > 32 && code !== 127) {
      cleaned += rawValue[i];
    }
  }
  const lower = cleaned.toLowerCase();
  if (!lower || lower.startsWith('#')) return true;
  if (lower.startsWith('/') && !lower.startsWith('//')) return true;

  if (lower.startsWith('data:')) {
    return ALLOWED_DATA_IMAGE_PREFIXES.some((prefix) => lower.startsWith(prefix));
  }

  try {
    const parsed = new URL(cleaned, 'https://example.invalid');
    if (parsed.username || parsed.password) return false;
    return ALLOWED_SAFE_URL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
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

let domPurifyHookRegistered = false;

function sanitizeWithDomPurify(rawHtml) {
  if (!domPurifyHookRegistered && typeof DOMPurify?.addHook === 'function') {
    DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
      const attrName = String(data.attrName || '').toLowerCase();
      if (URL_ATTRS.has(attrName) && !isSafeUrlValue(data.attrValue || '')) {
        if (attrName === 'href') {
          data.attrValue = '#';
        } else {
          data.keepAttr = false;
        }
      } else if (attrName === 'style') {
        const safe = sanitizeStyleAttribute(data.attrValue || '');
        if (safe === null) {
          data.keepAttr = false;
        }
      }
    });
    DOMPurify.addHook('uponSanitizeElement', (node, data) => {
      if (data.tagName === 'style' && node && typeof node.textContent === 'string') {
        node.textContent = sanitizeStyleBlockText(node.textContent);
      }
    });
    domPurifyHookRegistered = true;
  }

  return DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS: SAFE_HTML_TAGS,
    ALLOWED_ATTR: SAFE_HTML_ATTRS,
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: Array.from(FORBIDDEN_SINGLE_TAGS),
    FORBID_ATTR: ['srcdoc', 'formaction'],
    RETURN_TRUSTED_TYPE: false,
  });
}

export function sanitizeHtml(rawHtml) {
  if (!rawHtml || typeof rawHtml !== 'string') {
    return '';
  }

  if (typeof window !== 'undefined' && typeof DOMPurify?.sanitize === 'function') {
    return sanitizeWithDomPurify(rawHtml);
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

    if (!SAFE_HTML_TAG_SET.has(tagName)) {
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
      font-size: 10.5pt; line-height: 1.55; color: #111827; margin: 0; padding: ${marginMm}mm;
      background: #ffffff; -webkit-print-color-adjust: exact; print-color-adjust: exact;
    }
    h1, h2, h3, h4, h5, h6 {
      color: #0f172a; line-height: 1.25; margin: 1.2em 0 0.45em;
      page-break-after: avoid; break-after: avoid;
    }
    h1 { font-size: 20pt; margin-top: 0; padding-bottom: 0.25em; border-bottom: 1px solid #e2e8f0; }
    h2 { font-size: 14pt; }
    h3 { font-size: 12pt; }
    p { margin: 0 0 0.75em; orphans: 2; widows: 2; }
    ul, ol { margin: 0.35em 0 0.85em; padding-left: 1.4em; }
    li { margin-bottom: 0.25em; }
    a { color: #0042ff; text-decoration: underline; word-break: break-word; }
    blockquote {
      margin: 0.9em 0; padding: 0.45em 1em; border-left: 3px solid #0042ff;
      color: #475569; background: #f8fafc; font-style: italic;
    }
    pre {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 9pt; line-height: 1.45; background: #f1f5f9; border: 1px solid #e2e8f0;
      border-radius: 6px; padding: 10px 12px; overflow-x: auto; white-space: pre-wrap;
      page-break-inside: avoid; break-inside: avoid;
    }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.9em; background: #f1f5f9; padding: 0.1em 0.3em; border-radius: 4px;
    }
    pre code { background: transparent; padding: 0; }
    hr { border: none; border-top: 1px solid #cbd5e1; margin: 1.25em 0; }
    table { width: 100%; border-collapse: collapse; margin: 0.9em 0; page-break-inside: auto; }
    tr { page-break-inside: avoid; break-inside: avoid; page-break-after: auto; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 10px; text-align: left; vertical-align: top; }
    th { background-color: #f1f5f9; font-weight: 600; color: #0f172a; }
    tbody tr:nth-child(even) td { background-color: #f8fafc; }
    img { max-width: 100%; height: auto; page-break-inside: avoid; }
    figure { margin: 1em 0; page-break-inside: avoid; }
    figcaption { font-size: 8.5pt; color: #64748b; margin-top: 0.35em; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
${sanitizedHtml}
</body>
</html>`;
}

/**
 * Extracts a clean display title and safe `.pdf` filename from raw HTML or uploaded filename.
 */
export function extractDocumentTitle(rawHtml, fallbackFileName = '') {
  if (fallbackFileName && typeof fallbackFileName === 'string') {
    const cleaned = fallbackFileName.replace(/\.(html?|txt)$/i, '').trim();
    if (cleaned) return cleaned.slice(0, 80);
  }
  if (typeof rawHtml === 'string') {
    const titleMatch = rawHtml.match(/<title[^>]*>([^<]{1,120})<\/title>/i);
    if (titleMatch?.[1]?.trim()) return titleMatch[1].trim();
    const h1Match = rawHtml.match(/<h1[^>]*>([^<]{1,120})<\/h1>/i);
    if (h1Match?.[1]?.trim()) return h1Match[1].trim();
  }
  return 'exported_document';
}

export function toSafePdfFilename(rawTitle) {
  const slug = String(rawTitle || 'exported_document')
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
    .slice(0, 64);
  return `${slug || 'exported_document'}.pdf`;
}

export function parseHtmlContentBlocks(html) {
  const safeHtml = sanitizeHtml(html);
  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(safeHtml, 'text/html');
    const blocks = [];

    const BLOCK_TAGS = new Set([
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'p', 'li', 'blockquote', 'pre', 'hr', 'table',
    ]);

    function walk(node, listCtx = null) {
      if (!node || !node.childNodes) return;
      for (const child of node.childNodes) {
        if (child.nodeType !== 1) continue;
        const tag = child.tagName.toLowerCase();

        if (tag === 'ul' || tag === 'ol') {
          let counter = 0;
          for (const li of child.children) {
            if (li.tagName.toLowerCase() === 'li') {
              counter++;
              const text = (li.textContent || '').replace(/\s+/g, ' ').trim();
              if (text) {
                blocks.push({ tag: 'li', text, ordered: tag === 'ol', index: counter });
              }
            } else {
              walk(li, listCtx);
            }
          }
          continue;
        }

        if (tag === 'table') {
          const trs = Array.from(child.querySelectorAll('tr'));
          trs.forEach((tr, rIdx) => {
            const cellEls = Array.from(tr.querySelectorAll('th, td'));
            if (cellEls.length === 0) return;
            const cells = cellEls.map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim());
            const isHeader =
              tr.parentElement?.tagName.toLowerCase() === 'thead' ||
              cellEls.every((c) => c.tagName.toLowerCase() === 'th');
            blocks.push({
              tag: 'table_row',
              cells,
              isHeader,
              isLastRow: rIdx === trs.length - 1,
            });
          });
          continue;
        }

        if (tag === 'hr') {
          blocks.push({ tag: 'hr', text: '' });
          continue;
        }

        if (tag === 'img') {
          const alt = (child.getAttribute('alt') || '').trim();
          const label = alt ? `Image: ${alt}` : 'Image omitted in Direct PDF';
          blocks.push({ tag: 'blockquote', text: `[${label} — use Save Vector PDF for images]` });
          continue;
        }

        if (tag === 'pre') {
          const text = (child.textContent || '').replace(/^\n+|\n+$/g, '');
          if (text) blocks.push({ tag: 'pre', text });
          continue;
        }

        if (BLOCK_TAGS.has(tag)) {
          const text = (child.textContent || '').replace(/\s+/g, ' ').trim();
          if (text) {
            blocks.push({ tag, text });
          }
          continue;
        }

        // Container element (div, section, article, main, etc.) — recurse
        walk(child, listCtx);
      }
    }

    walk(doc.body);
    if (blocks.length > 0) return blocks;

    const textContent = (doc.body.textContent || '').trim();
    if (textContent) {
      return textContent.split(/\n{2,}/).filter(Boolean).map((t) => ({ tag: 'p', text: t.trim() }));
    }
  }

  let plain = '';
  let idx = 0;
  while (idx < safeHtml.length) {
    const lt = safeHtml.indexOf('<', idx);
    if (lt === -1) {
      plain += safeHtml.slice(idx);
      break;
    }
    plain += `${safeHtml.slice(idx, lt)} `;
    const gt = findTagEnd(safeHtml, lt + 1);
    if (gt === -1) break;
    idx = gt + 1;
  }
  const clean = plain.replace(/\s+/g, ' ').trim();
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

  const { PDFDocument, StandardFonts, rgb } = await retryImport(() => import('pdf-lib'), 3);
  const procToken = perfStart('html-to-pdf', 'process');
  const pdfDoc = await PDFDocument.create();
  const fonts = {
    regular: await pdfDoc.embedFont(StandardFonts.Helvetica),
    bold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    italic: await pdfDoc.embedFont(StandardFonts.HelveticaOblique),
    mono: await pdfDoc.embedFont(StandardFonts.Courier),
  };

  const pageCount = await renderHtmlBlocksToPdfDoc(
    pdfDoc,
    blocks,
    { pageSize, orientation, margin, title },
    fonts,
    rgb,
    { onProgress: (percent) => onProgress?.({ percent }) }
  );
  perfEnd(procToken, { blockCount: blocks.length, pageCount });

  const outputBytes = await measureAsync('html-to-pdf', 'save', () =>
    pdfDoc.save({ useObjectStreams: true, addDefaultPage: false })
  );
  const blob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob,
    pageCount,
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
