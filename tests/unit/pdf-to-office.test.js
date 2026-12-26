import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { PdfToOfficeWorkspace } from '@/components/operations/pdf-to-office-workspace.jsx';

globalThis.React = React;
import {
  groupItemsIntoLines,
  detectTableStructure,
  findColumnSplitX,
  reconstructSemanticBlocks,
} from '@/operations/office/pdf-layout-extractor.js';
import { buildDocxPackage } from '@/operations/office/docx-builder.js';
import { buildPptxPackage } from '@/operations/office/pptx-builder.js';
import { buildXlsxPackage, getExcelColumnLetter } from '@/operations/office/xlsx-builder.js';
import {
  parsePdfDocumentModel,
  convertPdfToWord,
  convertPdfToPowerPoint,
  convertPdfToExcel,
} from '@/operations/office/../pdf-to-office.js';

describe('PDF Layout & Semantic Analysis Extractor', () => {
  it('groups raw text items with similar Y coordinates into ordered lines', () => {
    const rawItems = [
      { text: 'World', x: 100, y: 700, width: 30, height: 12 },
      { text: 'Hello', x: 50, y: 700.5, width: 30, height: 12 },
      { text: 'Second Line', x: 50, y: 650, width: 60, height: 12 },
    ];

    const lines = groupItemsIntoLines(rawItems, 2);
    expect(lines.length).toBe(2);
    expect(lines[0].text).toBe('Hello World');
    expect(lines[1].text).toBe('Second Line');
  });

  it('detects tabular structure from aligned multi-column lines', () => {
    const tableLines = [
      {
        y: 700,
        height: 12,
        items: [
          { text: 'Item', x: 50 },
          { text: 'Quantity', x: 150 },
          { text: 'Price', x: 250 },
        ],
      },
      {
        y: 680,
        height: 12,
        items: [
          { text: 'Apples', x: 50 },
          { text: '10', x: 150 },
          { text: '5.00', x: 250 },
        ],
      },
      {
        y: 660,
        height: 12,
        items: [
          { text: 'Oranges', x: 50 },
          { text: '25', x: 150 },
          { text: '12.50', x: 250 },
        ],
      },
    ];

    const result = detectTableStructure(tableLines);
    expect(result.isTable).toBe(true);
    expect(result.rows.length).toBe(3);
    expect(result.rows[0]).toEqual(['Item', 'Quantity', 'Price']);
  });

  it('reconstructs headings, bullet lists, and paragraphs from text stream', () => {
    const items = [
      // Large heading
      { text: 'Quarterly Executive Summary', x: 50, y: 750, width: 200, height: 26 },
      // Paragraph
      { text: 'During the current quarter we expanded student workspaces.', x: 50, y: 700, width: 300, height: 12 },
      // Bullet list items
      { text: '• Seamless local conversion', x: 50, y: 660, width: 150, height: 12 },
      { text: '• Zero document telemetry', x: 50, y: 640, width: 150, height: 12 },
    ];

    const blocks = reconstructSemanticBlocks(items);
    expect(blocks.length).toBe(4);
    expect(blocks[0].type).toBe('heading');
    expect(blocks[0].text).toBe('Quarterly Executive Summary');
    expect(blocks[1].type).toBe('paragraph');
    expect(blocks[2].type).toBe('list_item');
    expect(blocks[2].listType).toBe('bullet');
    expect(blocks[3].type).toBe('list_item');
    expect(blocks[3].listType).toBe('bullet');
  });

  it('does not drop subsequent lines when a candidate table fails table detection', () => {
    // First line has 3 items at widely scattered X positions, followed by 1 line with 2 items
    // Wait: if we have 3 lines where only 1 line has >= 2 items or X anchors collapse -> isTable=false
    // Trigger multiColLines with 2 items whose X anchors are within 18pt so xAnchors.length < 2
    const items = [
      { text: 'Alpha', x: 50, y: 700, width: 10, height: 12 },
      { text: 'Beta', x: 58, y: 700, width: 10, height: 12 },
      { text: 'Gamma', x: 64, y: 700, width: 10, height: 12 },
      { text: 'PreservedSecondLine', x: 52, y: 684, width: 10, height: 12 },
      { text: 'TailToken', x: 60, y: 684, width: 10, height: 12 },
      { text: 'PreservedThirdLine', x: 50, y: 668, width: 80, height: 12 },
    ];

    const blocks = reconstructSemanticBlocks(items);
    const allText = blocks.map((b) => b.text || '').join(' ');
    expect(allText).toContain('Alpha');
    expect(allText).toContain('PreservedSecondLine');
    expect(allText).toContain('TailToken');
    expect(allText).toContain('PreservedThirdLine');
  });

  it('splits paragraphs on large vertical gaps and rejoins soft-hyphenated words', () => {
    const items = [
      { text: 'This is a hyphen-', x: 50, y: 700, width: 100, height: 12 },
      { text: 'ated word across lines.', x: 50, y: 686, width: 120, height: 12 },
      // Big Y gap (40pt > 12 * 1.85 = 22.2pt)
      { text: 'Second separate paragraph starts here.', x: 50, y: 646, width: 200, height: 12 },
      // Ordered list items
      { text: '1. First step', x: 50, y: 616, width: 80, height: 12 },
      { text: '2) Second step', x: 50, y: 600, width: 80, height: 12 },
    ];

    const blocks = reconstructSemanticBlocks(items);
    expect(blocks.length).toBe(4);
    expect(blocks[0]).toEqual({ type: 'paragraph', text: 'This is a hyphenated word across lines.' });
    expect(blocks[1]).toEqual({ type: 'paragraph', text: 'Second separate paragraph starts here.' });
    expect(blocks[2]).toEqual({ type: 'list_item', listType: 'ordered', text: 'First step' });
    expect(blocks[3]).toEqual({ type: 'list_item', listType: 'ordered', text: 'Second step' });
  });

  it('orders two-column research papers cleanly without interleaving left and right columns', () => {
    const pageWidth = 600;
    const items = [
      // Full-width paper title spanning the center gutter
      { text: 'Distributed Systems Survey Paper', x: 100, y: 760, width: 400, height: 22 },
      // Left column (x: 40..260)
      { text: 'Left line one introducing the method.', x: 40, y: 710, width: 220, height: 11 },
      { text: 'Left line two describing architecture.', x: 40, y: 696, width: 220, height: 11 },
      { text: 'Left line three explaining latency.', x: 40, y: 682, width: 220, height: 11 },
      { text: 'Left line four showing throughput.', x: 40, y: 668, width: 220, height: 11 },
      { text: 'Left line five covering reliability.', x: 40, y: 654, width: 220, height: 11 },
      { text: 'Left line six concluding section.', x: 40, y: 640, width: 220, height: 11 },
      // Right column (x: 320..540)
      { text: 'Right line one presenting results.', x: 320, y: 710, width: 220, height: 11 },
      { text: 'Right line two comparing baselines.', x: 320, y: 696, width: 220, height: 11 },
      { text: 'Right line three analyzing memory.', x: 320, y: 682, width: 220, height: 11 },
      { text: 'Right line four reporting benchmarks.', x: 320, y: 668, width: 220, height: 11 },
      { text: 'Right line five discussing limits.', x: 320, y: 654, width: 220, height: 11 },
      { text: 'Right line six future research work.', x: 320, y: 640, width: 220, height: 11 },
      // Full-width footer spanning the center gutter
      { text: 'Conference Proceedings 2026 - Page 1 of 8', x: 140, y: 580, width: 320, height: 10 },
    ];

    const splitX = findColumnSplitX(items, pageWidth);
    expect(splitX).not.toBeNull();
    expect(splitX).toBeGreaterThan(250);
    expect(splitX).toBeLessThan(330);

    const blocks = reconstructSemanticBlocks(items, { pageWidth });
    const textSequence = blocks.map((b) => b.text).join(' | ');
    const titleIdx = textSequence.indexOf('Distributed Systems Survey Paper');
    const leftEndIdx = textSequence.indexOf('Left line six concluding section.');
    const rightStartIdx = textSequence.indexOf('Right line one presenting results.');
    const footerIdx = textSequence.indexOf('Conference Proceedings 2026');

    expect(titleIdx).toBeGreaterThanOrEqual(0);
    expect(leftEndIdx).toBeGreaterThan(titleIdx);
    expect(rightStartIdx).toBeGreaterThan(leftEndIdx);
    expect(footerIdx).toBeGreaterThan(rightStartIdx);
  });

  it('does not falsely split compact multi-column tables into separate columns', () => {
    const pageWidth = 600;
    const items = [];
    for (let r = 0; r < 6; r++) {
      const y = 700 - r * 16;
      items.push(
        { text: `Item${r}`, x: 50, y, width: 45, height: 11 },
        { text: `${r * 10}`, x: 210, y, width: 25, height: 11 },
        { text: `$${r}.50`, x: 410, y, width: 40, height: 11 }
      );
    }

    expect(findColumnSplitX(items, pageWidth)).toBeNull();
  });

  it('keeps two separate tables separated by a blank vertical gap distinct', () => {
    const items = [
      // Table 1 (y: 700, 684)
      { text: 'ColA', x: 50, y: 700, width: 35, height: 12 },
      { text: 'ColB', x: 200, y: 700, width: 35, height: 12 },
      { text: 'ColC', x: 350, y: 700, width: 35, height: 12 },
      { text: 'A1', x: 50, y: 684, width: 25, height: 12 },
      { text: 'B1', x: 200, y: 684, width: 25, height: 12 },
      { text: 'C1', x: 350, y: 684, width: 25, height: 12 },
      // Large blank vertical gap (60pt > 12 * 2.6 = 31.2pt)
      // Table 2 (y: 624, 608)
      { text: 'ColX', x: 50, y: 624, width: 35, height: 12 },
      { text: 'ColY', x: 200, y: 624, width: 35, height: 12 },
      { text: 'ColZ', x: 350, y: 624, width: 35, height: 12 },
      { text: 'X1', x: 50, y: 608, width: 25, height: 12 },
      { text: 'Y1', x: 200, y: 608, width: 25, height: 12 },
      { text: 'Z1', x: 350, y: 608, width: 25, height: 12 },
    ];

    const blocks = reconstructSemanticBlocks(items);
    const tables = blocks.filter((b) => b.type === 'table');
    expect(tables.length).toBe(2);
    expect(tables[0].rows.length).toBe(2);
    expect(tables[1].rows.length).toBe(2);
  });
});

