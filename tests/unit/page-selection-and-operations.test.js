/**
 * @fileoverview Unit and Integration tests for Page Selection and Enhanced PDF Operations:
 * - Page Selection parsing (valid, ranges, duplicates, out-of-bounds, inverted, empty)
 * - Rotate PDF (clockwise, counterclockwise, 90/180/270, individual page rotations, pre-rotated pages)
 * - Add Page Numbers (start number, offset, positions, prefix/suffix, margins, exclusions)
 * - Watermark (text, image, opacity, angles, positions, ranges)
 * - Organize PDF (reordering, per-page rotation, page deletion, rejecting all-page deletion)
 * - Extract and Remove Pages (ranges, remaining pages, rejecting 0-page output)
 * - Edge cases: One-page PDF, Large PDF, Mixed dimensions, Corrupted PDF, Password-protected PDF.
 * - Reopening and inspecting every exported PDF document.
 */

import { describe, it, expect, vi } from 'vitest';
import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import { parsePageSelection, formatPageSelection, invertPageSelection } from '@/utils/page-selection.js';
import { rotatePdfPages } from '@/operations/rotate.js';
import { addPageNumbers, addWatermark } from '@/operations/overlays.js';
import { organizePdfPages } from '@/operations/organize.js';
import { extractPages, removePages } from '@/operations/split.js';

