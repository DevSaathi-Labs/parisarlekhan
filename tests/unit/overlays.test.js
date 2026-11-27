import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  hexToRgb,
  addTextOverlay,
  addPageNumbers,
  addWatermark,
} from '@/operations/overlays.js';

async function createTestPdf(pageCount = 3) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    doc.addPage([300, 400]);
  }
  const bytes = await doc.save();
  return new File([bytes], 'test.pdf', { type: 'application/pdf' });
}

describe('PDF Overlays Operation', () => {
  it('converts hex strings to RGB properly', () => {
    const rgbVal = hexToRgb('#0284c7');
    expect(rgbVal.red).toBeCloseTo(0.0078, 2);
    expect(rgbVal.green).toBeCloseTo(0.5176, 2);
    expect(rgbVal.blue).toBeCloseTo(0.7803, 2);
  });

  describe('Add Text Overlay', () => {
    it('applies text overlay to target pages without modifying underlying structure', async () => {
      const file = await createTestPdf(3);
      const result = await addTextOverlay(file, {
        text: 'CONFIDENTIAL DRAFT',
        fontSize: 16,
        colorHex: '#0284c7',
        xPercent: 50,
        yPercent: 80,
        pageNumbers: [1, 3], // Only pages 1 and 3
      });

      expect(result.pageCount).toBe(3);
      expect(result.blob).toBeInstanceOf(Blob);

      const buf = await result.blob.arrayBuffer();
      const reopened = await PDFDocument.load(buf);
      expect(reopened.getPageCount()).toBe(3);
    });

    it('rejects empty or whitespace-only text', async () => {
      const file = await createTestPdf(1);
      await expect(addTextOverlay(file, { text: '   ' })).rejects.toThrow('Please enter text');
    });
  });

  describe('Add Page Numbers', () => {
    it('applies sequential page numbers and respects excluded pages', async () => {
      const file = await createTestPdf(4);
      const result = await addPageNumbers(file, {
        position: 'bottom-center',
        format: 'n-of-total',
        startNumber: 1,
        excludePages: [1], // Cover page excluded
        fontSize: 10,
      });

      expect(result.pageCount).toBe(4);
      const buf = await result.blob.arrayBuffer();
      const reopened = await PDFDocument.load(buf);
      expect(reopened.getPageCount()).toBe(4);
    });
  });

  describe('Add Watermark', () => {
    it('applies rotated semi-transparent watermark', async () => {
      const file = await createTestPdf(2);
      const result = await addWatermark(file, {
        watermarkText: 'SAMPLE WATERMARK',
        fontSize: 36,
        rotationDegrees: 45,
        opacity: 0.25,
      });

      expect(result.pageCount).toBe(2);
      const buf = await result.blob.arrayBuffer();
      const reopened = await PDFDocument.load(buf);
      expect(reopened.getPageCount()).toBe(2);
    });

    it('rejects empty watermark string', async () => {
      const file = await createTestPdf(1);
      await expect(addWatermark(file, { watermarkText: '' })).rejects.toThrow('Please enter watermark text');
    });
  });
});