describe('Pure Browser-Safe DOCX Generation', () => {
  it('builds a valid ISO OpenXML DOCX package with verifiable XML parts', async () => {
    const samplePages = [
      {
        pageNumber: 1,
        width: 842,
        height: 595, // landscape A4
        blocks: [
          { type: 'heading', level: 1, text: 'Physics Assignment' },
          { type: 'paragraph', text: 'This is the introductory problem statement.' },
          { type: 'list_item', listType: 'bullet', text: 'Calculate initial velocity' },
          { type: 'list_item', listType: 'ordered', text: 'Determine impact angle' },
          {
            type: 'table',
            rows: [
              ['Trial', 'Time (s)', 'Distance (m)'],
              ['1', '2.5'], // uneven row normalized cleanly
              ['2', '3.1', '15.8'],
            ],
          },
        ],
      },
      {
        pageNumber: 2,
        width: 595,
        height: 842, // portrait A4
        blocks: [
          { type: 'heading', level: 2, text: 'Observations' },
          { type: 'paragraph', text: 'The results align with theoretical kinematics.' },
        ],
      },
    ];

    const blob = await buildDocxPackage(samplePages, {
      title: 'Physics\x00Assignment & Lab',
      conversionMode: 'best',
    });
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');

    // Unzip and inspect internal XML structure
    const buffer = await blob.arrayBuffer();
    const zip = await JSZip.loadAsync(buffer);

    expect(zip.file('[Content_Types].xml')).not.toBeNull();
    expect(zip.file('word/document.xml')).not.toBeNull();
    expect(zip.file('word/styles.xml')).not.toBeNull();
    expect(zip.file('word/numbering.xml')).not.toBeNull();
    expect(zip.file('docProps/core.xml')).not.toBeNull();

    const docXml = await zip.file('word/document.xml').async('string');
    expect(docXml).toContain('Physics Assignment');
    expect(docXml).toContain('Calculate initial velocity');
    expect(docXml).toContain('<w:numId w:val="1"/>'); // Bullet list
    expect(docXml).toContain('<w:numId w:val="2"/>'); // Ordered list
    expect(docXml).toContain('<w:tbl>'); // Genuine table
    expect(docXml).toContain('<w:tblGrid>'); // Fixed column grid for Word & LibreOffice
    expect(docXml).toContain('<w:tblW '); // Explicit table width
    expect(docXml).toContain('<w:tblCellMar>'); // Cell padding
    expect(docXml).toContain('<w:tc>'); // Table cell
    expect(docXml).toContain('w:orient="landscape"'); // Landscape section preserved

    const numberingXml = await zip.file('word/numbering.xml').async('string');
    expect(numberingXml).toContain('w:val="decimal"');

    const coreXml = await zip.file('docProps/core.xml').async('string');
    expect(coreXml).toContain('PhysicsAssignment &amp; Lab');
    expect(coreXml).not.toContain('\x00');

    // Portrait mode single-page break check
    const portraitBlob = await buildDocxPackage(
      [
        { pageNumber: 1, blocks: [{ type: 'paragraph', text: 'Page one' }] },
        { pageNumber: 2, blocks: [{ type: 'paragraph', text: 'Page two' }] },
      ],
      { title: 'Portrait' }
    );
    const portraitZip = await JSZip.loadAsync(await portraitBlob.arrayBuffer());
    const portraitXml = await portraitZip.file('word/document.xml').async('string');
    expect(portraitXml).toContain('<w:br w:type="page"/>'); // Page break between page 1 & 2
  });
});

