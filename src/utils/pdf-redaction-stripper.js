/**
 * @fileoverview Permanent PDF redaction helpers:
 * - Shared redaction rectangle geometry
 * - Content-stream text-operator stripping for pdf-lib pages (removes Tj/TJ/'/" inside redacted rects)
 */

import { PDFArray, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';

/**
 * Computes PDF-space rectangle `{ x, y, width, height }` (origin bottom-left, in points)
 * from percentage-based annotation coordinates.
 *
 * @param {number} pageW
 * @param {number} pageH
 * @param {{ xPercent?: number, yPercent?: number, widthPercent?: number, heightPercent?: number }} ann
 * @returns {{ x: number, y: number, width: number, height: number }}
 */
export function computeRedactRect(pageW, pageH, ann) {
  const widthPct = Math.max(1, Math.min(100, Number(ann.widthPercent) || 25));
  const heightPct = Math.max(1, Math.min(100, Number(ann.heightPercent) || 8));
  const xPct = Math.max(0, Math.min(100, Number(ann.xPercent) ?? 50));
  const yPct = Math.max(0, Math.min(100, Number(ann.yPercent) ?? 50));

  const rectW = (pageW * widthPct) / 100;
  const rectH = (pageH * heightPct) / 100;
  const rawX = (pageW * xPct) / 100 - rectW / 2;
  const rawY = (pageH * yPct) / 100 - rectH / 2;

  const x = Math.max(0, Math.min(pageW - rectW, rawX));
  const y = Math.max(0, Math.min(pageH - rectH, rawY));
  return { x, y, width: rectW, height: rectH };
}

function isPointInRects(tx, ty, rects) {
  for (const r of rects) {
    if (
      tx >= r.x - 4 &&
      tx <= r.x + r.width + 4 &&
      ty >= r.y - 6 &&
      ty <= r.y + r.height + 6
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Strips text-showing operators (`Tj`, `TJ`, `'`, `"`) from decoded PDF content stream text
 * whenever the current text matrix position falls inside any of `rects`.
 *
 * @param {string} contentText
 * @param {Array<{ x: number, y: number, width: number, height: number }>} rects
 * @returns {string}
 */
export function stripTextOperatorsInRects(contentText, rects) {
  if (!contentText || !Array.isArray(rects) || rects.length === 0) {
    return contentText;
  }

  // Process BT ... ET text object blocks
  return contentText.replace(/BT[\s\S]*?ET/g, (btBlock) => {
    const lines = btBlock.split(/\r?\n/);
    let tx = 0;
    let ty = 0;
    let tlmX = 0;
    let tlmY = 0;
    let leading = 14;
    const keptLines = [];

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        keptLines.push(line);
        continue;
      }

      // Check TL (text leading)
      const tlMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s+TL$/);
      if (tlMatch) {
        leading = Math.abs(parseFloat(tlMatch[1])) || leading;
        keptLines.push(line);
        continue;
      }

      // Check Tm: a b c d e f Tm
      const tmMatch = trimmed.match(
        /(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+Tm$/
      );
      if (tmMatch) {
        tx = parseFloat(tmMatch[5]);
        ty = parseFloat(tmMatch[6]);
        tlmX = tx;
        tlmY = ty;
        keptLines.push(line);
        continue;
      }

      // Check Td / TD: dx dy Td|TD
      const tdMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(Td|TD)$/);
      if (tdMatch) {
        const dx = parseFloat(tdMatch[1]);
        const dy = parseFloat(tdMatch[2]);
        tlmX += dx;
        tlmY += dy;
        tx = tlmX;
        ty = tlmY;
        if (tdMatch[3] === 'TD') leading = Math.abs(dy) || leading;
        keptLines.push(line);
        continue;
      }

      // Check T* (next line)
      if (trimmed === 'T*') {
        tlmY -= leading;
        tx = tlmX;
        ty = tlmY;
        keptLines.push(line);
        continue;
      }

      // Check text-showing operators: Tj, TJ, ', "
      const isTextOp =
        /(?:\)|>)\s*Tj$/.test(trimmed) ||
        /\]\s*TJ$/.test(trimmed) ||
        /(?:\)|>)\s*'$/.test(trimmed) ||
        /(?:\)|>)\s*"$/.test(trimmed);

      if (isTextOp && isPointInRects(tx, ty, rects)) {
        // Drop the text operator permanently
        continue;
      }

      keptLines.push(line);
    }

    return keptLines.join('\n');
  });
}

/**
 * Permanently strips text operators under `redactRects` from a pdf-lib PDFPage's content streams.
 *
 * @param {import('pdf-lib').PDFDocument} pdfDoc
 * @param {import('pdf-lib').PDFPage} page
 * @param {Array<{ x: number, y: number, width: number, height: number }>} redactRects
 */
export function stripPageTextUnderRects(pdfDoc, page, redactRects) {
  if (!redactRects || redactRects.length === 0) return;
  const contents = page.node.get(PDFName.of('Contents'));
  if (!contents) return;

  const streamRefs = [];
  if (contents instanceof PDFArray) {
    for (let i = 0; i < contents.size(); i++) {
      streamRefs.push(contents.get(i));
    }
  } else {
    streamRefs.push(contents);
  }

  const decoder = new TextDecoder('latin1');
  const decodedParts = [];

  for (const refOrStream of streamRefs) {
    const obj = pdfDoc.context.lookup(refOrStream);
    if (obj instanceof PDFRawStream) {
      const rawBytes = decodePDFRawStream(obj).decode();
      decodedParts.push(decoder.decode(rawBytes));
    }
  }

  if (decodedParts.length === 0) return;

  const combined = decodedParts.join('\n');
  const stripped = stripTextOperatorsInRects(combined, redactRects);

  const newStream = pdfDoc.context.flateStream(stripped);
  const newRef = pdfDoc.context.register(newStream);
  page.node.set(PDFName.of('Contents'), newRef);
}
