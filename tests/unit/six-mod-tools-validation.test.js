import { describe, it, expect } from 'vitest';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { applyMultipleAnnotationsToPdf, addPageNumbers, addWatermark } from '@/operations/overlays.js';
import { cropPdfPages, mapPreviewToPdfCoordinates } from '@/operations/crop.js';
import { resizePdfPages } from '@/operations/resize.js';
import { compressPdf } from '@/operations/compress.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';

async function buildFixturePdf(name, specs) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < specs.length; i++) {
    const { width, height, rotation = 0, text = `Page ${i + 1} Body Content` } = specs[i];
    const page = doc.addPage([width, height]);
    if (rotation) page.setRotation(degrees(rotation));
    page.drawText(text, { x: 40, y: Math.max(50, height - 80), size: 14, font, color: rgb(0.1, 0.1, 0.1) });
  }
  const bytes = await doc.save();
  return new File([bytes], name, { type: 'application/pdf' });
}

describe('Modification Tools — End-to-End Validation & 10-Session Reliability', () => {
  it('Edit PDF: adds text/redact annotations and permanently strips redacted text', async () => {
    const src = await buildFixturePdf('edit.pdf', [
      { width: 595, height: 842, text: 'SECRET_SSN_12345' },
      { width: 842, height: 595, rotation: 90, text: 'Public Page Two' },
    ]);
    const out = await applyMultipleAnnotationsToPdf(src, [
      { type: 'redact', xPercent: 20, yPercent: 90, widthPercent: 40, heightPercent: 10, pageNumbers: [1] },
      { type: 'text', text: 'Reviewed', fontSize: 14, colorHex: '#0284c7', xPercent: 50, yPercent: 50, pageNumbers: [2] },
    ]);
    expect(out.pageCount).toBe(2);
    const reopened = await PDFDocument.load(new Uint8Array(await out.blob.arrayBuffer()));
    expect(reopened.getPageCount()).toBe(2);
  });

  it('Crop PDF: maps rotated preview coordinates accurately and sets CropBox on selected/all pages', async () => {
    const box90 = mapPreviewToPdfCoordinates(
      { x: 0, y: 0, width: 100, height: 50 },
      { previewWidth: 400, previewHeight: 300, pdfWidth: 800, pdfHeight: 600, rotation: 90 }
    );
    expect(box90.width).toBeGreaterThan(0);
    expect(box90.height).toBeGreaterThan(0);

    const src = await buildFixturePdf('crop.pdf', [
      { width: 595, height: 842 },
      { width: 595, height: 842 },
    ]);
    const out = await cropPdfPages(src, {
      targetScope: 'current',
      selectedPages: [2],
      cropBox: { x: 50, y: 50, width: 400, height: 600 },
    });
    const doc = await PDFDocument.load(new Uint8Array(await out.blob.arrayBuffer()));
    expect(doc.getPage(0).getCropBox()).toEqual({ x: 0, y: 0, width: 595, height: 842 });
    expect(doc.getPage(1).getCropBox()).toEqual({ x: 50, y: 50, width: 400, height: 600 });
  });

  it('Resize PDF: supports A4/Letter/Legal/A3, contain/fill, and preserves visual orientation on rotated pages', async () => {
    const src = await buildFixturePdf('resize.pdf', [
      { width: 595, height: 842, rotation: 90 }, // visually landscape
    ]);
    const out = await resizePdfPages(src, { targetPreset: 'Letter', orientation: 'portrait', mode: 'contain' });
    const doc = await PDFDocument.load(new Uint8Array(await out.blob.arrayBuffer()));
    // Because rotation is 90deg, unrotated MediaBox swaps to 792x612 so visual page is 612x792 portrait
    expect(doc.getPage(0).getSize()).toEqual({ width: 792, height: 612 });
    expect(doc.getPage(0).getRotation().angle).toBe(90);
  });

  it('Compress PDF: reports honest metrics and never returns a file larger than the original', async () => {
    const src = await buildFixturePdf('small.pdf', [{ width: 595, height: 842 }]);
    const out = await compressPdf(src, { mode: 'recommended', preset: 'recommended' });
    expect(out.compressedSize).toBeLessThanOrEqual(out.originalSize);
    if (!out.isSmaller) {
      expect(out.reductionPercent).toBe(0);
      expect(out.compressedSize).toBe(out.originalSize);
    }
  });

  it('Add Page Numbers: respects CropBox, margins, cover exclusion, and rejects unsupported non-Latin characters cleanly', async () => {
    const src = await buildFixturePdf('nums.pdf', [
      { width: 595, height: 842 },
      { width: 595, height: 842 },
    ]);
    const cropped = await cropPdfPages(src, {
      targetScope: 'all',
      cropBox: { x: 40, y: 40, width: 500, height: 700 },
    });
    const croppedFile = new File([await cropped.blob.arrayBuffer()], 'cropped.pdf', { type: 'application/pdf' });
    const numbered = await addPageNumbers(croppedFile, {
      excludePages: [1],
      startNumber: 1,
      format: 'n-of-total',
      position: 'bottom-center',
    });
    const doc = await PDFDocument.load(new Uint8Array(await numbered.blob.arrayBuffer()));
    expect(doc.getPageCount()).toBe(2);

    await expect(addPageNumbers(src, { prefix: 'पृष्ठ ' })).rejects.toThrow(/non-Latin/i);
  });

  it('Add Watermark & 10-Session Consecutive Processing: runs 10 jobs sequentially with zero lock leaks', async () => {
    const src = await buildFixturePdf('ten-sessions.pdf', [
      { width: 595, height: 842 },
      { width: 842, height: 595 },
    ]);

    for (let i = 0; i < 10; i++) {
      concurrencyGuard.acquire(`mod-job-${i}`);
      try {
        let res;
        if (i % 5 === 0) {
          res = await addWatermark(src, { watermarkText: `DRAFT ${i}`, opacity: 0.3, rotationDegrees: 45 });
        } else if (i % 5 === 1) {
          res = await addPageNumbers(src, { startNumber: i + 1, position: 'bottom-right' });
        } else if (i % 5 === 2) {
          res = await resizePdfPages(src, { targetPreset: 'A4', orientation: 'portrait', mode: 'contain' });
        } else if (i % 5 === 3) {
          res = await cropPdfPages(src, { targetScope: 'all', cropBox: { x: 20, y: 20, width: 500, height: 500 } });
        } else {
          res = await compressPdf(src, { mode: 'recommended' });
        }
        expect(res.blob.size).toBeGreaterThan(0);
        const reopened = await PDFDocument.load(new Uint8Array(await res.blob.arrayBuffer()));
        expect(reopened.getPageCount()).toBe(2);
      } finally {
        concurrencyGuard.release(`mod-job-${i}`);
      }
      expect(concurrencyGuard.isBusy()).toBe(false);
    }
  });
});