describe('Pure Browser-Safe PPTX Generation', () => {
  it('builds an editable PPTX presentation with slide shapes instead of full-page images', async () => {
    const samplePages = [
      {
        pageNumber: 1,
        blocks: [
          { type: 'heading', level: 1, text: 'Solar System Dynamics' },
          { type: 'paragraph', text: 'Orbital mechanics of inner planets' },
        ],
      },
      {
        pageNumber: 2,
        blocks: [
          { type: 'heading', level: 1, text: 'Key Hypotheses' },
          { type: 'list_item', text: 'Gravitational perturbations' },
          { type: 'list_item', text: 'Tidal resonance effects' },
        ],
      },
    ];

    const blob = await buildPptxPackage(samplePages, { title: 'Solar System Presentation' });
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.presentationml.presentation');

    const buffer = await blob.arrayBuffer();
    const zip = await JSZip.loadAsync(buffer);

    expect(zip.file('[Content_Types].xml')).not.toBeNull();
    expect(zip.file('ppt/presentation.xml')).not.toBeNull();
    expect(zip.file('ppt/slides/slide1.xml')).not.toBeNull();
    expect(zip.file('ppt/slides/slide2.xml')).not.toBeNull();

    const slide1Xml = await zip.file('ppt/slides/slide1.xml').async('string');
    expect(slide1Xml).toContain('Solar System Dynamics');
    expect(slide1Xml).toContain('Orbital mechanics of inner planets');
    // Ensure no raster screenshot hack in Fast mode
    expect(slide1Xml).not.toContain('<a:blipFill>');
    // Ensure valid OpenXML theme exists
    expect(zip.file('ppt/theme/theme1.xml')).not.toBeNull();
  });

  it('preserves portrait aspect ratio, renders native <a:tbl> tables, and puts text in speaker notes for image slides', async () => {
    const portraitPages = [
      {
        pageNumber: 1,
        width: 595,
        height: 842,
        blocks: [
          { type: 'heading', level: 1, text: 'Quarterly Table' },
          { type: 'list_item', listType: 'ordered', text: 'First point' },
          {
            type: 'table',
            rows: [
              ['Metric', 'Value'],
              ['Revenue', '$120k'],
            ],
          },
        ],
      },
    ];

    // Fast mode: real native editable table + portrait slide size
    const fastBlob = await buildPptxPackage(portraitPages, { title: 'Deck\x00Title' });
    const fastZip = await JSZip.loadAsync(await fastBlob.arrayBuffer());
    const presXml = await fastZip.file('ppt/presentation.xml').async('string');
    const sldSzMatch = presXml.match(/<p:sldSz cx="(\d+)" cy="(\d+)"/);
    expect(sldSzMatch).not.toBeNull();
    expect(Number(sldSzMatch[1])).toBeLessThan(Number(sldSzMatch[2])); // portrait preserved!

    const fastSlideXml = await fastZip.file('ppt/slides/slide1.xml').async('string');
    expect(fastSlideXml).toContain('<a:tbl>');
    expect(fastSlideXml).toContain('Revenue');
    expect(fastSlideXml).toContain('1. First point');
    expect(fastSlideXml).not.toContain('<a:blipFill>');

    const coreXml = await fastZip.file('docProps/core.xml').async('string');
    expect(coreXml).not.toContain('\x00');
    expect(coreXml).toContain('DeckTitle');

    // Best layout mode: crisp aspect-preserving image + Speaker Notes, NO overlapping text boxes
    const fakeJpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const bestBlob = await buildPptxPackage(portraitPages, {
      title: 'Visual Deck',
      slideImages: [{ bytes: fakeJpg, width: 893, height: 1263 }],
    });
    const bestZip = await JSZip.loadAsync(await bestBlob.arrayBuffer());
    expect(bestZip.file('ppt/media/slide1.jpg')).not.toBeNull();
    expect(bestZip.file('ppt/notesSlides/notesSlide1.xml')).not.toBeNull();

    const bestSlideXml = await bestZip.file('ppt/slides/slide1.xml').async('string');
    expect(bestSlideXml).toContain('<p:blipFill>');
    expect(bestSlideXml).not.toContain('<p:sp>'); // No doubled overlapping text!

    const notesXml = await bestZip.file('ppt/notesSlides/notesSlide1.xml').async('string');
    expect(notesXml).toContain('Quarterly Table');
    expect(notesXml).toContain('1. First point');
  });
});

