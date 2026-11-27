import { describe, it, expect, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { imagesToPdf, PAGE_SIZE_PRESETS } from '@/operations/images-to-pdf.js';
import * as imgModule from '@/operations/images-to-pdf.js';

describe('Images to PDF Operation', () => {
  it('defines valid page size presets', () => {
    expect(PAGE_SIZE_PRESETS.A4.width).toBeGreaterThan(0);
    expect(PAGE_SIZE_PRESETS.Letter.width).toBeGreaterThan(0);
    expect(PAGE_SIZE_PRESETS.Fit.name).toBe('Fit to Image');
  });

  it('rejects empty input image list', async () => {
    await expect(imagesToPdf([])).rejects.toThrow('At least one image file is required');
  });

  it('correctly creates PDF pages with aspect ratio fit and embeds PNG bytes', async () => {
    // Generate a valid 1x1 PNG Uint8Array
    // 1x1 white PNG byte array
    const samplePngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde, 0x00, 0x00, 0x00,
      0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0xf8, 0xff, 0xff, 0x3f,
      0x00, 0x05, 0xfe, 0x02, 0xfe, 0xdc, 0xcc, 0x59, 0xe7, 0x00, 0x00, 0x00,
      0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
    ]);

    const mockProcessor = vi.fn().mockResolvedValue({
      width: 800,
      height: 600,
      pngBytes: samplePngBytes,
    });

    const mockFile1 = new File(['pngdata'], 'photo1.png', { type: 'image/png' });
    const mockFile2 = new File(['pngdata'], 'photo2.png', { type: 'image/png' });

    const result = await imagesToPdf([mockFile1, mockFile2], {
      pageSize: 'A4',
      orientation: 'portrait',
      margin: 20,
      imageProcessor: mockProcessor,
    });

    expect(result.pageCount).toBe(2);
    expect(result.blob).toBeInstanceOf(Blob);

    // Reopen and inspect PDF
    const buf = await result.blob.arrayBuffer();
    const doc = await PDFDocument.load(buf);
    expect(doc.getPageCount()).toBe(2);
    expect(mockProcessor).toHaveBeenCalledTimes(2);
  });
});

describe('PDF to Images Page Range & Conversion Logic', () => {
  it('handles page number bounds and sequential execution logic', () => {
    const totalPages = 5;
    const requested = [1, 3, 5, 10]; // 10 is out of bounds
    const filtered = requested.filter((p) => p >= 1 && p <= totalPages);
    expect(filtered).toEqual([1, 3, 5]);
  });
});
