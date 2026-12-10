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
    expect(blocks[3].type).toBe('list_item');
  });
});

describe('Pure Browser-Safe DOCX Generation', () => {
  it('builds a valid ISO OpenXML DOCX package with verifiable XML parts', async () => {
    const samplePages = [
      {
        pageNumber: 1,
        blocks: [
          { type: 'heading', level: 1, text: 'Physics Assignment' },
          { type: 'paragraph', text: 'This is the introductory problem statement.' },
          { type: 'list_item', text: 'Calculate initial velocity' },
          { type: 'list_item', text: 'Determine impact angle' },
          {
            type: 'table',
            rows: [
              ['Trial', 'Time (s)', 'Distance (m)'],
              ['1', '2.5', '12.4'],
              ['2', '3.1', '15.8'],
            ],
          },
        ],
      },
      {
        pageNumber: 2,
        blocks: [
          { type: 'heading', level: 2, text: 'Observations' },
          { type: 'paragraph', text: 'The results align with theoretical kinematics.' },
        ],
      },
    ];

    const blob = await buildDocxPackage(samplePages, { title: 'Physics Assignment' });
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');

    // Unzip and inspect internal XML structure
    const buffer = await blob.arrayBuffer();
    const zip = await JSZip.loadAsync(buffer);

    expect(zip.file('[Content_Types].xml')).not.toBeNull();
    expect(zip.file('word/document.xml')).not.toBeNull();
    expect(zip.file('word/styles.xml')).not.toBeNull();
    expect(zip.file('docProps/core.xml')).not.toBeNull();

    const docXml = await zip.file('word/document.xml').async('string');
    expect(docXml).toContain('Physics Assignment');
    expect(docXml).toContain('Calculate initial velocity');
    expect(docXml).toContain('<w:tbl>'); // Genuine table
    expect(docXml).toContain('<w:tc>'); // Table cell
    expect(docXml).toContain('<w:br w:type="page"/>'); // Page break between page 1 & 2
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
    // Ensure no raster screenshot hack
    expect(slide1Xml).not.toContain('<a:blipFill>');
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

describe('PDF to Word Multi-Column Limitation Notice UI', () => {
  const EXPECTED_NOTICE =
    'For multi-column research papers, text is extracted sequentially; slight manual column adjustment in Word may be required.';

  it('displays exact informational multi-column notice on PDF to Word before conversion starts', () => {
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
