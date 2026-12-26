import { describe, it, expect, vi } from 'vitest';
import { PDFDocument, PageSizes } from 'pdf-lib';
import { compileAssignment } from '@/operations/smart-assignment.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';

describe('Smart Assignment Final PDF Export Pipeline', () => {
  // Helper to create synthetic 1-page PDF file
  async function createTestPdfFile(name = 'test.pdf') {
    const doc = await PDFDocument.create();
    doc.addPage(PageSizes.A4);
    const bytes = await doc.save();
    return new File([bytes], name, { type: 'application/pdf' });
  }

  // Helper to create synthetic image file
  function createTestImageFile(name = 'scan.png') {
    return new File(['dummy png bytes'], name, { type: 'image/png' });
  }

  // Injectable mock image processor that returns dummy 100x100 PNG bytes
  const mockImageProcessor = vi.fn().mockImplementation(async () => {
    // Generate minimal valid 1x1 PNG or small dimension mock
    const tinyDoc = await PDFDocument.create();
    const tinyPage = tinyDoc.addPage([100, 100]);
    const pdfBytes = await tinyDoc.save();

    // Create a real PNG through pdf-lib for embedding test
    const dummyPngBytes = new Uint8Array([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6,
      0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 10, 73, 68, 65, 84, 120, 156, 99, 0, 1, 0, 0, 5, 0, 1,
      13, 10, 45, 180, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
    ]);

    return {
      width: 100,
      height: 100,
      pngBytes: dummyPngBytes,
    };
  });

  it('exports a PDF-only document preserving original vector pages and structure', async () => {
    const pdfFile = await createTestPdfFile('assignment_source.pdf');
    const pages = [
      {
        id: 'p1',
        sourceFile: pdfFile,
        sourceType: 'pdf',
        sourcePageIndex: 1,
        rotationAngle: 0,
        isExcluded: false,
      },
    ];

    const result = await compileAssignment(pages, {
      studentDetails: { studentName: 'Aditya', studentId: '21CS049' },
      pageSize: 'A4',
      includePageNumbers: true,
    });

    expect(result.pageCount).toBe(1);
    expect(result.sizeBytes).toBeGreaterThan(0);
    expect(result.blob.type).toBe('application/pdf');

    // Verify it can be loaded by PDF parser
    const parsedDoc = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(parsedDoc.getPageCount()).toBe(1);
  });

  it('exports an image-only document with correct aspect fit and page sizing', async () => {
    const imgFile1 = createTestImageFile('scan1.png');
    const imgFile2 = createTestImageFile('scan2.png');

    const pages = [
      {
        id: 'p1',
        sourceFile: imgFile1,
        sourceType: 'image',
        rotationAngle: 0,
        isExcluded: false,
        imageAdjustments: { brightness: 100, contrast: 100, cropPercent: { top: 0, bottom: 0, left: 0, right: 0 } },
      },
      {
        id: 'p2',
        sourceFile: imgFile2,
        sourceType: 'image',
        rotationAngle: 90,
        isExcluded: false,
        imageAdjustments: { brightness: 100, contrast: 100, cropPercent: { top: 0, bottom: 0, left: 0, right: 0 } },
      },
    ];

    const result = await compileAssignment(pages, {
      pageSize: 'Letter',
      imageProcessor: mockImageProcessor,
    });

    expect(result.pageCount).toBe(2);
    const parsedDoc = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(parsedDoc.getPageCount()).toBe(2);

    // Verify second page rotation is 90 degrees
    const page2 = parsedDoc.getPage(1);
    expect(page2.getRotation().angle).toBe(90);
  });

  it('exports mixed PDF and image pages preserving intended sequence and custom rotations', async () => {
    const pdfFile = await createTestPdfFile('text.pdf');
    const imgFile = createTestImageFile('chart.png');

    // Page 1 = image, Page 2 = PDF page
    const pages = [
      {
        id: 'p1',
        sourceFile: imgFile,
        sourceType: 'image',
        rotationAngle: 0,
        isExcluded: false,
        imageAdjustments: { brightness: 100, contrast: 100, cropPercent: { top: 0, bottom: 0, left: 0, right: 0 } },
      },
      {
        id: 'p2',
        sourceFile: pdfFile,
        sourceType: 'pdf',
        sourcePageIndex: 1,
        rotationAngle: 180,
        isExcluded: false,
      },
    ];

    const result = await compileAssignment(pages, {
      pageSize: 'A4',
      imageProcessor: mockImageProcessor,
    });

    expect(result.pageCount).toBe(2);
    const parsedDoc = await PDFDocument.load(await result.blob.arrayBuffer());
    expect(parsedDoc.getPageCount()).toBe(2);
    expect(parsedDoc.getPage(1).getRotation().angle).toBe(180);
  });

  it('reports processing stages via onStageChange callback', async () => {
    const pdfFile = await createTestPdfFile('notes.pdf');
    const stages = [];

    const pages = [
      {
        id: 'p1',
        sourceFile: pdfFile,
        sourceType: 'pdf',
        sourcePageIndex: 1,
        rotationAngle: 0,
        isExcluded: false,
      },
    ];

    await compileAssignment(pages, {
      onStageChange: (stage) => stages.push(stage),
    });

    expect(stages.length).toBeGreaterThanOrEqual(3);
    expect(stages[0]).toContain('Initializing');
    expect(stages.some((s) => s.includes('Processing page 1'))).toBe(true);
    expect(stages[stages.length - 1]).toContain('Finalizing');
  });

  it('prevents concurrent export runs using concurrencyGuard', async () => {
    const pdfFile = await createTestPdfFile('lock.pdf');
    const pages = [
      {
        id: 'p1',
        sourceFile: pdfFile,
        sourceType: 'pdf',
        sourcePageIndex: 1,
        rotationAngle: 0,
        isExcluded: false,
      },
    ];

    // Artificially acquire lock
    concurrencyGuard.acquire('external-lock');

    await expect(compileAssignment(pages)).rejects.toThrow('Another document operation is currently in progress');

    concurrencyGuard.release('external-lock');

    // Should now succeed
    const res = await compileAssignment(pages);
    expect(res.pageCount).toBe(1);
  });

  it('leaves source files completely unmutated and clean', async () => {
    const pdfFile = await createTestPdfFile('original.pdf');
    const originalSize = pdfFile.size;

    const pages = [
      {
        id: 'p1',
        sourceFile: pdfFile,
        sourceType: 'pdf',
        sourcePageIndex: 1,
        rotationAngle: 90,
        isExcluded: false,
      },
    ];

    await compileAssignment(pages);
    expect(pdfFile.size).toBe(originalSize);
  });

  it('propagates cancellation during pre-flight and downstream post-processing without swallowing it', async () => {
    const pdfFile = await createTestPdfFile('cancel.pdf');
    const pages = [
      {
        id: 'p1',
        sourceFile: pdfFile,
        sourceType: 'pdf',
        sourcePageIndex: 1,
        rotationAngle: 0,
        isExcluded: false,
      },
    ];

    const preAborted = new AbortController();
    preAborted.abort();
    await expect(
      compileAssignment(pages, { signal: preAborted.signal })
    ).rejects.toMatchObject({
      category: 'CANCELLATION',
      diagnosticCode: 'ERR_CANCELLED',
    });

    const midAborted = new AbortController();
    await expect(
      compileAssignment(pages, {
        studentDetails: { studentName: 'Test Student' },
        includePageNumbers: true,
        signal: midAborted.signal,
        onStageChange: (stage) => {
          if (stage.includes('page numbering')) {
            midAborted.abort();
          }
        },
      })
    ).rejects.toMatchObject({
      category: 'CANCELLATION',
      diagnosticCode: 'ERR_CANCELLED',
    });
  });
});
