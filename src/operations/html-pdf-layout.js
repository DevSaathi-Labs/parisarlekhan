/**
 * @fileoverview Pure shared HTML-to-PDF vector layout engine (zero `pdf-lib` imports).
 * Used identically by both `src/workers/pdf-lib.worker.js` and the non-worker fallback
 * in `src/operations/html-to-pdf.js`.
 */

// Standard PDF dimensions in points (1 in = 72 pt)
export const PAGE_SIZE_POINTS = Object.freeze({
  A4: [595.28, 841.89],
  Letter: [612, 792],
  Legal: [612, 1008],
  A3: [841.89, 1190.55],
  A5: [419.53, 595.28],
});

/**
 * Resolves page width/height in PDF points for a supported size and orientation.
 * @param {string} [pageSize='A4']
 * @param {string} [orientation='portrait']
 * @returns {{ pageWidth: number, pageHeight: number }}
 */
export function resolvePageDimensions(pageSize = 'A4', orientation = 'portrait') {
  const dims = PAGE_SIZE_POINTS[pageSize] || PAGE_SIZE_POINTS.A4;
  const baseWidth = dims[0];
  const baseHeight = dims[1];
  if (orientation === 'landscape') {
    return {
      pageWidth: Math.max(baseWidth, baseHeight),
      pageHeight: Math.min(baseWidth, baseHeight),
    };
  }
  return {
    pageWidth: Math.min(baseWidth, baseHeight),
    pageHeight: Math.max(baseWidth, baseHeight),
  };
}

const UNICODE_REPLACEMENTS = Object.freeze([
  [/\u00A0/g, ' '],
  [/[\u200B-\u200D\uFEFF]/g, ''],
  [/[\u2018\u2019\u201A\u2032]/g, "'"],
  [/[\u201C\u201D\u201E\u2033]/g, '"'],
  [/\u2014/g, '--'],
  [/[\u2013\u2212]/g, '-'],
  [/\u2026/g, '...'],
  [/[\u2022\u2023\u25E6\u2043\u2219]/g, '-'],
  [/\u2192/g, '->'],
  [/\u2190/g, '<-'],
  [/\u2194/g, '<->'],
  [/\u20B9/g, 'INR '],
  [/\u00A9/g, '(c)'],
  [/\u00AE/g, '(R)'],
  [/\u2122/g, '(TM)'],
  [/\u00D7/g, 'x'],
  [/\u00F7/g, '/'],
  [/\u2264/g, '<='],
  [/\u2265/g, '>='],
  [/\u2260/g, '!='],
  [/\u00B1/g, '+/-'],
  [/\u2713|\u2714/g, '[x]'],
  [/\t/g, '  '],
]);

/**
 * Normalizes common Unicode punctuation and strips characters outside WinAnsi
 * so pdf-lib's StandardFonts never throw during direct PDF generation.
 *
 * @param {string} rawText
 * @returns {string}
 */
export function toWinAnsiSafeText(rawText) {
  let out = String(rawText ?? '');
  for (const [pattern, replacement] of UNICODE_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  // Keep printable ASCII (0x20-0x7E) and Latin-1 Supplement (0xA0-0xFF)
  let safe = '';
  for (let i = 0; i < out.length; i++) {
    const code = out.charCodeAt(i);
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || code === 0x0a) {
      safe += out[i];
    } else if (code >= 0xd800 && code <= 0xdbff) {
      // Surrogate pair (e.g. emoji) -> skip low surrogate cleanly
      i++;
    } else if (code !== 0x0d) {
      safe += '?';
    }
  }
  return safe;
}

/**
 * Wraps text into lines within `maxWidth`, breaking overly long tokens/URLs cleanly.
 *
 * @param {string} text
 * @param {any} font
 * @param {number} fontSize
 * @param {number} maxWidth
 * @returns {string[]}
 */
export function wrapTextToLines(text, font, fontSize, maxWidth) {
  const safeMax = Math.max(24, maxWidth);
  const paragraphs = String(text || '').split('\n');
  const allLines = [];

  for (const para of paragraphs) {
    const trimmed = para.trimEnd();
    if (!trimmed) {
      allLines.push('');
      continue;
    }

    const tokens = trimmed.split(' ');
    let currentLine = '';

    for (const token of tokens) {
      const candidate = currentLine ? `${currentLine} ${token}` : token;
      if (font.widthOfTextAtSize(candidate, fontSize) <= safeMax) {
        currentLine = candidate;
        continue;
      }

      if (currentLine) {
        allLines.push(currentLine);
        currentLine = '';
      }

      // Break single oversized token (e.g., long URL) across lines
      if (font.widthOfTextAtSize(token, fontSize) > safeMax) {
        let chunk = '';
        for (let i = 0; i < token.length; i++) {
          const next = chunk + token[i];
          if (chunk && font.widthOfTextAtSize(next, fontSize) > safeMax) {
            allLines.push(chunk);
            chunk = token[i];
          } else {
            chunk = next;
          }
        }
        currentLine = chunk;
      } else {
        currentLine = token;
      }
    }

    if (currentLine) {
      allLines.push(currentLine);
    }
  }

  return allLines;
}