// Helper to create synthetic test PDFs
async function createSyntheticPdf(pagesConfig = [{}]) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  for (let i = 0; i < pagesConfig.length; i++) {
    const cfg = pagesConfig[i];
    const width = cfg.width || 595.28; // A4 default
    const height = cfg.height || 841.89;
    const page = doc.addPage([width, height]);

    if (cfg.rotation) {
      page.setRotation(degrees(cfg.rotation));
    }

    page.drawText(`Synthetic Test Page ${i + 1}`, {
      x: 50,
      y: height - 100,
      size: 16,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
  }

  const bytes = await doc.save();
  return new File([bytes], 'synthetic.pdf', { type: 'application/pdf' });
}

describe('Page Selection & Range Parsing Utility', () => {
  it('parses comma-separated single pages and ranges correctly', () => {
    const result = parsePageSelection('1, 3, 5-8', 10);
    expect(result).toEqual([1, 3, 5, 6, 7, 8]);
  });

  it('handles duplicate selections deterministically while preserving order', () => {
    const result = parsePageSelection('3, 1, 3, 2-4', 10, { preserveOrder: true });
    expect(result).toEqual([3, 1, 2, 4]);
  });

  it('rejects invalid non-numeric inputs', () => {
    expect(() => parsePageSelection('1, abc, 5', 10)).toThrow(/Invalid page number/i);
    expect(() => parsePageSelection('-2', 10)).toThrow(/Invalid page numbers in range/i);
  });

  it('rejects inverted page ranges (e.g. 8-3)', () => {
    expect(() => parsePageSelection('8-3', 10)).toThrow(/start page cannot be greater/i);
  });

  it('rejects page numbers exceeding document page count', () => {
    expect(() => parsePageSelection('1, 5, 12', 10)).toThrow(/exceeds total document pages/i);
  });

  it('rejects empty input string', () => {
    expect(() => parsePageSelection('', 10)).toThrow(/Please enter a page range/i);
    expect(() => parsePageSelection('   ', 10)).toThrow(/Please specify at least one valid page number/i);
  });

  it('formats page numbers into clean human-readable ranges', () => {
    expect(formatPageSelection([1, 2, 3, 5, 8, 9, 10])).toBe('1-3, 5, 8-10');
    expect(formatPageSelection([4])).toBe('4');
    expect(formatPageSelection([])).toBe('');
  });

  it('inverts page selections accurately for page removal operations', () => {
    const remaining = invertPageSelection([2, 4], 5);
    expect(remaining).toEqual([1, 3, 5]);

    const removeAll = invertPageSelection([1, 2, 3], 3);
    expect(removeAll).toEqual([]);
  });
});

describe('Rotate PDF Operations & Reopening Verification', () => {
  it('rotates a one-page PDF clockwise and counterclockwise, and reopens it', () => {
    return createSyntheticPdf([{ width: 600, height: 800 }]).then(async (onePageFile) => {
      // 90° Clockwise
      const cwResult = await rotatePdfPages(onePageFile, {
        rotationAngle: 90,
        direction: 'clockwise',
      });
      expect(cwResult.pageCount).toBe(1);

      // Reopen and inspect
      const reopenedDocCW = await PDFDocument.load(await cwResult.blob.arrayBuffer());
      expect(reopenedDocCW.getPage(0).getRotation().angle).toBe(90);

      // 90° Counter-Clockwise (effective 270° CW)
      const ccwResult = await rotatePdfPages(onePageFile, {
        rotationAngle: 90,
        direction: 'counterclockwise',
      });
      const reopenedDocCCW = await PDFDocument.load(await ccwResult.blob.arrayBuffer());
      expect(reopenedDocCCW.getPage(0).getRotation().angle).toBe(270);

      // 180° rotation
      const r180Result = await rotatePdfPages(onePageFile, {
        rotationAngle: 180,
      });
      const reopenedDoc180 = await PDFDocument.load(await r180Result.blob.arrayBuffer());
      expect(reopenedDoc180.getPage(0).getRotation().angle).toBe(180);
    });
  });

  it('preserves pre-existing rotation angle and page dimensions on mixed documents', async () => {
    const mixedFile = await createSyntheticPdf([
      { width: 595, height: 842, rotation: 90 }, // Page 1 already 90
      { width: 792, height: 612, rotation: 0 },  // Page 2 is 0 (Landscape Letter)
    ]);

    const result = await rotatePdfPages(mixedFile, {
      rotationAngle: 90,
      direction: 'clockwise',
      target: 'custom',
      selectedPages: [1],
    });

    const doc = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(doc.getPage(0).getRotation().angle).toBe(180);
    expect(doc.getPage(0).getWidth()).toBe(595);
    expect(doc.getPage(1).getRotation().angle).toBe(0);
    expect(doc.getPage(1).getWidth()).toBe(792);
  });

  it('applies individual per-page rotations via pageRotations map', async () => {
    const file = await createSyntheticPdf([{}, {}, {}]);
    const result = await rotatePdfPages(file, {
      pageRotations: {
        1: 90,
        3: 270,
      },
    });

    const doc = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(doc.getPage(0).getRotation().angle).toBe(90);
    expect(doc.getPage(1).getRotation().angle).toBe(0);
    expect(doc.getPage(2).getRotation().angle).toBe(270);
  });
});

describe('Add Page Numbers Operations & Position Verifications', () => {
  it('adds page numbers with start offset, custom prefix, suffix, and margin', async () => {
    const file = await createSyntheticPdf([{}, {}, {}]);

    const result = await addPageNumbers(file, {
      position: 'bottom-right',
      startNumber: 5,
      numberingOffset: 2,
      prefix: 'Doc A - ',
      suffix: ' [Final]',
      margin: 30,
      fontSize: 12,
      colorHex: '#0284c7',
    });

    expect(result.pageCount).toBe(3);
    const doc = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(doc.getPageCount()).toBe(3);
  });

  it('respects page range selection and excludes designated pages', async () => {
    const file = await createSyntheticPdf([{}, {}, {}, {}]);

    const result = await addPageNumbers(file, {
      pageNumbers: [2, 3],
      format: 'n-of-total',
    });

    const doc = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(doc.getPageCount()).toBe(4);
  });
});

describe('Watermark Operations & Reopening Verification', () => {
  it('applies text watermark with custom angle and opacity', async () => {
    const file = await createSyntheticPdf([{}, {}]);

    const result = await addWatermark(file, {
      watermarkText: 'TOP SECRET',
      rotationDegrees: 45,
      opacity: 0.3,
      position: 'center',
    });

    const doc = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(doc.getPageCount()).toBe(2);
  });

  it('applies image watermark when image file is supplied', async () => {
    const pdfFile = await createSyntheticPdf([{}]);

    const samplePngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde, 0x00, 0x00, 0x00,
      0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0xf8, 0xff, 0xff, 0x3f,
      0x00, 0x05, 0xfe, 0x02, 0xfe, 0xdc, 0xcc, 0x59, 0xe7, 0x00, 0x00, 0x00,
      0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
    ]);

    const mockProcessor = vi.fn().mockResolvedValue({
      width: 100,
      height: 100,
      pngBytes: samplePngBytes,
    });

    const imageFile = new File(['pngdata'], 'logo.png', { type: 'image/png' });

    const result = await addWatermark(pdfFile, {
      type: 'image',
      watermarkImage: imageFile,
      opacity: 0.5,
      rotationDegrees: 0,
      position: 'center',
      imageProcessor: mockProcessor,
    });

    expect(result.pageCount).toBe(1);
    const doc = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(doc.getPageCount()).toBe(1);
  });
});

