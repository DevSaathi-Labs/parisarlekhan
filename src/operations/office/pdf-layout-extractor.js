/**
 * @fileoverview Robust layout and semantic analysis for extracted PDF text.
 * Analyzes positional text coordinates from PDF.js to reconstruct paragraphs,
 * headings, lists, and tabular structures.
 */

import { logger } from '@/utils/logger.js';
import { AppError } from '@/utils/error-model.js';

/**
 * @typedef {Object} PdfTextItem
 * @property {string} text
 * @property {number} x
 * @property {number} y
 * @property {number} width
 * @property {number} height
 * @property {string} fontName
 */

/**
 * Extracts raw text items with geometry from a PDF page using PDF.js.
 * @param {any} pdfPage - PDF.js page proxy.
 * @returns {Promise<{ items: PdfTextItem[], width: number, height: number, hasText: boolean }>}
 */
export async function extractPageTextItems(pdfPage) {
  const viewport = pdfPage.getViewport({ scale: 1.0 });
  const textContent = await pdfPage.getTextContent();

  const items = [];
  for (const item of textContent.items) {
    const str = item.str || '';
    if (!str.trim()) continue;

    // transform: [scaleX, skewY, skewX, scaleY, translateX, translateY]
    const transform = item.transform;
    const x = transform[4];
    const y = transform[5]; // Note: PDF coordinates origin is bottom-left
    const width = item.width || 0;
    const height = item.height || Math.abs(transform[3]) || 12;

    items.push({
      text: str,
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
      width: Math.round(width * 100) / 100,
      height: Math.round(height * 100) / 100,
      fontName: item.fontName || '',
    });
  }

  return {
    items,
    width: viewport.width,
    height: viewport.height,
    hasText: items.length > 0,
  };
}

/**
 * Reconstructs lines from raw items by grouping items with similar Y coordinates.
 * @param {PdfTextItem[]} items
 * @param {number} yTolerance
 * @returns {Array<{ y: number, height: number, text: string, items: PdfTextItem[] }>}
 */
export function groupItemsIntoLines(items, yTolerance = 4) {
  if (!items || items.length === 0) return [];

  // Sort descending by Y (top of page first in PDF coordinates), then ascending by X (left to right)
  const sorted = [...items].sort((a, b) => {
    if (Math.abs(a.y - b.y) <= yTolerance) {
      return a.x - b.x;
    }
    return b.y - a.y;
  });

  const lines = [];
  let currentLine = null;

  for (const item of sorted) {
    if (!currentLine) {
      currentLine = {
        y: item.y,
        height: item.height,
        items: [item],
      };
      continue;
    }

    if (Math.abs(item.y - currentLine.y) <= yTolerance) {
      currentLine.items.push(item);
      currentLine.height = Math.max(currentLine.height, item.height);
    } else {
      // Sort line items horizontally
      currentLine.items.sort((a, b) => a.x - b.x);
      currentLine.text = currentLine.items.map((it) => it.text).join(' ').trim();
      lines.push(currentLine);

      currentLine = {
        y: item.y,
        height: item.height,
        items: [item],
      };
    }
  }

  if (currentLine) {
    currentLine.items.sort((a, b) => a.x - b.x);
    currentLine.text = currentLine.items.map((it) => it.text).join(' ').trim();
    lines.push(currentLine);
  }

  return lines;
}

/**
 * Detects whether consecutive lines form a tabular structure based on horizontal column alignments.
 * @param {Array<{ y: number, height: number, text: string, items: PdfTextItem[] }>} lines
 * @returns {{ isTable: boolean, rows: string[][] }}
 */
export function detectTableStructure(lines) {
  if (lines.length < 2) return { isTable: false, rows: [] };

  // Check if multiple lines have 2 or more distinct columns (large horizontal gaps)
  const multiColLines = lines.filter((line) => line.items.length >= 2);
  if (multiColLines.length / lines.length < 0.6) {
    return { isTable: false, rows: [] };
  }

  // Find dominant X positions
  const rows = [];
  for (const line of lines) {
    const row = line.items.map((it) => it.text.trim()).filter(Boolean);
    if (row.length > 0) {
      rows.push(row);
    }
  }

  return {
    isTable: rows.length >= 2,
    rows,
  };
}

/**
 * Reconstructs semantic blocks: headings, paragraphs, bullet lists, and tables.
 * @param {PdfTextItem[]} items
 * @returns {Array<{ type: 'heading' | 'paragraph' | 'list_item' | 'table', text?: string, level?: number, rows?: string[][] }>}
 */
export function reconstructSemanticBlocks(items) {
  const lines = groupItemsIntoLines(items);
  if (lines.length === 0) return [];

  // Determine median line height to distinguish headings
  const heights = lines.map((l) => l.height).sort((a, b) => a - b);
  const medianHeight = heights[Math.floor(heights.length / 2)] || 12;

  const blocks = [];
  let paragraphBuffer = [];

  function flushParagraph() {
    if (paragraphBuffer.length > 0) {
      blocks.push({
        type: 'paragraph',
        text: paragraphBuffer.join(' '),
      });
      paragraphBuffer = [];
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const text = line.text;
    if (!text) continue;

    // 1. Heading detection (significantly larger font height or standalone short title)
    if (line.height >= medianHeight * 1.35 && text.length < 120 && line.items.length <= 4) {
      flushParagraph();
      blocks.push({
        type: 'heading',
        level: line.height >= medianHeight * 1.8 ? 1 : 2,
        text,
      });
      continue;
    }

    // 2. List item detection (starts with bullet, dash, or number like 1., a))
    const listMatch = text.match(/^([\u2022\u2023\u25E6\u2043\u2219\*\-\+]|\d+[\.\)])\s+(.*)/);
    if (listMatch) {
      flushParagraph();
      blocks.push({
        type: 'list_item',
        text: listMatch[2],
      });
      continue;
    }

    // 3. Tabular / multi-column check
    // If line has separated items with significant horizontal spacing
    if (line.items.length >= 3) {
      // Gather consecutive multi-column lines
      const tableLines = [line];
      while (i + 1 < lines.length && lines[i + 1].items.length >= 2) {
        tableLines.push(lines[++i]);
      }
      if (tableLines.length >= 2) {
        flushParagraph();
        const table = detectTableStructure(tableLines);
        if (table.isTable) {
          blocks.push({
            type: 'table',
            rows: table.rows,
          });
          continue;
        }
      }
    }

    // Regular paragraph text: join lines
    paragraphBuffer.push(text);
  }

  flushParagraph();
  return blocks;
}