const HEADING_SIZES = Object.freeze({
  h1: 22,
  h2: 16,
  h3: 13.5,
  h4: 12,
  h5: 11,
  h6: 10.5,
});

/**
 * Renders parsed HTML blocks into a pdf-lib `PDFDocument`.
 * Supports headings (h1-h6), paragraphs, bullet/ordered lists, blockquotes,
 * preformatted code blocks, horizontal rules, and basic table rows.
 *
 * @param {any} pdfDoc - Initialized `PDFDocument`.
 * @param {Array<Object>} blocks - Parsed content blocks from `parseHtmlContentBlocks`.
 * @param {Object} options - `{ pageSize, orientation, margin, title }`.
 * @param {Object} fonts - `{ regular, bold, italic, mono }`.
 * @param {any} rgb - `pdf-lib` `rgb` color helper.
 * @param {Object} [hooks] - `{ chunkSize, onProgress, yieldFn }`.
 * @returns {Promise<number>} Final page count.
 */
export async function renderHtmlBlocksToPdfDoc(pdfDoc, blocks, options, fonts, rgb, hooks = {}) {
  const { pageSize = 'A4', orientation = 'portrait', margin: rawMargin = 36, title } = options || {};
  const { chunkSize = 25, onProgress, yieldFn } = hooks;

  if (title) {
    pdfDoc.setTitle(toWinAnsiSafeText(title).slice(0, 180));
  }

  const { pageWidth, pageHeight } = resolvePageDimensions(pageSize, orientation);
  const maxSafeMargin = Math.floor(Math.min(pageWidth, pageHeight) / 3);
  const margin = Math.max(0, Math.min(maxSafeMargin, Number.isFinite(rawMargin) ? rawMargin : 36));
  const contentWidth = Math.max(72, pageWidth - margin * 2);

  const colorText = rgb(0.1, 0.12, 0.16);
  const colorMuted = rgb(0.35, 0.39, 0.46);
  const colorRule = rgb(0.8, 0.83, 0.88);
  const colorAccent = rgb(0.0, 0.26, 1.0);
  const colorCodeBg = rgb(0.95, 0.96, 0.98);
  const colorTableHeadBg = rgb(0.93, 0.95, 0.98);

  let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let cursorY = pageHeight - margin - 18;

  function addPage() {
    currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
    cursorY = pageHeight - margin - 18;
  }

  function ensureSpace(requiredHeight) {
    if (cursorY - requiredHeight < margin) {
      addPage();
    }
  }

  for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
    const block = blocks[bIdx];
    const tag = String(block.tag || 'p').toLowerCase();

    if (tag === 'hr') {
      ensureSpace(18);
      cursorY -= 6;
      currentPage.drawLine({
        start: { x: margin, y: cursorY },
        end: { x: pageWidth - margin, y: cursorY },
        thickness: 0.75,
        color: colorRule,
      });
      cursorY -= 12;
    } else if (tag === 'table_row' && Array.isArray(block.cells) && block.cells.length > 0) {
      const colCount = block.cells.length;
      const colWidth = contentWidth / colCount;
      const fontSize = 9.5;
      const lineHeight = fontSize * 1.35;
      const cellPadX = 6;
      const cellPadY = 5;
      const cellFont = block.isHeader ? fonts.bold : fonts.regular;

      const wrappedCols = block.cells.map((cell) =>
        wrapTextToLines(toWinAnsiSafeText(cell), cellFont, fontSize, Math.max(16, colWidth - cellPadX * 2))
      );
      const maxRows = Math.max(1, ...wrappedCols.map((lines) => lines.length));
      const rowHeight = maxRows * lineHeight + cellPadY * 2;
      ensureSpace(rowHeight + 2);

      const rowTop = cursorY;
      const rowBottom = rowTop - rowHeight;

      if (block.isHeader) {
        currentPage.drawRectangle({
          x: margin,
          y: rowBottom,
          width: contentWidth,
          height: rowHeight,
          color: colorTableHeadBg,
        });
      }

      for (let c = 0; c < colCount; c++) {
        const x = margin + c * colWidth;
        const lines = wrappedCols[c];
        for (let l = 0; l < lines.length; l++) {
          currentPage.drawText(lines[l], {
            x: x + cellPadX,
            y: rowTop - cellPadY - fontSize - l * lineHeight + 1.5,
            size: fontSize,
            font: cellFont,
            color: colorText,
          });
        }
      }

      currentPage.drawLine({
        start: { x: margin, y: rowBottom },
        end: { x: pageWidth - margin, y: rowBottom },
        thickness: block.isHeader ? 1 : 0.5,
        color: colorRule,
      });

      cursorY = rowBottom - (block.isLastRow ? 10 : 0);
    } else if (tag === 'pre') {
      const fontSize = 9;
      const lineHeight = fontSize * 1.45;
      const pad = 8;
      const safeText = toWinAnsiSafeText(block.text || '');
      const lines = wrapTextToLines(safeText, fonts.mono, fontSize, contentWidth - pad * 2);
      const boxHeight = Math.max(1, lines.length) * lineHeight + pad * 2;
      ensureSpace(Math.min(boxHeight, lineHeight * 4 + pad * 2));

      let lineIdx = 0;
      while (lineIdx < lines.length) {
        const availableLines = Math.max(1, Math.floor((cursorY - margin - pad * 2) / lineHeight));
        const slice = lines.slice(lineIdx, lineIdx + availableLines);
        const chunkHeight = slice.length * lineHeight + pad * 2;

        currentPage.drawRectangle({
          x: margin,
          y: cursorY - chunkHeight,
          width: contentWidth,
          height: chunkHeight,
          color: colorCodeBg,
          borderColor: colorRule,
          borderWidth: 0.5,
        });

        for (let k = 0; k < slice.length; k++) {
          currentPage.drawText(slice[k], {
            x: margin + pad,
            y: cursorY - pad - fontSize - k * lineHeight + 1,
            size: fontSize,
            font: fonts.mono,
            color: colorText,
          });
        }

        cursorY -= chunkHeight + 8;
        lineIdx += slice.length;
        if (lineIdx < lines.length) addPage();
      }
    } else if (tag === 'blockquote') {
      const fontSize = 10.5;
      const lineHeight = fontSize * 1.45;
      const indent = 14;
      const safeText = toWinAnsiSafeText(block.text || '');
      const lines = wrapTextToLines(safeText, fonts.italic, fontSize, contentWidth - indent);
      ensureSpace(lineHeight * 2);

      for (let k = 0; k < lines.length; k++) {
        ensureSpace(lineHeight);
        currentPage.drawLine({
          start: { x: margin + 3, y: cursorY + fontSize * 0.85 },
          end: { x: margin + 3, y: cursorY - lineHeight + fontSize * 0.85 },
          thickness: 2,
          color: colorAccent,
        });
        currentPage.drawText(lines[k], {
          x: margin + indent,
          y: cursorY,
          size: fontSize,
          font: fonts.italic,
          color: colorMuted,
        });
        cursorY -= lineHeight;
      }
      cursorY -= 6;
    } else if (tag === 'li') {
      const fontSize = 10.5;
      const lineHeight = fontSize * 1.42;
      const marker = block.ordered && block.index ? `${block.index}.` : '-';
      const markerWidth = Math.max(12, fonts.regular.widthOfTextAtSize(`${marker} `, fontSize) + 2);
      const indent = 12 + markerWidth;
      const safeText = toWinAnsiSafeText(block.text || '');
      const lines = wrapTextToLines(safeText, fonts.regular, fontSize, contentWidth - indent);
      ensureSpace(lineHeight);

      for (let k = 0; k < lines.length; k++) {
        ensureSpace(lineHeight);
        if (k === 0) {
          currentPage.drawText(marker, {
            x: margin + 10,
            y: cursorY,
            size: fontSize,
            font: block.ordered ? fonts.bold : fonts.regular,
            color: colorText,
          });
        }
        currentPage.drawText(lines[k], {
          x: margin + indent,
          y: cursorY,
          size: fontSize,
          font: fonts.regular,
          color: colorText,
        });
        cursorY -= lineHeight;
      }
      cursorY -= 3;
    } else if (tag in HEADING_SIZES) {
      const fontSize = HEADING_SIZES[tag];
      const lineHeight = fontSize * 1.32;
      const safeText = toWinAnsiSafeText(block.text || '');
      const lines = wrapTextToLines(safeText, fonts.bold, fontSize, contentWidth);
      // Avoid orphan heading stranded at the very bottom of a page
      ensureSpace(lines.length * lineHeight + 24);
      if (bIdx > 0) cursorY -= tag === 'h1' ? 8 : 5;

      for (const line of lines) {
        ensureSpace(lineHeight);
        currentPage.drawText(line, {
          x: margin,
          y: cursorY,
          size: fontSize,
          font: fonts.bold,
          color: colorText,
        });
        cursorY -= lineHeight;
      }
      if (tag === 'h1') {
        currentPage.drawLine({
          start: { x: margin, y: cursorY + 4 },
          end: { x: pageWidth - margin, y: cursorY + 4 },
          thickness: 0.75,
          color: colorRule,
        });
      }
      cursorY -= tag === 'h1' ? 8 : 5;
    } else {
      const fontSize = 10.5;
      const lineHeight = fontSize * 1.45;
      const safeText = toWinAnsiSafeText(block.text || '');
      const lines = wrapTextToLines(safeText, fonts.regular, fontSize, contentWidth);

      for (const line of lines) {
        ensureSpace(lineHeight);
        if (line) {
          currentPage.drawText(line, {
            x: margin,
            y: cursorY,
            size: fontSize,
            font: fonts.regular,
            color: colorText,
          });
        }
        cursorY -= lineHeight;
      }
      cursorY -= 5;
    }

    if ((bIdx + 1) % chunkSize === 0 && bIdx + 1 < blocks.length) {
      onProgress?.(15 + ((bIdx + 1) / blocks.length) * 75);
      if (yieldFn) await yieldFn();
    }
  }

  return pdfDoc.getPageCount();
}
