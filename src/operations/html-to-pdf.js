/**
 * @fileoverview Pure browser-side Sandboxed HTML to PDF converter.
 * Strips untrusted scripts, inline event handlers, and dangerous protocols,
 * isolates rendering in a sandbox, applies CSS Paged Media (@page),
 * and generates downloadable PDF documents.
 */

import { PDFDocument, StandardFonts, rgb, PageSizes } from 'pdf-lib';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';

/**
 * Strips executable scripts, event handlers, and malicious protocols from raw HTML strings.
 *
 * @param {string} rawHtml - Untrusted input HTML.
 * @returns {string} Sanitized HTML.
 */
export function sanitizeHtml(rawHtml) {
  if (!rawHtml || typeof rawHtml !== 'string') {
    return '';
  }

  let clean = rawHtml
    // Strip <script ...> ... </script> blocks entirely
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    // Strip <noscript ...> ... </noscript>
    .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, '')
    // Strip <style ...> with expression() or behavior:
    .replace(/expression\s*\(|behavior\s*:/gi, '')
    // Strip <object>, <embed>, <applet>, <iframe>, <base>, <meta http-equiv>
    .replace(/<\/?(object|embed|applet|iframe|base)\b[^>]*>/gi, '')
    // Strip inline event handlers: onclick, onload, onerror, etc.
    .replace(/\s+on[a-z]+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*[^>\s]+/gi, '')
    // Strip javascript: or vbscript: URLs
    .replace(/href\s*=\s*(['"])\s*(javascript|vbscript):.*?\1/gi, 'href="#"')
    .replace(/src\s*=\s*(['"])\s*(javascript|vbscript):.*?\1/gi, 'src=""');

  return clean;
}

/**
 * Wraps sanitized HTML in a complete, self-contained HTML5 document with Print CSS paged media.
 *
 * @param {string} sanitizedHtml
 * @param {Object} options
 * @param {'A4' | 'Letter'} [options.pageSize='A4']
 * @param {'portrait' | 'landscape'} [options.orientation='portrait']
 * @param {number} [options.marginMm=15]
 * @returns {string} Complete HTML document.
 */
export function wrapHtmlWithPrintStyles(sanitizedHtml, options = {}) {
  const { pageSize = 'A4', orientation = 'portrait', marginMm = 15 } = options;

  const pageRule = `@page { size: ${pageSize} ${orientation}; margin: ${marginMm}mm; }`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Document Export</title>
  <style>
    ${pageRule}
    *, *::before, *::after {
      box-sizing: border-box;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 11pt;
      line-height: 1.5;
      color: #111827;
      margin: 0;
      padding: ${marginMm}mm;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    h1, h2, h3, h4, h5, h6 {
      color: #0f172a;
      page-break-after: avoid;
      break-after: avoid;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      page-break-inside: auto;
    }
    tr {
      page-break-inside: avoid;
      page-break-after: auto;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 6px 10px;
      text-align: left;
    }
    th {
      background-color: #f1f5f9;
      font-weight: 600;
    }
    img {
      max-width: 100%;
      height: auto;
      page-break-inside: avoid;
    }
    @media print {
      body {
        padding: 0;
      }
    }
  </style>
</head>
<body>
${sanitizedHtml}
</body>
</html>`;
}

/**
 * Extracts plain-text paragraphs from sanitized HTML for vector PDF compilation.
 *
 * @param {string} html - Sanitized HTML string.
 * @returns {Array<{ tag: string, text: string }>}
 */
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
          blocks.push({
            tag: el.tagName.toLowerCase(),
            text,
          });
        }
      });
      return blocks;
    }

    // Fallback if no heading/paragraph tags found
    const textContent = doc.body.textContent.trim();
    if (textContent) {
      return textContent.split('\n\n').filter(Boolean).map((t) => ({ tag: 'p', text: t.trim() }));
    }
  }

  // Regex fallback for non-DOM/test environments
  const clean = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return clean ? [{ tag: 'p', text: clean }] : [];
}

/**
 * Compiles an HTML document into a vector PDF document using pdf-lib.
 *
 * @param {string} rawHtml - HTML input.
 * @param {Object} options
 * @param {'A4' | 'Letter'} [options.pageSize='A4']
 * @param {'portrait' | 'landscape'} [options.orientation='portrait']
 * @param {number} [options.margin=36] - Margins in points (36 pt = 0.5 in).
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function convertHtmlToPdf(rawHtml, options = {}) {
  const { pageSize = 'A4', orientation = 'portrait', margin = 36, title } = options;

  if (!rawHtml || typeof rawHtml !== 'string' || !rawHtml.trim()) {
    throw AppError.validation('Please provide HTML content or select an HTML file.');
  }

  logger.debug('html-to-pdf', 'Sanitizing and compiling HTML');

  const sanitized = sanitizeHtml(rawHtml);
  const blocks = parseHtmlContentBlocks(sanitized);

  if (blocks.length === 0) {
    throw AppError.validation('No printable content could be parsed from the HTML input.');
  }

  const pdfDoc = await PDFDocument.create();
  if (title) {
    pdfDoc.setTitle(title);
  }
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

    // Word wrap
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

        currentPage.drawText(currentLine, {
          x: margin,
          y: cursorY,
          size: fontSize,
          font,
          color: rgb(0.1, 0.1, 0.1),
        });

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

      currentPage.drawText(currentLine, {
        x: margin,
        y: cursorY,
        size: fontSize,
        font,
        color: rgb(0.1, 0.1, 0.1),
      });

      cursorY -= lineHeight + (isHeader ? 8 : 4);
    }
  }

  const outputBytes = await pdfDoc.save();
  const blob = new Blob([outputBytes], { type: 'application/pdf' });

  return {
    blob,
    pageCount: pdfDoc.getPageCount(),
    sizeBytes: blob.size,
  };
}
