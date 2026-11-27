import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  validateAssignmentFile,
  createAssignmentSourceItem,
  compileAssignment,
} from '@/operations/smart-assignment.js';

// Minimal 1x1 PNG binary for testing image conversion without browser DOM canvas
const MINIMAL_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06,
  0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44,
  0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00, 0x05, 0x00, 0x01, 0x0d,
  0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42,
  0x60, 0x82,
]);

async function createMockPdf(pageCount = 2) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([300, 400]);
    page.drawText(`Page content ${i + 1}`);
  }
  const bytes = await doc.save();
  return new File([bytes], 'sample_notes.pdf', { type: 'application/pdf' });
}

describe('Smart Assignment Integration Adapter', () => {
  describe('File Validation Intake', () => {
    it('accepts valid PDF documents with %PDF header', async () => {
      const pdfFile = await createMockPdf(1);
      const result = await validateAssignmentFile(pdfFile);
      expect(result.isValid).toBe(true);
      expect(result.type).toBe('pdf');
      expect(result.error).toBeNull();
    });

    it('accepts valid PNG images with standard signature', async () => {
      const pngFile = new File([MINIMAL_PNG_BYTES], 'homework_scan.png', {
        type: 'image/png',
      });
      const result = await validateAssignmentFile(pngFile);
      expect(result.isValid).toBe(true);
      expect(result.type).toBe('image');
    });

    it('rejects unsupported file types (e.g. .txt, .docx, .zip)', async () => {
      const txtFile = new File(['Some notes'], 'assignment.txt', {
        type: 'text/plain',
      });
      const result = await validateAssignmentFile(txtFile);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('unsupported format');
    });

    it('rejects corrupted 0-byte files', async () => {
      const emptyFile = new File([], 'empty.pdf', { type: 'application/pdf' });
      const result = await validateAssignmentFile(emptyFile);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('empty (0 bytes)');
    });
  });

  describe('Session Source Item Mapping', () => {
    it('generates consistent in-memory item metadata without mutating files', async () => {
      const file = await createMockPdf(1);
      const item = createAssignmentSourceItem(file, 'pdf');
      expect(item.id).toMatch(/^item_/);
      expect(item.file).toBe(file);
      expect(item.type).toBe('pdf');
      expect(item.name).toBe('sample_notes.pdf');
    });
  });

  describe('Assignment Compilation Pipeline', () => {
    const mockImageProcessor = async () => ({
      width: 100,
      height: 100,
      pngBytes: MINIMAL_PNG_BYTES,
    });

    it('compiles mixed PDF pages and phone scan images into a single cohesive PDF', async () => {
      const pdfFile = await createMockPdf(3);
      const imgFile = new File([MINIMAL_PNG_BYTES], 'photo.png', { type: 'image/png' });

      const pages = [
        {
          id: 'p1',
          sourceItemId: 'item-1',
          sourceFile: pdfFile,
          sourceType: 'pdf',
          sourcePageIndex: 1, // First page of PDF
          rotationAngle: 0,
          isExcluded: false,
        },
        {
          id: 'p2',
          sourceItemId: 'item-2',
          sourceFile: imgFile,
          sourceType: 'image',
          sourcePageIndex: 1, // Single image page
          rotationAngle: 90, // Rotated scan
          isExcluded: false,
        },
        {
          id: 'p3',
          sourceItemId: 'item-1',
          sourceFile: pdfFile,
          sourceType: 'pdf',
          sourcePageIndex: 3, // Third page of PDF (skipping page 2)
          rotationAngle: 0,
          isExcluded: false,
        },
        {
          id: 'p4',
          sourceItemId: 'item-1',
          sourceFile: pdfFile,
          sourceType: 'pdf',
          sourcePageIndex: 2,
          rotationAngle: 0,
          isExcluded: true, // User excluded page 2
        },
      ];

      const result = await compileAssignment(pages, {
        studentDetails: {
          studentName: 'Aarav Sharma',
          studentId: 'CS2024-042',
          courseName: 'CS 101',
          assignmentTitle: 'Homework 1',
        },
        includePageNumbers: true,
        pageSize: 'A4',
        imageProcessor: mockImageProcessor,
      });

      expect(result.blob).toBeInstanceOf(Blob);
      expect(result.pageCount).toBe(3); // 2 from PDF + 1 from Image (excluding 1)
      expect(result.sizeBytes).toBeGreaterThan(0);

      // Verify the generated PDF structure with pdf-lib
      const buffer = await result.blob.arrayBuffer();
      const loadedDoc = await PDFDocument.load(buffer);
      expect(loadedDoc.getPageCount()).toBe(3);

      // Verify page rotation on page 2 (the rotated scan)
      const page2 = loadedDoc.getPage(1);
      expect(page2.getRotation().angle).toBe(90);
    });

    it('rejects compilation when all pages are marked excluded', async () => {
      const pdfFile = await createMockPdf(1);
      const pages = [
        {
          id: 'p1',
          sourceItemId: 'item-1',
          sourceFile: pdfFile,
          sourceType: 'pdf',
          sourcePageIndex: 1,
          isExcluded: true,
        },
      ];

      await expect(compileAssignment(pages)).rejects.toThrow('At least one page is required');
    });
  });
});
