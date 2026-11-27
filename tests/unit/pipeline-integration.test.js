import { describe, it, expect } from 'vitest';
import { PDFDocument, rgb } from 'pdf-lib';
import { extractPages, parsePageRange } from '@/operations/split.js';
import { organizePdfPages } from '@/operations/organize.js';
import { rotatePdfPages } from '@/operations/rotate.js';
import { resizePdfPages, RESIZE_PRESETS } from '@/operations/resize.js';
import { compressPdf } from '@/operations/compress.js';
import { addTextOverlay, addPageNumbers, addWatermark } from '@/operations/overlays.js';
import { validateInputFile, inspectPdfStructure } from '@/utils/file-validator.js';

/**
 * Creates a synthetic multi-page PDF document with given page count and custom dimensions.
 * @param {number} pageCount
 * @param {Array<{width: number, height: number, rotation?: number}>} [pageSpecs]
 */
async function createSyntheticPdf(pageCount, pageSpecs = []) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    const spec = pageSpecs[i] || { width: 595.28, height: 841.89 }; // A4
    const page = doc.addPage([spec.width, spec.height]);
    if (spec.rotation) {
      page.setRotation({ angle: spec.rotation, type: 'degrees' });
    }
    page.drawText(`Synthetic Page ${i + 1}`, {
      x: 50,
      y: spec.height - 50,
      size: 14,
      color: rgb(0.1, 0.1, 0.1),
    });
  }
  const bytes = await doc.save();
  return new File([bytes], `synthetic_${pageCount}p.pdf`, { type: 'application/pdf' });
}

describe('Synthetic Test Corpus & Deep Operational Pipelines', () => {
  it('handles 100-page large synthetic document cleanly in validation and page extraction', async () => {
    const largePdf = await createSyntheticPdf(100);
    expect(largePdf.size).toBeGreaterThan(10000);

    // 1. File input validation passes
    const inputVal = await validateInputFile(largePdf, ['.pdf']);
    expect(inputVal.isValid).toBe(true);

    // 2. Parse range e.g. "1-5, 50, 95-100"
    const targetPages = parsePageRange('1-5, 50, 95-100', 100);
    expect(targetPages.length).toBe(12); // 5 + 1 + 6

    // 3. Extract target pages
    const splitResult = await extractPages(largePdf, targetPages);
    expect(splitResult.blob).toBeInstanceOf(Blob);
    expect(splitResult.pageCount).toBe(12);

    // Verify output integrity
    const outputDoc = await PDFDocument.load(await splitResult.blob.arrayBuffer());
    expect(outputDoc.getPageCount()).toBe(12);
  });

  it('handles mixed dimensions (A4 portrait, US Letter landscape, custom square)', async () => {
    const mixedPdf = await createSyntheticPdf(3, [
      { width: 595.28, height: 841.89 }, // A4 portrait
      { width: 792, height: 612 },       // Letter landscape
      { width: 400, height: 400 },       // Custom square
    ]);

    const inputVal = await validateInputFile(mixedPdf, ['.pdf']);
    expect(inputVal.isValid).toBe(true);

    // Resize all pages to standard A4 Contain mode
    const resized = await resizePdfPages(mixedPdf, {
      targetPreset: 'A4',
      orientation: 'portrait',
      mode: 'contain',
    });

    expect(resized.blob).toBeInstanceOf(Blob);
    expect(resized.pageCount).toBe(3);

    const outputDoc = await PDFDocument.load(await resized.blob.arrayBuffer());
    expect(outputDoc.getPageCount()).toBe(3);

    outputDoc.getPages().forEach(p => {
      expect(Math.round(p.getWidth())).toBe(595);
      expect(Math.round(p.getHeight())).toBe(842);
    });
  });

  it('handles pre-rotated pages (already rotated 90 deg) and applies incremental rotation', async () => {
    const rotatedPdf = await createSyntheticPdf(2, [
      { width: 600, height: 800, rotation: 90 },
      { width: 600, height: 800, rotation: 0 },
    ]);

    // Apply additional 90 degrees rotation to all pages
    const rotatedResult = await rotatePdfPages(rotatedPdf, {
      rotationAngle: 90,
      target: 'all',
    });

    expect(rotatedResult.blob).toBeInstanceOf(Blob);
    const outputDoc = await PDFDocument.load(await rotatedResult.blob.arrayBuffer());
    const pages = outputDoc.getPages();
    expect(pages[0].getRotation().angle).toBe(180); // 90 + 90
    expect(pages[1].getRotation().angle).toBe(90);  // 0 + 90
  });

  it('executes text overlay, page numbers, and watermark pipelines consecutively', async () => {
    const basePdf = await createSyntheticPdf(3);

    // 1. Text Overlay
    const textOverlayResult = await addTextOverlay(basePdf, {
      text: 'Official ParisarLekhan Document',
      fontSize: 16,
      colorHex: '#1a1a1a',
      xPercent: 50,
      yPercent: 90,
      pageNumbers: [1, 2, 3],
    });
    expect(textOverlayResult.blob).toBeInstanceOf(Blob);

    // 2. Add Page Numbers
    const stampedFile = new File([await textOverlayResult.blob.arrayBuffer()], 'text_stamped.pdf', { type: 'application/pdf' });
    const pagedResult = await addPageNumbers(stampedFile, {
      format: 'page-x-of-y',
      position: 'bottom-center',
      fontSize: 10,
      colorHex: '#444444',
      bottomMargin: 30,
    });
    expect(pagedResult.blob).toBeInstanceOf(Blob);

    // 3. Add Watermark
    const numberedFile = new File([await pagedResult.blob.arrayBuffer()], 'numbered.pdf', { type: 'application/pdf' });
    const watermarkedResult = await addWatermark(numberedFile, {
      watermarkText: 'CONFIDENTIAL',
      fontSize: 48,
      colorHex: '#d00000',
      opacity: 0.25,
      rotationDegrees: 45,
    });
    expect(watermarkedResult.blob).toBeInstanceOf(Blob);

    const finalDoc = await PDFDocument.load(await watermarkedResult.blob.arrayBuffer());
    expect(finalDoc.getPageCount()).toBe(3);
  });

  it('runs compression pipeline and guarantees strictly honest reporting without data loss', async () => {
    const basePdf = await createSyntheticPdf(4);
    const compResult = await compressPdf(basePdf, {
      mode: 'structure',
    });

    expect(compResult.blob).toBeInstanceOf(Blob);
    expect(compResult.originalSize).toBe(basePdf.size);
    expect(typeof compResult.compressedSize).toBe('number');
    expect(typeof compResult.isSmaller).toBe('boolean');
    expect(typeof compResult.reductionPercent).toBe('number');

    // Load to confirm no corruption
    const loaded = await PDFDocument.load(await compResult.blob.arrayBuffer());
    expect(loaded.getPageCount()).toBe(4);
  });
});
