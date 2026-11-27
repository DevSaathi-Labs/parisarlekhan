import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { resizePdfPages, RESIZE_PRESETS } from '@/operations/resize.js';
import { compressPdf } from '@/operations/compress.js';

async function createTestDoc(pageCount = 2, width = 300, height = 500) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([width, height]);
    page.drawText(`Page content ${i + 1}`);
  }
  const bytes = await doc.save();
  return new File([bytes], 'test_doc.pdf', { type: 'application/pdf' });
}

describe('Resize PDF Operation', () => {
  it('resizes pages to A4 with contain mode preserving vector text', async () => {
    const file = await createTestDoc(2, 300, 500);
    const result = await resizePdfPages(file, {
      targetPreset: 'A4',
      orientation: 'portrait',
      mode: 'contain',
    });

    expect(result.pageCount).toBe(2);
    expect(result.blob).toBeInstanceOf(Blob);

    const buf = await result.blob.arrayBuffer();
    const reopened = await PDFDocument.load(buf);
    expect(reopened.getPageCount()).toBe(2);

    const page1 = reopened.getPage(0);
    expect(page1.getWidth()).toBeCloseTo(RESIZE_PRESETS.A4.width, 1);
    expect(page1.getHeight()).toBeCloseTo(RESIZE_PRESETS.A4.height, 1);
  });

  it('handles landscape orientation resizing to US Letter', async () => {
    const file = await createTestDoc(1, 200, 200);
    const result = await resizePdfPages(file, {
      targetPreset: 'Letter',
      orientation: 'landscape',
      mode: 'fill',
    });

    const buf = await result.blob.arrayBuffer();
    const reopened = await PDFDocument.load(buf);
    const page = reopened.getPage(0);

    const expectedW = Math.max(RESIZE_PRESETS.Letter.width, RESIZE_PRESETS.Letter.height);
    const expectedH = Math.min(RESIZE_PRESETS.Letter.width, RESIZE_PRESETS.Letter.height);

    expect(page.getWidth()).toBeCloseTo(expectedW, 1);
    expect(page.getHeight()).toBeCloseTo(expectedH, 1);
  });
});

describe('Compress PDF Evaluation & Honesty', () => {
  it('evaluates structural compression and reports honest before/after metrics', async () => {
    const file = await createTestDoc(3, 400, 600);
    const result = await compressPdf(file, { mode: 'structure' });

    expect(result.originalSize).toBe(file.size);
    expect(result.compressedSize).toBeGreaterThan(0);
    expect(typeof result.isSmaller).toBe('boolean');
    expect(result.blob).toBeInstanceOf(Blob);

    // If no size reduction was achieved, honest warning is reported
    if (!result.isSmaller) {
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.reductionPercent).toBe(0);
    }
  });

  it('rejects missing file input gracefully', async () => {
    await expect(compressPdf(null)).rejects.toThrow('Source PDF is required');
  });
});