describe('Pure Browser-Safe XLSX Generation', () => {
  it('converts column index to Excel column letters', () => {
    expect(getExcelColumnLetter(0)).toBe('A');
    expect(getExcelColumnLetter(1)).toBe('B');
    expect(getExcelColumnLetter(25)).toBe('Z');
    expect(getExcelColumnLetter(26)).toBe('AA');
    expect(getExcelColumnLetter(27)).toBe('AB');
  });

  it('builds a valid XLSX spreadsheet preserving numbers and table cells', async () => {
    const sampleSheets = [
      {
        name: 'Financials',
        rows: [
          ['Quarter', 'Revenue', 'Expenses', 'Profit'],
          ['Q1', 50000, 32000, 18000],
          ['Q2', 65000, 41000, 24000],
        ],
      },
    ];

    const blob = await buildXlsxPackage(sampleSheets);
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    const buffer = await blob.arrayBuffer();
    const zip = await JSZip.loadAsync(buffer);

    expect(zip.file('xl/workbook.xml')).not.toBeNull();
    expect(zip.file('xl/worksheets/sheet1.xml')).not.toBeNull();
    expect(zip.file('xl/sharedStrings.xml')).not.toBeNull();

    const sharedStringsXml = await zip.file('xl/sharedStrings.xml').async('string');
    expect(sharedStringsXml).toContain('Quarter');

    const sheetXml = await zip.file('xl/worksheets/sheet1.xml').async('string');
    expect(sheetXml).toContain('t="s"');
    // Check numeric cell encoding <v>50000</v>
    expect(sheetXml).toContain('<v>50000</v>');
    expect(sheetXml).toContain('<v>18000</v>');
    // Check auto-sized cols, dimension ref, and bold header style
    expect(sheetXml).toContain('<dimension ref="A1:D3"/>');
    expect(sheetXml).toContain('<cols>');
    expect(sheetXml).toContain('s="1"');
  });

  it('deduplicates sheet names and preserves leading zeros and long numeric IDs as strings', async () => {
    const blob = await buildXlsxPackage(
      [
        {
          name: 'Very Long Duplicate Worksheet Name Example',
          rows: [
            ['ZipCode', 'OrderId', 'Amount'],
            ['00123', '123456789012345678', '1,250.50'],
          ],
        },
        {
          name: 'Very Long Duplicate Worksheet Name Example',
          rows: [['Col'], ['Val']],
        },
      ],
      { title: 'Invoices\x002026' }
    );
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const wbXml = await zip.file('xl/workbook.xml').async('string');
    const names = Array.from(wbXml.matchAll(/name="([^"]+)"/g)).map((m) => m[1]);
    expect(names.length).toBe(2);
    expect(names[0]).not.toBe(names[1]);
    expect(names[0].length).toBeLessThanOrEqual(31);
    expect(names[1].length).toBeLessThanOrEqual(31);

    const coreXml = await zip.file('docProps/core.xml').async('string');
    expect(coreXml).toContain('Invoices2026');
    expect(coreXml).not.toContain('\x00');

    const sheet1Xml = await zip.file('xl/worksheets/sheet1.xml').async('string');
    // Leading zero zip code and 18-digit order ID remain strings (t="s"), formatted amount becomes number
    expect(sheet1Xml).toContain('r="A2" t="s"');
    expect(sheet1Xml).toContain('r="B2" t="s"');
    expect(sheet1Xml).toContain('<v>1250.5</v>');
  });
});

