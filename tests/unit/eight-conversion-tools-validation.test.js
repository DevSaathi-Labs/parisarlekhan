import { describe, it, expect } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { getJpegExifOrientation } from '@/operations/images-to-pdf.js';
import { sanitizeHtml, wrapHtmlWithPrintStyles } from '@/operations/html-to-pdf.js';
import { pdfToImages } from '@/operations/pdf-to-images.js';
import { convertPdfToWord, convertPdfToPowerPoint, convertPdfToExcel } from '@/operations/pdf-to-office.js';

function makeMinimalExifJpeg(orientationValue) {
  // SOI + APP1 (Exif\0\0 + little-endian TIFF header + 1 IFD entry for tag 0x0112)
  const buf = new ArrayBuffer(36);
  const v = new DataView(buf);
  v.setUint16(0, 0xFFD8, false); // SOI
  v.setUint16(2, 0xFFE1, false); // APP1
  v.setUint16(4, 32, false);     // length
  v.setUint32(6, 0x45786966, false); // 'Exif'
  v.setUint16(10, 0x0000, false);
  const tiff = 12;
  v.setUint16(tiff, 0x4949, false); // 'II' little endian
  v.setUint16(tiff + 2, 42, true);
  v.setUint32(tiff + 4, 8, true);   // IFD0 offset
  const ifd = tiff + 8;
  v.setUint16(ifd, 1, true);        // 1 entry
  v.setUint16(ifd + 2, 0x0112, true); // Orientation tag
  v.setUint16(ifd + 4, 3, true);    // SHORT
  v.setUint32(ifd + 6, 1, true);    // count
  v.setUint16(ifd + 10, orientationValue, true);
  return buf;
}

describe('Eight Conversion Tools — Security, Orientation & OpenXML Integrity', () => {
  it('JPG to PDF: detects EXIF orientation tags accurately', () => {
    expect(getJpegExifOrientation(makeMinimalExifJpeg(6))).toBe(6);
    expect(getJpegExifOrientation(makeMinimalExifJpeg(1))).toBe(1);
    expect(getJpegExifOrientation(new ArrayBuffer(4))).toBe(1);
  });

  it('HTML to PDF: strips XSS vectors, external @import, and injects network-isolating CSP', () => {
    const dirty = `
      <style>@import url("https://evil.example/a.css"); body { color: red; }</style>
      <script>alert(1)</script>
      <svg onload="alert(2)"></svg>
      <iframe src="https://evil.example"></iframe>
      <a href="javascript:alert(3)">Click</a>
      <img src="data:text/html,<script>alert(4)</script>" onerror="alert(5)" />
      <h1>Safe Title</h1>
    `;
    const clean = sanitizeHtml(dirty);
    expect(clean).not.toMatch(/<script/i);
    expect(clean).not.toMatch(/<iframe/i);
    expect(clean).not.toMatch(/onload=/i);
    expect(clean).not.toMatch(/onerror=/i);
    expect(clean).not.toMatch(/javascript:/i);
    expect(clean).not.toMatch(/@import/i);
    expect(clean).toContain('Safe Title');

    const wrapped = wrapHtmlWithPrintStyles(clean, { pageSize: 'A4', orientation: 'landscape', marginMm: 10 });
    expect(wrapped).toContain('Content-Security-Policy');
    expect(wrapped).toContain("default-src 'none'");
    expect(wrapped).toContain('@page { size: A4 landscape; margin: 10mm; }');
  });

  it('PDF to JPG/PNG: respects AbortSignal cancellation cleanly', async () => {
    const controller = new AbortController();
    controller.abort();
    const dummyPdf = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'a.pdf', { type: 'application/pdf' });
    await expect(pdfToImages(dummyPdf, { format: 'png', signal: controller.signal })).rejects.toThrow(/cancel/i);
  });

  it('PDF to Word, PowerPoint, and Excel: generate valid OpenXML ZIPs with real extracted text and numeric XLSX cells', async () => {
    const parsedModel = {
      numPages: 1,
      isScanned: false,
      warnings: [],
      pages: [
        {
          pageNumber: 1,
          textItemsCount: 5,
          blocks: [
            { type: 'heading', text: 'Quarterly Invoice Summary — Unicode ₹500' },
            { type: 'paragraph', text: 'Customer: DevSaathi Labs' },
            {
              type: 'table',
              rows: [
                ['Item', 'Amount', 'Delta'],
                ['Hosting', '1200.50', '-50'],
              ],
            },
          ],
        },
      ],
    };

    const dummyFile = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'invoice.pdf', { type: 'application/pdf' });

    const docxOut = await convertPdfToWord(dummyFile, { parsedModel });
    const docxZip = unzipSync(new Uint8Array(await docxOut.blob.arrayBuffer()));
    expect(docxZip['[Content_Types].xml']).toBeDefined();
    const docXml = strFromU8(docxZip['word/document.xml']);
    expect(docXml).toContain('Quarterly Invoice Summary');
    expect(docXml).toContain('DevSaathi Labs');

    const pptxOut = await convertPdfToPowerPoint(dummyFile, { parsedModel });
    const pptxZip = unzipSync(new Uint8Array(await pptxOut.blob.arrayBuffer()));
    expect(pptxZip['[Content_Types].xml']).toBeDefined();
    const slideXml = strFromU8(pptxZip['ppt/slides/slide1.xml']);
    expect(slideXml).toContain('Quarterly Invoice Summary');

    const xlsxOut = await convertPdfToExcel(dummyFile, { parsedModel });
    const xlsxZip = unzipSync(new Uint8Array(await xlsxOut.blob.arrayBuffer()));
    expect(xlsxZip['[Content_Types].xml']).toBeDefined();
    const sheetXml = strFromU8(xlsxZip['xl/worksheets/sheet1.xml']);
    const sstXml = strFromU8(xlsxZip['xl/sharedStrings.xml']);
    expect(sstXml).toContain('Hosting');
    expect(sheetXml).toContain('<v>1200.5</v>');
    expect(sheetXml).toContain('<v>-50</v>');
  });
});
