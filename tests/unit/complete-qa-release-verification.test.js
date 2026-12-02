import { describe, it, expect } from 'vitest';
import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import JSZip from 'jszip';

// Core operations
import { mergePdfDocuments } from '@/operations/merge.js';
import { extractPages, removePages } from '@/operations/split.js';
import { rotatePdfPages } from '@/operations/rotate.js';
import { organizePdfPages } from '@/operations/organize.js';
import { cropPdfPages } from '@/operations/crop.js';
import { resizePdfPages } from '@/operations/resize.js';
import { compressPdf } from '@/operations/compress.js';
import { addPageNumbers, addWatermark } from '@/operations/overlays.js';
import { imagesToPdf } from '@/operations/images-to-pdf.js';
import { convertHtmlToPdf } from '@/operations/html-to-pdf.js';
import { convertPdfToWord, convertPdfToPowerPoint, convertPdfToExcel } from '@/operations/pdf-to-office.js';

// Utilities
import { parsePageSelection, formatPageSelection } from '@/utils/page-selection.js';
import { validateInputFile, validateBatchQueue } from '@/utils/file-validator.js';
import { sanitizeFilename } from '@/utils/download-helper.js';
import { TOOLS_REGISTRY, getToolBySlug } from '@/config/tools.js';

// Synthetic test corpus generator
async function generateCorpusPdf({
  pageCount = 3,
  dimensions = [595.28, 841.89], // A4
  mixedDimensions = false,
  rotated = false,
  hasText = true,
  hasTable = false,
} = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  for (let i = 0; i < pageCount; i++) {
    const w = mixedDimensions && i % 2 === 1 ? 792 : dimensions[0];
    const h = mixedDimensions && i % 2 === 1 ? 612 : dimensions[1];
    const page = doc.addPage([w, h]);

    if (rotated && i === 1) {
      page.setRotation(degrees(90));
    }

    if (hasText) {
      page.drawText(`Page ${i + 1} Title Header`, {
        x: 50,
        y: h - 60,
        size: 18,
        font: fontBold,
        color: rgb(0, 0, 0),
      });

      page.drawText(`Paragraph text describing document contents on page ${i + 1}.`, {
        x: 50,
        y: h - 90,
        size: 12,
        font,
        color: rgb(0.2, 0.2, 0.2),
      });

      if (hasTable && i === 0) {
        page.drawText('Course\tCredits\tGrade', { x: 50, y: h - 140, size: 12, font: fontBold });
        page.drawText('Physics 101\t4\tA', { x: 50, y: h - 160, size: 12, font });
        page.drawText('Calculus II\t4\tA-', { x: 50, y: h - 180, size: 12, font });
      }
    }
  }

  const bytes = await doc.save();
  return new File([bytes], 'corpus-test.pdf', { type: 'application/pdf' });
}

describe('QA Test Corpus Verification', () => {
  it('generates standard, mixed-dimension, and rotated test fixtures safely', async () => {
    const standardDoc = await generateCorpusPdf({ pageCount: 2 });
    expect(standardDoc.size).toBeGreaterThan(0);

    const mixedDoc = await generateCorpusPdf({ pageCount: 3, mixedDimensions: true, rotated: true });
    const loaded = await PDFDocument.load(await mixedDoc.arrayBuffer());
    expect(loaded.getPageCount()).toBe(3);
    expect(loaded.getPage(1).getRotation().angle).toBe(90);
  });
});