describe('PDF to Office Conversion Workflow with Mocked and Synthetic Inputs', () => {
  // Helper to create synthetic test PDF with known structure
  async function makeSyntheticPdf(textLines = ['Sample Document Header', 'This is regular text.']) {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([600, 800]);

    let y = 700;
    for (const line of textLines) {
      page.drawText(line, {
        x: 50,
        y,
        size: y === 700 ? 20 : 12,
        font,
        color: rgb(0, 0, 0),
      });
      y -= 30;
    }

    const bytes = await doc.save();
    return new File([bytes], 'sample.pdf', { type: 'application/pdf' });
  }

  it('rejects scanned/raster-only PDFs with an explicit unsupported error', async () => {
    // Mock pdfjs returning a page with 0 text items (simulating a pure scan)
    const mockPdfjsScanned = {
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 1,
          getPage: () =>
            Promise.resolve({
              getViewport: () => ({ width: 600, height: 800 }),
              getTextContent: () => Promise.resolve({ items: [] }),
            }),
        }),
      }),
    };

    const emptyPdfFile = await makeSyntheticPdf([]);

    await expect(convertPdfToWord(emptyPdfFile, { pdfjsInstance: mockPdfjsScanned })).rejects.toThrow(
      'scanned raster images'
    );

    await expect(convertPdfToPowerPoint(emptyPdfFile, { pdfjsInstance: mockPdfjsScanned })).rejects.toThrow(
      'scanned raster images'
    );

    await expect(convertPdfToExcel(emptyPdfFile, { pdfjsInstance: mockPdfjsScanned })).rejects.toThrow(
      'scanned raster images'
    );
  });

  it('successfully converts digital text PDF to DOCX, PPTX, and XLSX using mock PDF.js', async () => {
    const mockPdfjsWithContent = {
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 1,
          getPage: () =>
            Promise.resolve({
              getViewport: () => ({ width: 600, height: 800 }),
              getTextContent: () =>
                Promise.resolve({
                  items: [
                    { str: 'Annual Laboratory Report', transform: [1, 0, 0, 1, 50, 720], width: 200, height: 24 },
                    { str: 'Experiment Description', transform: [1, 0, 0, 1, 50, 680], width: 150, height: 16 },
                    { str: '• Step 1: Calibration', transform: [1, 0, 0, 1, 50, 640], width: 120, height: 12 },
                    { str: '• Step 2: Measurement', transform: [1, 0, 0, 1, 50, 620], width: 120, height: 12 },
                    { str: 'Measurement', transform: [1, 0, 0, 1, 50, 560], width: 80, height: 12 },
                    { str: 'Value', transform: [1, 0, 0, 1, 150, 560], width: 40, height: 12 },
                    { str: 'Status', transform: [1, 0, 0, 1, 250, 560], width: 50, height: 12 },
                    { str: 'Temp', transform: [1, 0, 0, 1, 50, 540], width: 40, height: 12 },
                    { str: '24.5', transform: [1, 0, 0, 1, 150, 540], width: 30, height: 12 },
                    { str: 'Normal', transform: [1, 0, 0, 1, 250, 540], width: 45, height: 12 },
                  ],
                }),
            }),
        }),
      }),
    };

    const pdfFile = await makeSyntheticPdf(['Report']);

    // Word conversion
    const docxResult = await convertPdfToWord(pdfFile, { pdfjsInstance: mockPdfjsWithContent });
    expect(docxResult.blob).toBeInstanceOf(Blob);
    expect(docxResult.pageCount).toBe(1);

    // PowerPoint conversion
    const pptxResult = await convertPdfToPowerPoint(pdfFile, { pdfjsInstance: mockPdfjsWithContent });
    expect(pptxResult.blob).toBeInstanceOf(Blob);
    expect(pptxResult.slideCount).toBe(1);

    // Excel conversion
    const xlsxResult = await convertPdfToExcel(pdfFile, { pdfjsInstance: mockPdfjsWithContent });
    expect(xlsxResult.blob).toBeInstanceOf(Blob);
    expect(xlsxResult.sheetCount).toBeGreaterThanOrEqual(1);
    expect(xlsxResult.extractedTables.length).toBeGreaterThan(0);
  });

  it('respects AbortSignal cancellation during document parsing and conversion', async () => {
    const mockPdfjsWithContent = {
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 3,
          getPage: () =>
            Promise.resolve({
              getViewport: () => ({ width: 600, height: 800 }),
              getTextContent: () =>
                Promise.resolve({
                  items: [{ str: 'Sample page content', transform: [1, 0, 0, 1, 50, 700], width: 100, height: 12 }],
                }),
            }),
        }),
      }),
    };

    const pdfFile = await makeSyntheticPdf(['Report']);
    const controller = new AbortController();
    controller.abort(); // pre-aborted signal

    await expect(
      convertPdfToWord(pdfFile, { pdfjsInstance: mockPdfjsWithContent, signal: controller.signal })
    ).rejects.toThrow('Conversion was cancelled');
  });
});

describe('PDF to Word Capability Notice UI', () => {
  const EXPECTED_NOTICE =
    'Preserves headings, lists, tables, and smart reading order for two-column PDFs in an editable Word file.';

  it('displays concise capability notice on PDF to Word before conversion starts', () => {
    const html = renderToStaticMarkup(React.createElement(PdfToOfficeWorkspace, { targetFormat: 'word' }));
    expect(html).toContain(EXPECTED_NOTICE);
    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-live="polite"');
    expect(html).not.toContain('Cannot Complete Conversion');
  });

  it('does not display the PDF-to-Word multi-column notice on PowerPoint or Excel conversion pages', () => {
    const pptHtml = renderToStaticMarkup(React.createElement(PdfToOfficeWorkspace, { targetFormat: 'powerpoint' }));
    const xlsxHtml = renderToStaticMarkup(React.createElement(PdfToOfficeWorkspace, { targetFormat: 'excel' }));
    expect(pptHtml).not.toContain(EXPECTED_NOTICE);
    expect(xlsxHtml).not.toContain(EXPECTED_NOTICE);
  });
});
