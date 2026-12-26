import { describe, it, expect, afterEach } from 'vitest';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { unzipSync, strFromU8 } from 'fflate';
import { mergePdfDocuments } from '@/operations/merge.js';
import { extractPages, removePages, splitIntoGroups } from '@/operations/split.js';
import { organizePdfPages } from '@/operations/organize.js';
import { rotatePdfPages } from '@/operations/rotate.js';
import { compressPdf } from '@/operations/compress.js';
import { resizePdfPages } from '@/operations/resize.js';
import { cropPdfPages } from '@/operations/crop.js';
import { applyMultipleAnnotationsToPdf, addPageNumbers, addWatermark } from '@/operations/overlays.js';
import { imagesToPdf } from '@/operations/images-to-pdf.js';
import { convertHtmlToPdf } from '@/operations/html-to-pdf.js';
import { convertPdfToWord, convertPdfToPowerPoint, convertPdfToExcel } from '@/operations/pdf-to-office.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';

const TINY_PNG = new Uint8Array([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0,
  31, 21, 196, 137, 0, 0, 0, 11, 73, 68, 65, 84, 8, 215, 99, 96, 0, 2, 0, 0, 5, 0, 1, 226, 38, 5, 155,
  0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
]);

async function makeFixturePdf(name, pages = [{ width: 595, height: 842, rotation: 0 }]) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages.length; i++) {
    const p = doc.addPage([pages[i].width, pages[i].height]);
    if (pages[i].rotation) p.setRotation(degrees(pages[i].rotation));
    p.drawText(`${name} page ${i + 1}`, { x: 40, y: Math.max(40, pages[i].height - 60), size: 12, font, color: rgb(0, 0, 0) });
  }
  return new File([await doc.save()], name, { type: 'application/pdf' });
}

describe('Final QA — 10-Cycle Repeated-Use & Output Integrity Across Supported Tools', () => {
  afterEach(() => {
    while (concurrencyGuard.isBusy()) concurrencyGuard.release('qa-cleanup');
  });

  it('runs 10 consecutive cycles of PDF organization & modification tools with valid reopened PDFs and zero lock leaks', async () => {
    const pdfA = await makeFixturePdf('a.pdf', [
      { width: 595, height: 842, rotation: 0 },
      { width: 842, height: 595, rotation: 90 },
    ]);
    const pdfB = await makeFixturePdf('b.pdf', [
      { width: 612, height: 792, rotation: 180 },
      { width: 595, height: 842, rotation: 0 },
    ]);

    for (let cycle = 0; cycle < 10; cycle++) {
      const ops = [
        () => mergePdfDocuments([pdfA, pdfB]),
        () => extractPages(pdfB, [2, 1]),
        () => removePages(pdfB, [1]),
        () => organizePdfPages(pdfA, [2, 1], { pageRotations: { 1: 90 } }),
        () => rotatePdfPages(pdfA, { rotationAngle: 90, direction: 'clockwise', target: 'all' }),
        () => compressPdf(pdfA, { mode: 'recommended' }),
        () => resizePdfPages(pdfA, { targetPreset: 'A4', orientation: 'portrait', mode: 'contain' }),
        () => cropPdfPages(pdfA, { targetScope: 'all', cropBox: { x: 20, y: 20, width: 400, height: 400 } }),
        () => applyMultipleAnnotationsToPdf(pdfA, [{ type: 'text', text: `Cycle ${cycle}`, xPercent: 50, yPercent: 50 }]),
        () => addPageNumbers(pdfB, { startNumber: cycle + 1, position: 'bottom-center' }),
        () => addWatermark(pdfA, { watermarkText: `WM-${cycle}`, opacity: 0.3 }),
      ];

      for (let i = 0; i < ops.length; i++) {
        concurrencyGuard.acquire(`qa-cycle-${cycle}-op-${i}`);
        try {
          const res = await ops[i]();
          expect(res.blob.size).toBeGreaterThan(0);
          const reopened = await PDFDocument.load(new Uint8Array(await res.blob.arrayBuffer()));
          expect(reopened.getPageCount()).toBeGreaterThanOrEqual(1);
        } finally {
          concurrencyGuard.release(`qa-cycle-${cycle}-op-${i}`);
        }
        expect(concurrencyGuard.isBusy()).toBe(false);
      }
    }
  });

  it('runs 10 consecutive cycles of conversion tools (Split ZIP, Images->PDF, HTML->PDF, PDF->Word/PPTX/XLSX)', async () => {
    const pdf = await makeFixturePdf('conv.pdf', [{ width: 595, height: 842 }, { width: 842, height: 595 }]);
    const imgFile = new File([TINY_PNG], 'dot.png', { type: 'image/png' });
    const mockImageProcessor = async () => ({ width: 100, height: 100, pngBytes: TINY_PNG });
    const parsedModel = {
      numPages: 1,
      isScanned: false,
      warnings: [],
      pages: [
        {
          pageNumber: 1,
          textItemsCount: 3,
          blocks: [
            { type: 'heading', text: 'QA Report' },
            { type: 'paragraph', text: 'Verified output.' },
            { type: 'table', rows: [['Metric', 'Value'], ['Count', '42']] },
          ],
        },
      ],
    };

    for (let cycle = 0; cycle < 10; cycle++) {
      const splitZip = await splitIntoGroups(pdf, [{ pageNumbers: [1] }, { pageNumbers: [2] }]);
      expect(Object.keys(unzipSync(new Uint8Array(await splitZip.zipBlob.arrayBuffer())))).toHaveLength(2);

      const imgPdf = await imagesToPdf([imgFile], { imageProcessor: mockImageProcessor });
      expect((await PDFDocument.load(new Uint8Array(await imgPdf.blob.arrayBuffer()))).getPageCount()).toBe(1);

      const htmlPdf = await convertHtmlToPdf(`<h1>Cycle ${cycle}</h1><p>QA verified</p>`);
      expect((await PDFDocument.load(new Uint8Array(await htmlPdf.blob.arrayBuffer()))).getPageCount()).toBe(1);

      const docx = await convertPdfToWord(pdf, { parsedModel });
      expect(strFromU8(unzipSync(new Uint8Array(await docx.blob.arrayBuffer()))['word/document.xml'])).toContain('QA Report');

      const pptx = await convertPdfToPowerPoint(pdf, { parsedModel });
      expect(strFromU8(unzipSync(new Uint8Array(await pptx.blob.arrayBuffer()))['ppt/slides/slide1.xml'])).toContain('QA Report');

      const xlsx = await convertPdfToExcel(pdf, { parsedModel });
      expect(strFromU8(unzipSync(new Uint8Array(await xlsx.blob.arrayBuffer()))['xl/worksheets/sheet1.xml'])).toContain('<v>42</v>');
    }
  });
});
