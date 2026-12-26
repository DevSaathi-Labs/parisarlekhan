import { describe, it, expect, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  sanitizeHtml,
  wrapHtmlWithPrintStyles,
  convertHtmlToPdf,
  extractDocumentTitle,
  toSafePdfFilename,
} from '@/operations/html-to-pdf.js';
import {
  toWinAnsiSafeText,
  resolvePageDimensions,
} from '@/operations/html-pdf-layout.js';
import { imagesToPdf } from '@/operations/images-to-pdf.js';
import { validateFile } from '@/utils/file-validator.js';

describe('HTML to PDF Operation', () => {
  describe('HTML Sanitization', () => {
    it('strips script tags and inline executable scripts', () => {
      const maliciousHtml = `
        <div>
          <h1>Hello World</h1>
          <script>alert("xss")</script>
          <script type="text/javascript">console.log("bad")</script>
          <p>Safe content</p>
        </div>
      `;
      const cleaned = sanitizeHtml(maliciousHtml);
      expect(cleaned).not.toContain('<script');
      expect(cleaned).not.toContain('alert("xss")');
      expect(cleaned).toContain('<h1>Hello World</h1>');
      expect(cleaned).toContain('<p>Safe content</p>');
    });

    it('strips dangerous event handlers (onclick, onload, onerror)', () => {
      const maliciousHtml = `<button onclick="evil()" onmouseover="bad()" onload="exploit()">Click me</button>`;
      const cleaned = sanitizeHtml(maliciousHtml);
      expect(cleaned).not.toContain('onclick');
      expect(cleaned).not.toContain('onmouseover');
      expect(cleaned).not.toContain('onload');
      expect(cleaned).toContain('Click me');
    });

    it('strips dangerous protocols like javascript: and vbscript:', () => {
      const maliciousHtml = `
        <a href="javascript:alert(1)">Dangerous Link</a>
        <a href="vbscript:msgbox(1)">VB Link</a>
        <a href="https://example.com">Legitimate Link</a>
      `;
      const cleaned = sanitizeHtml(maliciousHtml);
      expect(cleaned).not.toContain('javascript:alert(1)');
      expect(cleaned).not.toContain('vbscript:msgbox(1)');
      expect(cleaned).toContain('href="#"');
      expect(cleaned).toContain('https://example.com');
    });

    it('strips iframes, objects, embeds, and base tags', () => {
      const dangerousHtml = `
        <iframe src="https://evil.com"></iframe>
        <object data="evil.swf"></object>
        <embed src="evil.swf">
        <base href="https://evil.com">
        <p>Allowed paragraph</p>
      `;
      const cleaned = sanitizeHtml(dangerousHtml);
      expect(cleaned).not.toContain('<iframe');
      expect(cleaned).not.toContain('<object');
      expect(cleaned).not.toContain('<embed');
      expect(cleaned).not.toContain('<base');
      expect(cleaned).toContain('<p>Allowed paragraph</p>');
    });
  });

  describe('Print Style Injection', () => {
    it('injects page size, orientation, and margin into print CSS', () => {
      const html = '<p>Test Page</p>';
      const wrapped = wrapHtmlWithPrintStyles(html, {
        pageSize: 'A4',
        orientation: 'landscape',
        marginMm: 15,
      });

      expect(wrapped).toContain('@page { size: A4 landscape; margin: 15mm; }');
      expect(wrapped).toContain('@media print');
      expect(wrapped).toContain('font-family');
      expect(wrapped).toContain('<p>Test Page</p>');
    });
  });

  describe('Vector PDF Generation from HTML', () => {
    it('rejects empty or whitespace-only HTML content', async () => {
      await expect(convertHtmlToPdf('')).rejects.toThrow('Please provide HTML content');
      await expect(convertHtmlToPdf('   <script>alert(1)</script>   ')).rejects.toThrow('No printable content could be parsed');
    });

    it('converts clean HTML paragraphs and headings into a multi-page vector PDF', async () => {
      const sampleHtml = `
        <h1>Assignment Summary Report</h1>
        <p>This is the introductory paragraph for testing client-side HTML to PDF rendering.</p>
        <h2>Section 1: Performance Observations</h2>
        <p>All document processing runs purely inside the local browser context without cloud server transmission.</p>
      `;

      const result = await convertHtmlToPdf(sampleHtml, {
        pageSize: 'A4',
        orientation: 'portrait',
        margin: 40,
        title: 'Assignment Summary Report',
      });

      expect(result).toBeDefined();
      expect(result.pageCount).toBeGreaterThanOrEqual(1);
      expect(result.blob).toBeInstanceOf(Blob);
      expect(result.blob.type).toBe('application/pdf');

      // Verify that the generated PDF can be loaded by pdf-lib
      const buffer = await result.blob.arrayBuffer();
      const doc = await PDFDocument.load(buffer);
      expect(doc.getPageCount()).toBe(result.pageCount);
      expect(doc.getTitle()).toBe('Assignment Summary Report');
    });

    it('normalizes Unicode typography and symbols safely without throwing WinAnsi errors', async () => {
      const unicodeHtml = `
        <h1>Invoice — “Smart Docs”</h1>
        <p>Total due: ₹20,500 → payable within 14 days… Thank you! 🚀</p>
      `;

      expect(toWinAnsiSafeText('₹20,500 — “Test” → ok')).toBe('INR 20,500 -- "Test" -> ok');

      const result = await convertHtmlToPdf(unicodeHtml, {
        pageSize: 'Legal',
        orientation: 'landscape',
        margin: 36,
        title: 'Invoice — Test',
      });
      expect(result.blob.size).toBeGreaterThan(0);

      const doc = await PDFDocument.load(await result.blob.arrayBuffer());
      const dims = resolvePageDimensions('Legal', 'landscape');
      expect(doc.getPage(0).getWidth()).toBeCloseTo(dims.pageWidth, 1);
      expect(doc.getPage(0).getHeight()).toBeCloseTo(dims.pageHeight, 1);
    });

    it('extracts document titles and sanitizes PDF download filenames', () => {
      expect(extractDocumentTitle('<title>Quarterly Report</title><h1>Alt</h1>')).toBe('Quarterly Report');
      expect(extractDocumentTitle('<h1>Student Project</h1><p>Body</p>')).toBe('Student Project');
      expect(extractDocumentTitle('<h1>Ignored</h1>', 'my_notes.html')).toBe('my_notes');
      expect(toSafePdfFilename('Invoice #1: 2026/05?')).toBe('invoice-#1-202605.pdf');
    });

    it('renders headings, lists, quotes, code blocks, rules, and tables cleanly', async () => {
      const richHtml = `
        <h1>Report</h1>
        <h2>Overview</h2>
        <ul><li>First item</li><li>Second item</li></ul>
        <ol><li>Step one</li><li>Step two</li></ol>
        <blockquote>Key takeaway note.</blockquote>
        <pre>const x = 42;\nconsole.log(x);</pre>
        <hr>
        <table>
          <thead><tr><th>Item</th><th>Qty</th></tr></thead>
          <tbody><tr><td>Notebook</td><td>3</td></tr></tbody>
        </table>
      `;
      const result = await convertHtmlToPdf(richHtml, { pageSize: 'A3', orientation: 'portrait', margin: 36 });
      const doc = await PDFDocument.load(await result.blob.arrayBuffer());
      expect(doc.getPageCount()).toBeGreaterThanOrEqual(1);
    });
  });
});