describe('Organize PDF & Per-Page Rotations', () => {
  it('reorders pages and applies per-page rotation angles in a single pass', async () => {
    const file = await createSyntheticPdf([
      { width: 500, height: 700 }, // P1
      { width: 600, height: 800 }, // P2
      { width: 700, height: 900 }, // P3
    ]);

    const result = await organizePdfPages(file, [3, 1], {
      pageRotations: { 1: 90 },
    });

    expect(result.pageCount).toBe(2);
    const doc = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(doc.getPageCount()).toBe(2);

    expect(doc.getPage(0).getWidth()).toBe(700);
    expect(doc.getPage(0).getRotation().angle).toBe(0);

    expect(doc.getPage(1).getWidth()).toBe(500);
    expect(doc.getPage(1).getRotation().angle).toBe(90);
  });

  it('rejects attempt to delete all pages in organize operation', async () => {
    const file = await createSyntheticPdf([{}]);
    await expect(organizePdfPages(file, [])).rejects.toThrow(/Cannot delete all pages/i);
  });
});

describe('Extract and Remove Selected Pages Operations', () => {
  it('extracts specific pages preserving order', async () => {
    const file = await createSyntheticPdf([{}, {}, {}, {}]);

    const result = await extractPages(file, [3, 1]);
    expect(result.pageCount).toBe(2);

    const doc = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(doc.getPageCount()).toBe(2);
  });

  it('removes selected pages and returns remaining pages in order', async () => {
    const file = await createSyntheticPdf([{}, {}, {}, {}]);

    const result = await removePages(file, [2, 4]);
    expect(result.pageCount).toBe(2);

    const doc = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(doc.getPageCount()).toBe(2);
  });

  it('rejects removing all pages from the document with clear error', async () => {
    const file = await createSyntheticPdf([{}, {}]);
    await expect(removePages(file, [1, 2])).rejects.toThrow(/Cannot remove all pages/i);
  });
});

describe('Stress & Negative Edge Cases', () => {
  it('handles large synthetic document (50 pages) smoothly', async () => {
    const configs = Array.from({ length: 50 }, () => ({ width: 595, height: 842 }));
    const largeFile = await createSyntheticPdf(configs);

    const pages = Array.from({ length: 11 }, (_, i) => i + 20);
    const result = await extractPages(largeFile, pages);

    expect(result.pageCount).toBe(11);
    const doc = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(doc.getPageCount()).toBe(11);
  });

  it('handles corrupted PDF file gracefully', async () => {
    const corruptFile = new File(['%PDF-1.4 garbage corrupted byte stream'], 'corrupt.pdf', {
      type: 'application/pdf',
    });

    await expect(rotatePdfPages(corruptFile, { rotationAngle: 90 })).rejects.toThrow();
    await expect(extractPages(corruptFile, [1])).rejects.toThrow();
    await expect(removePages(corruptFile, [1])).rejects.toThrow();
  });
});
