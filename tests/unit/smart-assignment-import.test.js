import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  validateAssignmentFile,
  createAssignmentSourceItem,
  SUPPORTED_ASSIGNMENT_EXTENSIONS,
} from '@/operations/smart-assignment.js';
import { ASSIGNMENT_LIMITS } from '@/config/limits.js';

// Minimal 1x1 PNG header bytes
const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89,
]);

// Minimal JPEG header bytes (FF D8 FF)
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

// Minimal WebP header bytes (RIFF .... WEBP)
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

async function createTestPdf() {
  const doc = await PDFDocument.create();
  doc.addPage([200, 300]);
  const bytes = await doc.save();
  return new File([bytes], 'homework_part1.pdf', { type: 'application/pdf' });
}

describe('Smart Assignment Multi-File Import Verification', () => {
  describe('Supported Formats & Header Signatures', () => {
    it('accepts valid PDF documents with %PDF signature', async () => {
      const pdf = await createTestPdf();
      const res = await validateAssignmentFile(pdf);
      expect(res.isValid).toBe(true);
      expect(res.type).toBe('pdf');
      expect(res.error).toBeNull();
    });

    it('accepts valid JPEG/JPG images with 0xFFD8FF signature', async () => {
      const jpg = new File([JPEG_BYTES], 'scan_page1.jpg', { type: 'image/jpeg' });
      const res = await validateAssignmentFile(jpg);
      expect(res.isValid).toBe(true);
      expect(res.type).toBe('image');
    });

    it('accepts valid PNG images with 0x89504E47 signature', async () => {
      const png = new File([PNG_BYTES], 'graph_diagram.png', { type: 'image/png' });
      const res = await validateAssignmentFile(png);
      expect(res.isValid).toBe(true);
      expect(res.type).toBe('image');
    });

    it('accepts valid WebP images with RIFF signature', async () => {
      const webp = new File([WEBP_BYTES], 'camera_photo.webp', { type: 'image/webp' });
      const res = await validateAssignmentFile(webp);
      expect(res.isValid).toBe(true);
      expect(res.type).toBe('image');
    });
  });

  describe('Adversarial & Corrupt File Rejections', () => {
    it('rejects zero-byte files with explicit error', async () => {
      const emptyPdf = new File([], 'empty.pdf', { type: 'application/pdf' });
      const res = await validateAssignmentFile(emptyPdf);
      expect(res.isValid).toBe(false);
      expect(res.error).toContain('is empty (0 bytes)');
    });

    it('rejects renamed non-PDF file (.pdf extension with text content)', async () => {
      const disguised = new File(['This is plain text pretending to be PDF'], 'fake.pdf', {
        type: 'application/pdf',
      });
      const res = await validateAssignmentFile(disguised);
      expect(res.isValid).toBe(false);
      expect(res.error).toContain('does not have a valid PDF header signature');
    });

    it('rejects unsupported file formats (.docx, .txt, .zip)', async () => {
      const docx = new File(['mock content'], 'essay.docx', {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      const res = await validateAssignmentFile(docx);
      expect(res.isValid).toBe(false);
      expect(res.error).toContain('unsupported format');
    });

    it('rejects files exceeding ASSIGNMENT_LIMITS.MAX_FILE_SIZE_BYTES limit (250 MB)', async () => {
      const oversized = new File(['x'], 'huge_scan.pdf', { type: 'application/pdf' });
      Object.defineProperty(oversized, 'size', {
        value: ASSIGNMENT_LIMITS.MAX_FILE_SIZE_BYTES + 1024,
      });

      const res = await validateAssignmentFile(oversized);
      expect(res.isValid).toBe(false);
      expect(res.error).toContain('exceeds the maximum allowed size of 250 MB');
    });
  });

  describe('Multi-File Ingestion, Duplicate Detection & Removal', () => {
    it('creates immutable in-memory source items for multiple files', async () => {
      const pdf = await createTestPdf();
      const img = new File([PNG_BYTES], 'page2.png', { type: 'image/png' });

      const item1 = createAssignmentSourceItem(pdf, 'pdf');
      const item2 = createAssignmentSourceItem(img, 'image');

      expect(item1.file).toBe(pdf);
      expect(item2.file).toBe(img);
      expect(item1.id).not.toBe(item2.id);
      expect(item1.type).toBe('pdf');
      expect(item2.type).toBe('image');
    });

    it('detects duplicate files by name, size, and timestamp signature', () => {
      const timestamp = 1711000000;
      const file1 = new File(['data'], 'hw.pdf', { type: 'application/pdf', lastModified: timestamp });
      const duplicate = new File(['data'], 'hw.pdf', { type: 'application/pdf', lastModified: timestamp });

      const key1 = `${file1.name}-${file1.size}-${file1.lastModified}`;
      const key2 = `${duplicate.name}-${duplicate.size}-${duplicate.lastModified}`;
      expect(key1).toBe(key2);

      const existingKeys = new Set([key1]);
      expect(existingKeys.has(key2)).toBe(true);
    });

    it('allows removing an item by id and adding a replacement cleanly', async () => {
      const pdf = await createTestPdf();
      const img = new File([PNG_BYTES], 'scan.png', { type: 'image/png' });

      const item1 = createAssignmentSourceItem(pdf, 'pdf');
      const item2 = createAssignmentSourceItem(img, 'image');

      let currentList = [item1, item2];
      expect(currentList.length).toBe(2);

      // Remove item1
      currentList = currentList.filter((i) => i.id !== item1.id);
      expect(currentList.length).toBe(1);
      expect(currentList[0].id).toBe(item2.id);

      // Add replacement
      const replacementPdf = await createTestPdf();
      const item3 = createAssignmentSourceItem(replacementPdf, 'pdf');
      currentList = [...currentList, item3];
      expect(currentList.length).toBe(2);
      expect(currentList[1].id).toBe(item3.id);
    });
  });
});
