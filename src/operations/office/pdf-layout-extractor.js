/**
 * @fileoverview Optimized layout and semantic analysis for extracted PDF text.
 * - Uses getTextContent({ includeMarkedContent: false })
 * - Single O(n log n) sort + single-pass line clustering
 * - X-position histogram for multi-column detection
 * - Shared X/Y grid alignment for table extraction
 * - Cached document-wide median font-size statistics for heading detection
 */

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
  const textContent = await pdfPage.getTextContent({ includeMarkedContent: false });

  const items = [];
  const rawItems = textContent.items || [];
  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i];
    const str = item.str || '';
    if (!str.trim()) continue;

    const transform = item.transform;
    const x = transform[4];
    const y = transform[5];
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
 * Computes median font height across a set of items/lines (cached per document).
 * @param {Array<{ height: number }>} items
 * @returns {number}
 */
export function computeMedianFontHeight(items) {
  if (!items || items.length === 0) return 12;
  const heights = new Float64Array(items.length);
  for (let i = 0; i < items.length; i++) {
    heights[i] = items[i].height || 12;
  }
  heights.sort();
  return heights[Math.floor(heights.length / 2)] || 12;
}

/**
 * Detects multi-column layouts using an X-position histogram.
 * @param {PdfTextItem[]} items
 * @param {number} [pageWidth=595]
 * @returns {boolean}
 */
export function detectColumnsHistogram(items, pageWidth = 595) {
  if (!items || items.length < 12 || pageWidth <= 0) return false;

  const bucketCount = 24;
  const bucketWidth = pageWidth / bucketCount;
  const hist = new Uint32Array(bucketCount);

  for (let i = 0; i < items.length; i++) {
    const idx = Math.max(0, Math.min(bucketCount - 1, Math.floor(items[i].x / bucketWidth)));
    hist[idx]++;
  }

  const leftHalf = hist.subarray(1, Math.floor(bucketCount * 0.42));
  const midGap = hist.subarray(Math.floor(bucketCount * 0.42), Math.ceil(bucketCount * 0.58));
  const rightHalf = hist.subarray(Math.ceil(bucketCount * 0.58), bucketCount - 1);

  let leftMax = 0;
  for (let i = 0; i < leftHalf.length; i++) if (leftHalf[i] > leftMax) leftMax = leftHalf[i];

  let rightMax = 0;
  for (let i = 0; i < rightHalf.length; i++) if (rightHalf[i] > rightMax) rightMax = rightHalf[i];

  let midMin = Infinity;
  for (let i = 0; i < midGap.length; i++) if (midGap[i] < midMin) midMin = midGap[i];

  return leftMax >= 4 && rightMax >= 4 && midMin <= 1;
}

/**
 * Reconstructs lines from raw items by sorting once O(n log n) and clustering in a single pass.
 * @param {PdfTextItem[]} items
 * @param {number} [yTolerance=4]
 * @returns {Array<{ y: number, height: number, text: string, items: PdfTextItem[] }>}
 */
export function groupItemsIntoLines(items, yTolerance = 4) {
  if (!items || items.length === 0) return [];

  // Single O(n log n) sort: top-to-bottom (descending Y), then left-to-right (ascending X)
  const sorted = items.slice().sort((a, b) => {
    const dy = b.y - a.y;
    if (Math.abs(dy) <= yTolerance) {
      return a.x - b.x;
    }
    return dy;
  });

  const lines = [];
  let currentLine = {
    y: sorted[0].y,
    height: sorted[0].height,
    items: [sorted[0]],
  };

  for (let i = 1; i < sorted.length; i++) {
    const item = sorted[i];
    if (Math.abs(item.y - currentLine.y) <= yTolerance) {
      currentLine.items.push(item);
      if (item.height > currentLine.height) {
        currentLine.height = item.height;
      }
    } else {
      if (currentLine.items.length > 1) {
        currentLine.items.sort((a, b) => a.x - b.x);
      }
      currentLine.text = currentLine.items.map((it) => it.text).join(' ').trim();
      lines.push(currentLine);

      currentLine = {
        y: item.y,
        height: item.height,
        items: [item],
      };
    }
  }

  if (currentLine.items.length > 1) {
    currentLine.items.sort((a, b) => a.x - b.x);
  }
  currentLine.text = currentLine.items.map((it) => it.text).join(' ').trim();
  lines.push(currentLine);

  return lines;
}

/**
 * Detects whether consecutive lines form a tabular structure based on shared X-column alignment.
 * @param {Array<{ y: number, height: number, text: string, items: PdfTextItem[] }>} lines
 * @returns {{ isTable: boolean, rows: string[][] }}
 */
export function detectTableStructure(lines) {
  if (lines.length < 2) return { isTable: false, rows: [] };

  const multiColLines = lines.filter((line) => line.items.length >= 2);
  if (multiColLines.length / lines.length < 0.6) {
    return { isTable: false, rows: [] };
  }

  // Cluster shared X column anchors (tolerance 18pt)
  const xAnchors = [];
  for (const line of multiColLines) {
    for (const item of line.items) {
      const existing = xAnchors.find((ax) => Math.abs(ax - item.x) <= 18);
      if (existing === undefined) {
        xAnchors.push(item.x);
      }
    }
  }
  xAnchors.sort((a, b) => a - b);

  if (xAnchors.length < 2) {
    return { isTable: false, rows: [] };
  }

  const rows = [];
  for (const line of lines) {
    // If all items fit cleanly into distinct X anchors, align to grid; otherwise fallback to compact cells
    const row = new Array(xAnchors.length).fill('');
    let usedGrid = true;
    for (const item of line.items) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let c = 0; c < xAnchors.length; c++) {
        const d = Math.abs(xAnchors[c] - item.x);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = c;
        }
      }
      if (bestDist > 40) {
        usedGrid = false;
        break;
      }
      row[bestIdx] = row[bestIdx] ? `${row[bestIdx]} ${item.text.trim()}` : item.text.trim();
    }

    if (usedGrid) {
      if (row.some(Boolean)) rows.push(row);
    } else {
      const compact = line.items.map((it) => it.text.trim()).filter(Boolean);
      if (compact.length > 0) rows.push(compact);
    }
  }

  // Trim trailing empty columns if all rows are compact
  return {
    isTable: rows.length >= 2,
    rows,
  };
}

/**
 * Reconstructs semantic blocks: headings, paragraphs, bullet lists, and tables.
 * @param {PdfTextItem[]} items
 * @param {Object} [options={}]
 * @param {number} [options.medianFontHeight] - Cached document-wide median font height.
 * @returns {Array<{ type: 'heading' | 'paragraph' | 'list_item' | 'table', text?: string, level?: number, rows?: string[][] }>}
 */
export function reconstructSemanticBlocks(items, options = {}) {
  const lines = groupItemsIntoLines(items);
  if (lines.length === 0) return [];

  const medianHeight = options.medianFontHeight || computeMedianFontHeight(lines);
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

    // 1. Heading detection
    if (line.height >= medianHeight * 1.35 && text.length < 120 && line.items.length <= 4) {
      flushParagraph();
      blocks.push({
        type: 'heading',
        level: line.height >= medianHeight * 1.8 ? 1 : 2,
        text,
      });
      continue;
    }

    // 2. List item detection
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
    if (line.items.length >= 3) {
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

    paragraphBuffer.push(text);
  }

  flushParagraph();
  return blocks;
}
