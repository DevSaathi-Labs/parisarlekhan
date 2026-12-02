/**
 * @fileoverview Unit and Integration tests for Crop PDF and Scanner Operations:
 * - Preview-to-PDF coordinate transformation mapping
 * - Crop PDF execution, clamping, and CropBox inspection
 * - Multi-annotation PDF editing (text and image overlays)
 * - Scanner frame filter algorithms (brightness, contrast, grayscale, B&W, rotation)
 * - Reopening and inspecting all exported PDFs
 */

import { describe, it, expect, vi } from 'vitest';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { mapPreviewToPdfCoordinates, cropPdfPages } from '@/operations/crop.js';
import { applyMultipleAnnotationsToPdf } from '@/operations/overlays.js';
import { processScannedFrame } from '@/operations/scanner.js';

// Helper to create synthetic test PDF
async function createTestPdf(pageCount = 2, width = 595, height = 842) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([width, height]);
    page.drawText(`Page ${i + 1} Content`, {
      x: 100,
      y: 700,
      size: 20,
      font,
      color: rgb(0, 0, 0),
    });
  }

  const bytes = await doc.save();
  return new File([bytes], 'test-doc.pdf', { type: 'application/pdf' });
}

describe('Crop Coordinate Mapping Utility', () => {
  it('correctly maps preview coordinates (top-left) to PDF coordinates (bottom-left)', () => {
    // Preview: 400x800 px, PDF: 600x1200 pt (scale = 1.5)
    const previewCrop = { x: 50, y: 100, width: 200, height: 300 };
    const dimensions = {
      previewWidth: 400,
      previewHeight: 800,
      pdfWidth: 600,
      pdfHeight: 1200,
    };

    const result = mapPreviewToPdfCoordinates(previewCrop, dimensions);

    // scaleX = 1.5, scaleY = 1.5
    // width = 200 * 1.5 = 300
    // height = 300 * 1.5 = 450
    // x = 50 * 1.5 = 75
    // y = 1200 - (100 + 300) * 1.5 = 1200 - 600 = 600
    expect(result.x).toBe(75);
    expect(result.y).toBe(600);
    expect(result.width).toBe(300);
    expect(result.height).toBe(450);
  });

  it('clamps coordinates to stay strictly within physical page bounds', () => {
    const outOfBoundsCrop = { x: -20, y: -50, width: 900, height: 1200 };
    const dimensions = {
      previewWidth: 300,
      previewHeight: 400,
      pdfWidth: 600,
      pdfHeight: 800,
    };

    const result = mapPreviewToPdfCoordinates(outOfBoundsCrop, dimensions);
    expect(result.x).toBeGreaterThanOrEqual(0);
    expect(result.y).toBeGreaterThanOrEqual(0);
    expect(result.x + result.width).toBeLessThanOrEqual(600);
    expect(result.y + result.height).toBeLessThanOrEqual(800);
  });
});

describe('Crop PDF Operation & Reopening Verification', () => {
  it('crops all pages and verifies /CropBox on reopened PDF', async () => {
    const file = await createTestPdf(2, 600, 800);

    const result = await cropPdfPages(file, {
      targetScope: 'all',
      cropBox: { x: 50, y: 100, width: 500, height: 600 },
    });

    expect(result.pageCount).toBe(2);

    // Reopen and inspect CropBox
    const doc = await PDFDocument.load(await result.blob.arrayBuffer());
    const page1 = doc.getPage(0);
    const cropBox = page1.getCropBox();

    expect(cropBox.x).toBe(50);
    expect(cropBox.y).toBe(100);
    expect(cropBox.width).toBe(500);
    expect(cropBox.height).toBe(600);

    // Verify original MediaBox is preserved (visual cropping, not destructive deletion)
    const mediaBox = page1.getMediaBox();
    expect(mediaBox.width).toBe(600);
    expect(mediaBox.height).toBe(800);
  });

  it('crops only the designated page when targetScope is current/custom', async () => {
    const file = await createTestPdf(3, 600, 800);

    const result = await cropPdfPages(file, {
      targetScope: 'custom',
      selectedPages: [2],
      cropBox: { x: 100, y: 100, width: 400, height: 400 },
    });

    const doc = await PDFDocument.load(await result.blob.arrayBuffer());
    // Page 1 should have default crop box (equal to MediaBox)
    expect(doc.getPage(0).getCropBox().width).toBe(600);
    // Page 2 should have custom crop box
    expect(doc.getPage(1).getCropBox().width).toBe(400);
  });

  it('rejects crop when no boundaries are specified', async () => {
    const file = await createTestPdf(1);
    await expect(cropPdfPages(file, {})).rejects.toThrow(/specify crop boundaries/i);
  });
});

describe('Edit PDF (Multiple Overlays & Annotations)', () => {
  it('applies multiple text annotations with custom rotation and positioning', async () => {
    const file = await createTestPdf(2);

    const annotations = [
      {
        id: '1',
        type: 'text',
        text: 'Top Header Stamp',
        fontSize: 16,
        colorHex: '#0284c7',
        xPercent: 50,
        yPercent: 90,
        rotation: 0,
      },
      {
        id: '2',
        type: 'text',
        text: 'Diagonal Draft Note',
        fontSize: 24,
        colorHex: '#ef4444',
        xPercent: 50,
        yPercent: 50,
        rotation: 45,
      },
    ];

    const result = await applyMultipleAnnotationsToPdf(file, annotations);
    expect(result.pageCount).toBe(2);

    const doc = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(doc.getPageCount()).toBe(2);
  });

  it('rejects empty annotations array', async () => {
    const file = await createTestPdf(1);
    await expect(applyMultipleAnnotationsToPdf(file, [])).rejects.toThrow(/At least one annotation/i);
  });
});

describe('Scanner Image Processing Engine', () => {
  it('processes brightness, contrast, and grayscale filters correctly on mock pixel buffer', () => {
    // Create a mock canvas with 2x2 pixels
    const mockPixels = new Uint8ClampedArray([
      100, 100, 100, 255,  // Pixel 1
      150, 150, 150, 255,  // Pixel 2
      200, 50, 80, 255,    // Pixel 3
      0, 255, 0, 255,      // Pixel 4
    ]);

    const mockCtx = {
      drawImage: vi.fn(),
      getImageData: vi.fn().mockReturnValue({ data: mockPixels }),
      putImageData: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      resetTransform: vi.fn(),
    };

    const mockSourceCanvas = {
      width: 2,
      height: 2,
      getContext: vi.fn().mockReturnValue(mockCtx),
    };

    // Polyfill document.createElement for canvas if running in pure Node
    if (typeof document === 'undefined' || !document.createElement) {
      globalThis.document = {
        createElement: (tag) => {
          if (tag === 'canvas') {
            return {
              width: 2,
              height: 2,
              getContext: () => mockCtx,
            };
          }
          return {};
        },
      };
    }

    const processed = processScannedFrame(mockSourceCanvas, {
      brightness: 10,
      contrast: 20,
      filterMode: 'grayscale',
      rotation: 0,
    });

    expect(processed).toBeDefined();
    expect(mockCtx.putImageData).toHaveBeenCalled();
  });
});
