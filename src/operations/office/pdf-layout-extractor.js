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
 * Checks whether an item behaves like prose (long enough to distinguish a
 * multi-column paper from a narrow numeric table).
 * @param {PdfTextItem} item
 * @param {number} pageWidth
 * @returns {boolean}
 */
function isProseLikeItem(item, pageWidth) {
  const len = (item.text || '').trim().length;
  return len >= 18 || (item.width || 0) >= pageWidth * 0.16;
}

/**
 * Finds the horizontal gutter X coordinate separating a true 2-column prose
 * layout (such as research papers or newsletters). Returns null for
 * single-column pages or tabular layouts so tables stay intact.
 *
 * @param {PdfTextItem[]} items
 * @param {number} [pageWidth=0]
 * @returns {number | null}
 */
export function findColumnSplitX(items, pageWidth = 0) {
  if (!items || items.length < 14 || !Number.isFinite(pageWidth) || pageWidth <= 0) {
    return null;
  }

  const startX = pageWidth * 0.38;
  const endX = pageWidth * 0.62;
  const steps = 16;
  const stepSize = (endX - startX) / steps;
  const maxCrossing = Math.max(4, Math.floor(items.length * 0.18));

  let best = null;

  for (let s = 0; s <= steps; s++) {
    const splitX = startX + s * stepSize;
    let leftCount = 0;
    let rightCount = 0;
    let crossingCount = 0;
    let leftProse = 0;
    let rightProse = 0;
    let leftMaxX = 0;
    let rightMinX = pageWidth;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const itStart = it.x;
      const itEnd = it.x + Math.max(0, it.width || 0);

      // Item crosses the gutter horizontally (e.g. wide title, abstract, footer, or single-column prose)
      if (itStart < splitX - 8 && itEnd > splitX + 8) {
        crossingCount++;
        if (crossingCount > maxCrossing) break;
        continue;
      }

      const center = itStart + Math.max(0, it.width || 0) * 0.5;
      if (center < splitX) {
        leftCount++;
        if (isProseLikeItem(it, pageWidth)) leftProse++;
        if (itEnd > leftMaxX) leftMaxX = itEnd;
      } else {
        rightCount++;
        if (isProseLikeItem(it, pageWidth)) rightProse++;
        if (itStart < rightMinX) rightMinX = itStart;
      }
    }

    if (crossingCount > maxCrossing) continue;
    if (leftCount < 6 || rightCount < 6) continue;
    // Guard against splitting regular 2- or 3-column tables whose cells are short tokens
    if (leftProse < 2 || rightProse < 2) continue;

    // Require a reasonable visual gap or at least clear non-overlapping horizontal separation
    const gutterWidth = rightMinX - leftMaxX;
    if (gutterWidth < -10) continue;

    const distFromCenter = Math.abs(splitX - pageWidth * 0.5);
    const score = crossingCount * 100 - Math.min(gutterWidth, 40) + distFromCenter * 0.1;

    if (!best || score < best.score) {
      best = { splitX, score, crossingCount, gutterWidth };
    }
  }

  return best ? best.splitX : null;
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

  // Also track right-edge anchors so right-aligned numeric columns align accurately
  const rightAnchors = xAnchors.map((ax) => {
    let maxRight = ax;
    for (const line of multiColLines) {
      for (const item of line.items) {
        if (Math.abs(item.x - ax) <= 18) {
          const r = item.x + Math.max(0, item.width || 0);
          if (r > maxRight) maxRight = r;
        }
      }
    }
    return maxRight;
  });

  const rows = [];
  for (const line of lines) {
    // Match items to nearest column using left edge or right edge (handles right-aligned numbers)
    const row = new Array(xAnchors.length).fill('');
    let usedGrid = true;
    for (const item of line.items) {
      const itemRight = item.x + Math.max(0, item.width || 0);
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let c = 0; c < xAnchors.length; c++) {
        const dLeft = Math.abs(xAnchors[c] - item.x);
        const dRight = rightAnchors[c] > xAnchors[c] ? Math.abs(rightAnchors[c] - itemRight) : Infinity;
        const d = Math.min(dLeft, dRight);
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
 * Reconstructs linear semantic blocks (headings, paragraphs, lists, tables)
 * from a single reading-order region.
 */
function reconstructLinearBlocks(items, medianHeight) {
  const lines = groupItemsIntoLines(items);
  if (lines.length === 0) return [];

  const resolvedMedian = medianHeight || computeMedianFontHeight(lines);
  const blocks = [];
  let paragraphBuffer = [];
  let lastParagraphY = null;

  function joinParagraphLines(buffer) {
    let result = '';
    for (let k = 0; k < buffer.length; k++) {
      const part = buffer[k].trim();
      if (!part) continue;
      if (!result) {
        result = part;
      } else if (/[A-Za-z]-$/.test(result) && /^[a-z]/.test(part)) {
        // Rejoin soft-hyphenated word split across lines
        result = result.slice(0, -1) + part;
      } else {
        result += ` ${part}`;
      }
    }
    return result;
  }

  function flushParagraph() {
    if (paragraphBuffer.length > 0) {
      const joined = joinParagraphLines(paragraphBuffer);
      if (joined) {
        blocks.push({
          type: 'paragraph',
          text: joined,
        });
      }
      paragraphBuffer = [];
      lastParagraphY = null;
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const text = line.text;
    if (!text) continue;

    // 1. Heading detection
    if (line.height >= resolvedMedian * 1.35 && text.length < 120 && line.items.length <= 4) {
      flushParagraph();
      blocks.push({
        type: 'heading',
        level: line.height >= resolvedMedian * 1.8 ? 1 : 2,
        text,
      });
      continue;
    }

    // 2. List item detection (bullet vs ordered)
    const bulletMatch = text.match(/^[\u2022\u2023\u25E6\u2043\u2219\*\-\+]\s+(.*)/);
    if (bulletMatch) {
      flushParagraph();
      blocks.push({
        type: 'list_item',
        listType: 'bullet',
        text: bulletMatch[1].trim(),
      });
      continue;
    }

    const orderedMatch = text.match(/^(\d+)[\.\)]\s+(.*)/);
    if (orderedMatch) {
      flushParagraph();
      blocks.push({
        type: 'list_item',
        listType: 'ordered',
        text: orderedMatch[2].trim(),
      });
      continue;
    }

    // 3. Tabular / multi-column check (stop lookahead on blank vertical gaps so separate tables never merge)
    if (line.items.length >= 3) {
      const tableLines = [line];
      let j = i;
      while (j + 1 < lines.length && lines[j + 1].items.length >= 2) {
        const prev = lines[j];
        const next = lines[j + 1];
        const maxGap = Math.max(resolvedMedian, prev.height) * 2.6;
        if (Math.abs(prev.y - next.y) > maxGap) break;
        tableLines.push(next);
        j++;
      }
      if (tableLines.length >= 2) {
        const table = detectTableStructure(tableLines);
        if (table.isTable) {
          flushParagraph();
          blocks.push({
            type: 'table',
            rows: table.rows,
          });
          i = j;
          continue;
        }
      }
    }

    // 4. Split paragraphs when vertical gap between lines exceeds normal line leading
    const lineGapThreshold = Math.max(resolvedMedian, line.height) * 1.85;
    if (lastParagraphY !== null && Math.abs(lastParagraphY - line.y) > lineGapThreshold) {
      flushParagraph();
    }

    paragraphBuffer.push(text);
    lastParagraphY = line.y;
  }

  flushParagraph();
  return blocks;
}

/**
 * Reconstructs semantic blocks: headings, paragraphs, bullet/ordered lists, and tables.
 * When `pageWidth` is provided and a clear 2-column prose gutter is detected, items are
 * automatically ordered into full-width spanning bands -> left column -> right column.
 *
 * @param {PdfTextItem[]} items
 * @param {Object} [options={}]
 * @param {number} [options.medianFontHeight] - Cached document-wide median font height.
 * @param {number} [options.pageWidth] - Page width in PDF points for column ordering.
 * @returns {Array<{ type: 'heading' | 'paragraph' | 'list_item' | 'table', text?: string, level?: number, listType?: 'bullet' | 'ordered', rows?: string[][] }>}
 */
export function reconstructSemanticBlocks(items, options = {}) {
  if (!items || items.length === 0) return [];
  const medianHeight = options.medianFontHeight || computeMedianFontHeight(items);
  const splitX = options.pageWidth ? findColumnSplitX(items, options.pageWidth) : null;

  if (splitX === null) {
    return reconstructLinearBlocks(items, medianHeight);
  }

  // Partition into full-width spanning items vs left/right column items
  const spanningItems = [];
  const columnarItems = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const itStart = it.x;
    const itEnd = it.x + Math.max(0, it.width || 0);
    if (itStart < splitX - 8 && itEnd > splitX + 8) {
      spanningItems.push(it);
    } else {
      columnarItems.push(it);
    }
  }

  const spanningLines = groupItemsIntoLines(spanningItems);
  const blocks = [];

  function emitColumnBand(bandItems) {
    if (bandItems.length === 0) return;
    const left = [];
    const right = [];
    for (let i = 0; i < bandItems.length; i++) {
      const it = bandItems[i];
      const center = it.x + Math.max(0, it.width || 0) * 0.5;
      if (center < splitX) left.push(it);
      else right.push(it);
    }
    if (left.length > 0) blocks.push(...reconstructLinearBlocks(left, medianHeight));
    if (right.length > 0) blocks.push(...reconstructLinearBlocks(right, medianHeight));
  }

  if (spanningLines.length === 0) {
    emitColumnBand(columnarItems);
    return blocks;
  }

  // Use spanning lines (top-to-bottom descending Y) as vertical band dividers
  // so titles/abstracts stay at the top, columns stay intact, and footers stay at the bottom.
  let remaining = columnarItems;
  for (let s = 0; s < spanningLines.length; s++) {
    const spanLine = spanningLines[s];
    const bandY = spanLine.y + 2;
    const above = [];
    const below = [];
    for (let i = 0; i < remaining.length; i++) {
      if (remaining[i].y > bandY) above.push(remaining[i]);
      else below.push(remaining[i]);
    }
    emitColumnBand(above);
    blocks.push(...reconstructLinearBlocks(spanLine.items, medianHeight));
    remaining = below;
  }
  emitColumnBand(remaining);

  return blocks;
}