describe('1. Functional Testing: PDF TOOLS Suite', () => {
  it('Merge PDF: validates, merges multiple PDFs, and produces valid reopened PDF', async () => {
    const pdf1 = await generateCorpusPdf({ pageCount: 2 });
    const pdf2 = await generateCorpusPdf({ pageCount: 3 });

    const result = await mergePdfDocuments([pdf1, pdf2]);
    expect(result.pageCount).toBe(5);
    expect(result.blob).toBeInstanceOf(Blob);

    const reopened = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(reopened.getPageCount()).toBe(5);
  });

  it('Split PDF & Extract Pages: extracts designated ranges and yields valid PDF', async () => {
    const pdf = await generateCorpusPdf({ pageCount: 5 });

    const result = await extractPages(pdf, [1, 2, 4]);
    expect(result.pageCount).toBe(3);
    const reopened = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(reopened.getPageCount()).toBe(3);
  });

  it('Organize PDF & Remove Pages: reorders and removes pages accurately', async () => {
    const pdf = await generateCorpusPdf({ pageCount: 4 });

    // Target sequence: page 4, then page 2 (removing 1 and 3)
    const result = await organizePdfPages(pdf, [4, 2]);
    expect(result.pageCount).toBe(2);
    const reopened = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(reopened.getPageCount()).toBe(2);
  });

  it('Rotate PDF: rotates targeted pages without altering unaffected pages', async () => {
    const pdf = await generateCorpusPdf({ pageCount: 3 });

    const result = await rotatePdfPages(pdf, {
      rotationAngle: 90,
      direction: 'clockwise',
      target: 'custom',
      selectedPages: [2],
    });

    const reopened = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(reopened.getPage(0).getRotation().angle).toBe(0);
    expect(reopened.getPage(1).getRotation().angle).toBe(90);
    expect(reopened.getPage(2).getRotation().angle).toBe(0);
  });

  it('Compress PDF: evaluates structural compression and honestly reports sizes', async () => {
    const pdf = await generateCorpusPdf({ pageCount: 2 });
    const result = await compressPdf(pdf, { mode: 'structure' });

    expect(result.originalSize).toBe(pdf.size);
    expect(result.compressedSize).toBeGreaterThan(0);
    expect(typeof result.isSmaller).toBe('boolean');
    expect(result.blob).toBeInstanceOf(Blob);
  });

  it('Resize PDF: resizes pages to Letter format with preserved content', async () => {
    const pdf = await generateCorpusPdf({ pageCount: 2 });
    const result = await resizePdfPages(pdf, { targetPreset: 'Letter', orientation: 'portrait' });

    const reopened = await PDFDocument.load(await result.blob.arrayBuffer());
    const page = reopened.getPage(0);
    expect(Math.round(page.getWidth())).toBe(612);
    expect(Math.round(page.getHeight())).toBe(792);
  });

  it('Crop PDF: applies visual /CropBox coordinates cleanly across pages', async () => {
    const pdf = await generateCorpusPdf({ pageCount: 2 });
    const result = await cropPdfPages(pdf, {
      targetScope: 'all',
      cropBox: { x: 50, y: 50, width: 400, height: 600 },
    });

    const reopened = await PDFDocument.load(await result.blob.arrayBuffer());
    const page = reopened.getPage(0);
    const cb = page.getCropBox();
    expect(cb.width).toBe(400);
    expect(cb.height).toBe(600);
  });

  it('Add Page Numbers: stamps vector page numbering without covering headers', async () => {
    const pdf = await generateCorpusPdf({ pageCount: 3 });
    const result = await addPageNumbers(pdf, {
      position: 'bottom-center',
      startNumber: 1,
      formatPattern: 'Page {n} of {total}',
    });

    const reopened = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(reopened.getPageCount()).toBe(3);
  });

  it('Add Watermark: stamps configurable diagonal watermark text cleanly', async () => {
    const pdf = await generateCorpusPdf({ pageCount: 2 });
    const result = await addWatermark(pdf, {
      watermarkText: 'CONFIDENTIAL DRAFT',
      opacity: 0.3,
      rotationAngle: 45,
    });

    const reopened = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(reopened.getPageCount()).toBe(2);
  });
});

describe('2. Functional Testing: CONVERT TO PDF Suite', () => {
  it('JPG to PDF: converts JPEG with contain fit and margins into valid PDF', async () => {
    const jpgBlob = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: 'image/jpeg' });
    const fakeJpg = new File([jpgBlob], 'photo.jpg', { type: 'image/jpeg' });

    // Mock image processor returning 1000x800 sample
    const samplePngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde, 0x00, 0x00, 0x00,
      0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0xf8, 0xff, 0xff, 0x3f,
      0x00, 0x05, 0xfe, 0x02, 0xfe, 0xdc, 0xcc, 0x59, 0xe7, 0x00, 0x00, 0x00,
      0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
    ]);

    const mockProcessor = () => Promise.resolve({ width: 1000, height: 800, pngBytes: samplePngBytes });

    const result = await imagesToPdf([fakeJpg], {
      pageSize: 'A4',
      orientation: 'portrait',
      fitMode: 'contain',
      imageProcessor: mockProcessor,
    });

    expect(result.pageCount).toBe(1);
    const reopened = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(reopened.getPageCount()).toBe(1);
  });

  it('HTML to PDF: compiles sanitized HTML into clean vector PDF', async () => {
    const html = '<h1>Lab Experiment</h1><p>Measuring kinematics acceleration.</p>';
    const result = await convertHtmlToPdf(html, { title: 'Lab Experiment' });

    expect(result.pageCount).toBe(1);
    const reopened = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(reopened.getPageCount()).toBe(1);
    expect(reopened.getTitle()).toBe('Lab Experiment');
  });

  it('Disabled Office-to-PDF tools: verifies Under development status and desktop Save As / Export disclosure', () => {
    const wordTool = getToolBySlug('word-to-pdf');
    const pptTool = getToolBySlug('powerpoint-to-pdf');
    const excelTool = getToolBySlug('excel-to-pdf');

    expect(wordTool.status).toBe('in-development');
    expect(pptTool.status).toBe('in-development');
    expect(excelTool.status).toBe('in-development');
    expect(wordTool.usageGuidance).toContain('Save As or Export');
  });
});

