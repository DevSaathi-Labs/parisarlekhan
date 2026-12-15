import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { unzipSync, strFromU8 } from 'fflate';
import { imagesToPdf } from '@/operations/images-to-pdf.js';
import { parsePdfDocumentModel, convertPdfToWord, convertPdfToPowerPoint, convertPdfToExcel } from '@/operations/pdf-to-office.js';
import { applyMultipleAnnotationsToPdf } from '@/operations/overlays.js';

// Real 1x1 and 2x1 PNG fixtures (no mocked imageProcessor)
const REAL_PNG_BYTES = new Uint8Array([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0,
  31, 21, 196, 137, 0, 0, 0, 11, 73, 68, 65, 84, 8, 215, 99, 96, 0, 2, 0, 0, 5, 0, 1, 226, 38, 5, 155,
  0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
]);

async function buildInvoicePdfFile() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const p1 = doc.addPage([595, 842]);
  p1.drawText('Quarterly Financial Report', { x: 50, y: 780, size: 20, font: bold, color: rgb(0, 0, 0) });
  p1.drawText('Prepared for DevSaathi Labs verification.', { x: 50, y: 745, size: 12, font, color: rgb(0.2, 0.2, 0.2) });

  // Structured table rows at distinct X columns
  const rows = [
    ['Item', 'Qty', 'Amount', 'Date'],
    ['Cloud', '2', '1200.50', '2026-12-15'],
    ['Refund', '1', '-45.25', '2026-12-14'],
    ['License', '3', '$99.95', '2026-12-10'],
  ];
  const colX = [50, 180, 260, 360];
  rows.forEach((row, rIdx) => {
    const y = 690 - rIdx * 22;
    row.forEach((cell, cIdx) => {
      p1.drawText(cell, { x: colX[cIdx], y, size: 11, font: rIdx === 0 ? bold : font, color: rgb(0, 0, 0) });
    });
  });

  const p2 = doc.addPage([842, 595]);
  p2.drawText('Page Two Summary', { x: 50, y: 520, size: 18, font: bold, color: rgb(0, 0, 0) });
  p2.drawText('Landscape page content preserved.', { x: 50, y: 490, size: 12, font, color: rgb(0, 0, 0) });

  const bytes = await doc.save();
  return new File([bytes], 'financial-invoice.pdf', { type: 'application/pdf' });
}

async function buildScannedImageOnlyPdfFile() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const png = await doc.embedPng(REAL_PNG_BYTES);
  page.drawImage(png, { x: 50, y: 50, width: 400, height: 600 });
  return new File([await doc.save()], 'scanned-only.pdf', { type: 'application/pdf' });
}

