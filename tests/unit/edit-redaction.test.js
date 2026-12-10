import { describe, it, expect } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { applyMultipleAnnotationsToPdf } from '@/operations/overlays.js';
import { waitForIframeReady } from '@/operations/html-to-pdf.js';

describe('Edit PDF — Permanent Redaction & Text Extraction Verification', () => {
  it('permanently removes redacted text operators so redacted text cannot be extracted by pdf.js', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([600, 800]);
    // Secret text near top (y = 700 -> yPercent = 87.5%)
    page.drawText('CONFIDENTIAL SSN 123-45-6789', { x: 60, y: 700, size: 14, font });
    // Public text near bottom (y = 200 -> yPercent = 25%)
    page.drawText('PUBLIC SUMMARY Annual Report', { x: 60, y: 200, size: 14, font });

    const pdfBytes = await doc.save();
    const file = new File([pdfBytes], 'secret.pdf', { type: 'application/pdf' });

    const result = await applyMultipleAnnotationsToPdf(file, [
      {
        type: 'redact',
        xPercent: 35,
        yPercent: 87.5,
        widthPercent: 60,
        heightPercent: 8,
        pageNumbers: [1],
      },
      {
        type: 'text',
        text: 'APPROVED',
        fontSize: 16,
        colorHex: '#000000',
        xPercent: 50,
        yPercent: 50,
        pageNumbers: [1],
      },
    ]);

    expect(result.pageCount).toBe(1);
    const outBytes = new Uint8Array(await result.blob.arrayBuffer());
    const loaded = await pdfjs.getDocument({ data: outBytes }).promise;
    const loadedPage = await loaded.getPage(1);
    const textContent = await loadedPage.getTextContent();
    const extractedText = textContent.items.map((item) => item.str).join(' ');

    expect(extractedText).not.toContain('CONFIDENTIAL');
    expect(extractedText).not.toContain('123-45-6789');
    expect(extractedText).toContain('PUBLIC SUMMARY');
    expect(extractedText).toContain('APPROVED');

    loadedPage.cleanup();
    await loaded.destroy();
  });
});

describe('HTML to PDF — Iframe Font & Image Readiness', () => {
  it('waits for document.fonts.ready and images before resolving', async () => {
    let fontsResolved = false;
    let imgDecoded = false;

    const mockIframe = {
      contentDocument: {
        readyState: 'complete',
        fonts: {
          ready: new Promise((resolve) => {
            setTimeout(() => {
              fontsResolved = true;
              resolve();
            }, 10);
          }),
        },
        images: [
          {
            complete: true,
            decode: () =>
              new Promise((resolve) => {
                setTimeout(() => {
                  imgDecoded = true;
                  resolve();
                }, 10);
              }),
          },
        ],
      },
    };

    await waitForIframeReady(mockIframe, 1000);
    expect(fontsResolved).toBe(true);
    expect(imgDecoded).toBe(true);
  });
});