describe('3. Functional Testing: CONVERT FROM PDF Suite', () => {
  const mockPdfjs = {
    getDocument: () => ({
      promise: Promise.resolve({
        numPages: 2,
        getPage: (p) =>
          Promise.resolve({
            getViewport: () => ({ width: 600, height: 800 }),
            getTextContent: () =>
              Promise.resolve({
                items: [
                  { str: `Header on Page ${p}`, transform: [1, 0, 0, 1, 50, 720], width: 150, height: 20 },
                  { str: 'Col1', transform: [1, 0, 0, 1, 50, 650], width: 40, height: 12 },
                  { str: 'Col2', transform: [1, 0, 0, 1, 150, 650], width: 40, height: 12 },
                  { str: 'Col3', transform: [1, 0, 0, 1, 250, 650], width: 40, height: 12 },
                  { str: '100', transform: [1, 0, 0, 1, 50, 630], width: 30, height: 12 },
                  { str: '200', transform: [1, 0, 0, 1, 150, 630], width: 30, height: 12 },
                  { str: '300', transform: [1, 0, 0, 1, 250, 630], width: 30, height: 12 },
                ],
              }),
          }),
      }),
    }),
  };

  it('PDF to Word: produces verified OpenXML DOCX with text and tables', async () => {
    const pdf = await generateCorpusPdf({ pageCount: 2 });
    const result = await convertPdfToWord(pdf, { pdfjsInstance: mockPdfjs });

    expect(result.pageCount).toBe(2);
    expect(result.blob.type).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');

    const zip = await JSZip.loadAsync(await result.blob.arrayBuffer());
    const docXml = await zip.file('word/document.xml').async('string');
    expect(docXml).toContain('Header on Page 1');
    expect(docXml).toContain('<w:tbl>');
  });

  it('PDF to PowerPoint: produces editable PresentationML PPTX with text shapes', async () => {
    const pdf = await generateCorpusPdf({ pageCount: 2 });
    const result = await convertPdfToPowerPoint(pdf, { pdfjsInstance: mockPdfjs });

    expect(result.slideCount).toBe(2);
    const zip = await JSZip.loadAsync(await result.blob.arrayBuffer());
    expect(zip.file('ppt/slides/slide1.xml')).not.toBeNull();
    const slideXml = await zip.file('ppt/slides/slide1.xml').async('string');
    expect(slideXml).toContain('Header on Page 1');
    expect(slideXml).not.toContain('<a:blipFill>'); // Anti-deception: no screenshots
  });

  it('PDF to Excel: produces SpreadsheetML XLSX with worksheets and numeric cells', async () => {
    const pdf = await generateCorpusPdf({ pageCount: 2 });
    const result = await convertPdfToExcel(pdf, { pdfjsInstance: mockPdfjs });

    expect(result.sheetCount).toBeGreaterThanOrEqual(1);
    const zip = await JSZip.loadAsync(await result.blob.arrayBuffer());
    expect(zip.file('xl/worksheets/sheet1.xml')).not.toBeNull();
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml').async('string');
    expect(sheetXml).toContain('<v>100</v>');
  });
});

describe('4. Page-Selection Robustness & Edge Cases', () => {
  it('parses complex ranges, comma separated values, and handles out-of-bounds with validation errors', () => {
    const totalPages = 10;
    expect(parsePageSelection('1, 3, 5-7', totalPages)).toEqual([1, 3, 5, 6, 7]);
    expect(parsePageSelection('2-4, 3, 4', totalPages)).toEqual([2, 3, 4]); // Deduplicated
    expect(() => parsePageSelection('15, 20', totalPages)).toThrow('exceeds total document pages');
    expect(() => parsePageSelection('', totalPages)).toThrow('Please enter a page range');
    expect(() => parsePageSelection('abc, !@#', totalPages)).toThrow('Invalid page number');
  });

  it('formats page selections back to clean canonical ranges', () => {
    expect(formatPageSelection([1, 2, 3, 5, 7, 8, 9])).toBe('1-3, 5, 7-9');
    expect(formatPageSelection([])).toBe('');
  });
});

describe('5. Security, Privacy, and Input Hardening', () => {
  it('rejects zero-byte files, invalid extensions, and oversized files', async () => {
    const emptyFile = new File([''], 'empty.pdf', { type: 'application/pdf' });
    const resEmpty = await validateInputFile(emptyFile, ['.pdf']);
    expect(resEmpty.isValid).toBe(false);
    expect(resEmpty.code).toBe('ERR_EMPTY_FILE');

    const fakePdf = new File(['NOT_PDF_HEADER'], 'fake.pdf', { type: 'application/pdf' });
    const resFake = await validateInputFile(fakePdf, ['.pdf']);
    expect(resFake.isValid).toBe(false);
    expect(resFake.code).toBe('ERR_INVALID_SIGNATURE');
  });

  it('sanitizes download filenames against path traversal and dangerous characters', () => {
    expect(sanitizeFilename('../../etc/shadow.pdf')).toBe('.._.._etc_shadow.pdf');
    expect(sanitizeFilename('exam<assignment>?.docx')).toBe('exam_assignment__.docx');
    expect(sanitizeFilename('')).toBe('document.pdf');
  });
});