describe('Unmocked End-to-End Functional Verification', () => {
  it('Scan/JPG to PDF: builds a real multi-page PDF from real PNG files without mocked processors', async () => {
    const png1 = new File([REAL_PNG_BYTES], 'scan1.png', { type: 'image/png' });
    const png2 = new File([REAL_PNG_BYTES], 'scan2.png', { type: 'image/png' });

    const out = await imagesToPdf([png1, png2], { pageSize: 'A4', orientation: 'portrait', margin: 20 });
    expect(out.pageCount).toBe(2);
    expect(out.blob.type).toBe('application/pdf');
    expect(out.blob.size).toBeGreaterThan(0);

    const reopened = await PDFDocument.load(new Uint8Array(await out.blob.arrayBuffer()));
    expect(reopened.getPageCount()).toBe(2);
    expect(reopened.getPage(0).getSize()).toEqual({ width: 595.28, height: 841.89 });
  });

  it('PDF to Word/PowerPoint/Excel: parses real PDF via real pdfjs-dist and builds valid DOCX, PPTX, XLSX', async () => {
    const invoicePdf = await buildInvoicePdfFile();
    const model = await parsePdfDocumentModel(invoicePdf, pdfjsLib);

    expect(model.numPages).toBe(2);
    expect(model.isScanned).toBe(false);

    const docxOut = await convertPdfToWord(invoicePdf, { parsedModel: model });
    const docxZip = unzipSync(new Uint8Array(await docxOut.blob.arrayBuffer()));
    expect(docxZip['[Content_Types].xml']).toBeDefined();
    expect(docxZip['_rels/.rels']).toBeDefined();
    const docXml = strFromU8(docxZip['word/document.xml']);
    expect(docXml).toContain('Quarterly Financial Report');
    expect(docXml).toContain('Landscape page content preserved');

    const pptxOut = await convertPdfToPowerPoint(invoicePdf, { parsedModel: model });
    const pptxZip = unzipSync(new Uint8Array(await pptxOut.blob.arrayBuffer()));
    expect(pptxZip['ppt/presentation.xml']).toBeDefined();
    expect(strFromU8(pptxZip['ppt/slides/slide1.xml'])).toContain('Quarterly Financial Report');
    expect(strFromU8(pptxZip['ppt/slides/slide2.xml'])).toContain('Page Two Summary');

    const xlsxOut = await convertPdfToExcel(invoicePdf, { parsedModel: model });
    const xlsxZip = unzipSync(new Uint8Array(await xlsxOut.blob.arrayBuffer()));
    expect(xlsxZip['xl/workbook.xml']).toBeDefined();
    const sstXml = strFromU8(xlsxZip['xl/sharedStrings.xml']);
    const sheetXml = strFromU8(xlsxZip['xl/worksheets/sheet1.xml']);
    expect(sstXml).toContain('Cloud');
    expect(sheetXml).toContain('<v>1200.5</v>');
    expect(sheetXml).toContain('<v>-45.25</v>');

    // Independent Python 3 zipfile CRC + xml.etree.ElementTree validation
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pl-ooxml-'));
    try {
      fs.writeFileSync(path.join(tmpDir, 'out.docx'), Buffer.from(await docxOut.blob.arrayBuffer()));
      fs.writeFileSync(path.join(tmpDir, 'out.pptx'), Buffer.from(await pptxOut.blob.arrayBuffer()));
      fs.writeFileSync(path.join(tmpDir, 'out.xlsx'), Buffer.from(await xlsxOut.blob.arrayBuffer()));
      const pyScript = [
        'import sys, zipfile, xml.etree.ElementTree as ET',
        'd = sys.argv[1]',
        'checks = [("out.docx", ["[Content_Types].xml", "_rels/.rels", "word/document.xml", "word/styles.xml"]), ("out.pptx", ["[Content_Types].xml", "_rels/.rels", "ppt/presentation.xml", "ppt/slides/slide1.xml"]), ("out.xlsx", ["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/sharedStrings.xml", "xl/worksheets/sheet1.xml"])]',
        'for fn, req in checks:',
        '  with zipfile.ZipFile(f"{d}/{fn}") as z:',
        '    assert z.testzip() is None',
        '    names = set(z.namelist())',
        '    for r in req: assert r in names',
        '    for n in names:',
        '      if n.endswith((".xml", ".rels")): ET.fromstring(z.read(n))',
      ].join('\n');
      execFileSync('python', ['-c', pyScript, tmpDir], { stdio: 'pipe' });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    // Scanned image-only PDF must be flagged as scanned and rejected by non-OCR Office path
    const scannedPdf = await buildScannedImageOnlyPdfFile();
    const scannedModel = await parsePdfDocumentModel(scannedPdf, pdfjsLib);
    expect(scannedModel.isScanned).toBe(true);
    await expect(convertPdfToWord(scannedPdf, { parsedModel: scannedModel })).rejects.toThrow(/scanned/i);
  });

  it('Edit PDF: adds text annotation and permanently removes redacted text verified by real pdfjs-dist extraction', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([600, 800]);
    page.drawText('PUBLIC_HEADER', { x: 50, y: 740, size: 16, font });
    page.drawText('CONFIDENTIAL_TOKEN_9876', { x: 50, y: 400, size: 14, font });
    const src = new File([await doc.save()], 'redact-e2e.pdf', { type: 'application/pdf' });

    const edited = await applyMultipleAnnotationsToPdf(src, [
      { type: 'redact', xPercent: 25, yPercent: 50, widthPercent: 45, heightPercent: 10, pageNumbers: [1] },
      { type: 'text', text: 'APPROVED_NOTE', xPercent: 50, yPercent: 20, fontSize: 14, pageNumbers: [1] },
    ]);

    const pdfBytes = new Uint8Array(await edited.blob.arrayBuffer());
    const parsed = await pdfjsLib.getDocument({ data: pdfBytes }).promise;
    const p1 = await parsed.getPage(1);
    const tc = await p1.getTextContent();
    const extractedText = tc.items.map((it) => it.str).join(' ');
    await parsed.destroy();

    expect(extractedText).toContain('PUBLIC_HEADER');
    expect(extractedText).toContain('APPROVED_NOTE');
    expect(extractedText).not.toContain('CONFIDENTIAL_TOKEN_9876');
  });
});