describe('JPG to PDF and Image Fit Modes', () => {
  // 1x1 valid PNG bytes for mocked image processor
  const samplePngBytes = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde, 0x00, 0x00, 0x00,
    0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0xf8, 0xff, 0xff, 0x3f,
    0x00, 0x05, 0xfe, 0x02, 0xfe, 0xdc, 0xcc, 0x59, 0xe7, 0x00, 0x00, 0x00,
    0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
  ]);

  const mockProcessor = vi.fn().mockResolvedValue({
    width: 1200,
    height: 800,
    pngBytes: samplePngBytes,
  });

  it('supports contain, fill, and original fit modes', async () => {
    const mockJpgFile = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'scan.jpg', {
      type: 'image/jpeg',
    });

    // Test with 'fill' mode
    const fillResult = await imagesToPdf([mockJpgFile], {
      pageSize: 'A4',
      orientation: 'portrait',
      margin: 0,
      fitMode: 'fill',
      imageProcessor: mockProcessor,
    });
    expect(fillResult.pageCount).toBe(1);

    // Test with 'original' fit mode
    const origResult = await imagesToPdf([mockJpgFile], {
      pageSize: 'Fit',
      fitMode: 'original',
      imageProcessor: mockProcessor,
    });
    expect(origResult.pageCount).toBe(1);

    const doc = await PDFDocument.load(await origResult.blob.arrayBuffer());
    const page = doc.getPage(0);
    expect(page.getWidth()).toBe(1200);
    expect(page.getHeight()).toBe(800);
  });
});
