import { describe, it, expect } from 'vitest';
import { PDFDocument, degrees } from 'pdf-lib';
import { mergePdfDocuments } from '@/operations/merge.js';
import { parsePageRange, extractPages, splitIntoGroups } from '@/operations/split.js';
import { organizePdfPages } from '@/operations/organize.js';
import { rotatePdfPages } from '@/operations/rotate.js';

/**
 * Helper to generate an in-memory mock PDF File.
 */
async function createMockPdf(pageCount = 1, options = {}) {
  const { width = 200, height = 300, rotation = 0 } = options;
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([width, height]);
    if (rotation !== 0) {
      page.setRotation(degrees(rotation));
    }
  }
  const bytes = await doc.save();
  return new File([bytes], 'mock.pdf', { type: 'application/pdf' });
}

describe('Merge PDF Operation', () => {
  it('merges multiple PDFs preserving page order and mixed dimensions', async () => {
    const file1 = await createMockPdf(2, { width: 100, height: 200 });
    const file2 = await createMockPdf(3, { width: 300, height: 400 });

    const result = await mergePdfDocuments([file1, file2]);
    expect(result.pageCount).toBe(5);
    expect(result.blob).toBeInstanceOf(Blob);
    expect(result.sizeBytes).toBeGreaterThan(0);

    // Verify output structure by reopening
    const buffer = await result.blob.arrayBuffer();
    const reopened = await PDFDocument.load(buffer);
    expect(reopened.getPageCount()).toBe(5);
    expect(reopened.getPage(0).getWidth()).toBe(100);
    expect(reopened.getPage(2).getWidth()).toBe(300);
  });

  it('rejects merging fewer than 2 files', async () => {
    const file1 = await createMockPdf(1);
    await expect(mergePdfDocuments([file1])).rejects.toThrow('At least two PDF files');
  });

  it('handles encrypted or corrupt files gracefully', async () => {
    const corruptFile = new File(['%PDF-1.7 bad content'], 'corrupt.pdf', { type: 'application/pdf' });
    const validFile = await createMockPdf(1);
    await expect(mergePdfDocuments([validFile, corruptFile])).rejects.toThrow('corrupted or contains invalid PDF');
  });
});

describe('Split PDF Operation', () => {
  it('parses valid page range strings accurately', () => {
    expect(parsePageRange('1-3, 5, 7-8', 10)).toEqual([1, 2, 3, 5, 7, 8]);
    expect(parsePageRange('2', 5)).toEqual([2]);
    expect(parsePageRange('4-4', 5)).toEqual([4]);
  });

  it('rejects invalid or out of bound page range strings', () => {
    expect(() => parsePageRange('5-2', 10)).toThrow('start page cannot be greater');
    expect(() => parsePageRange('1-15', 10)).toThrow('exceeds total document pages');
    expect(() => parsePageRange('abc', 10)).toThrow('Invalid page number');
    expect(() => parsePageRange('', 10)).toThrow('Please enter a page range');
    expect(() => parsePageRange('0', 10)).toThrow('Invalid page number');
    expect(() => parsePageRange('-3', 10)).toThrow('Invalid page numbers in range');
    expect(() => parsePageRange('   ', 10)).toThrow('Please specify at least one valid page number');
  });

  it('extracts selected pages into a new PDF', async () => {
    const source = await createMockPdf(5);
    const result = await extractPages(source, [1, 3, 5]);

    expect(result.pageCount).toBe(3);
    const buffer = await result.blob.arrayBuffer();
    const reopened = await PDFDocument.load(buffer);
    expect(reopened.getPageCount()).toBe(3);
  });

  it('splits into groups and produces a valid ZIP archive', async () => {
    const source = await createMockPdf(4);
    const result = await splitIntoGroups(source, [
      { label: 'Part 1', pageNumbers: [1, 2] },
      { label: 'Part 2', pageNumbers: [3, 4] },
    ]);

    expect(result.files.length).toBe(2);
    expect(result.zipBlob).toBeInstanceOf(Blob);
    expect(result.zipBlob.size).toBeGreaterThan(0);
  });
});

describe('Organize PDF Operation', () => {
  it('resequences and deletes pages according to newPageOrder', async () => {
    const source = await createMockPdf(4);
    // Reverse and delete page 2: [4, 3, 1]
    const result = await organizePdfPages(source, [4, 3, 1]);

    expect(result.pageCount).toBe(3);
    const buffer = await result.blob.arrayBuffer();
    const reopened = await PDFDocument.load(buffer);
    expect(reopened.getPageCount()).toBe(3);
  });

  it('rejects empty page orders', async () => {
    const source = await createMockPdf(3);
    await expect(organizePdfPages(source, [])).rejects.toThrow('Cannot delete all pages');
  });

  it('rejects out of bounds page numbers in sequence', async () => {
    const source = await createMockPdf(3);
    await expect(organizePdfPages(source, [1, 99])).rejects.toThrow('Invalid page reference "99"');
  });
});

describe('Rotate PDF Operation', () => {
  it('rotates all pages by 90 degrees preserving previous rotation', async () => {
    // Page with existing 90 degree rotation
    const source = await createMockPdf(2, { rotation: 90 });
    const result = await rotatePdfPages(source, {
      rotationAngle: 90,
      target: 'all',
    });

    expect(result.pageCount).toBe(2);
    const buffer = await result.blob.arrayBuffer();
    const reopened = await PDFDocument.load(buffer);

    // Initial 90 + 90 = 180 degrees
    expect(reopened.getPage(0).getRotation().angle).toBe(180);
    expect(reopened.getPage(1).getRotation().angle).toBe(180);
  });

  it('rotates only selected pages when target is custom', async () => {
    const source = await createMockPdf(3, { rotation: 0 });
    const result = await rotatePdfPages(source, {
      rotationAngle: 180,
      target: 'custom',
      selectedPages: [2],
    });

    const buffer = await result.blob.arrayBuffer();
    const reopened = await PDFDocument.load(buffer);

    expect(reopened.getPage(0).getRotation().angle).toBe(0);
    expect(reopened.getPage(1).getRotation().angle).toBe(180);
    expect(reopened.getPage(2).getRotation().angle).toBe(0);
  });

  it('rejects invalid rotation angle', async () => {
    const source = await createMockPdf(1);
    await expect(
      rotatePdfPages(source, { rotationAngle: 45, target: 'all' })
    ).rejects.toThrow('Rotation angle must be 90, 180, or 270');
  });
});
