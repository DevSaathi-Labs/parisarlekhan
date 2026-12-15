import { describe, it, expect } from 'vitest';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { mergePdfDocuments } from '@/operations/merge.js';
import { extractPages, removePages, splitIntoGroups } from '@/operations/split.js';
import { organizePdfPages } from '@/operations/organize.js';
import { rotatePdfPages } from '@/operations/rotate.js';
import { parsePageSelection } from '@/utils/page-selection.js';
import { LIMITS } from '@/config/limits.js';

async function buildMixedPdf(name, specs) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < specs.length; i++) {
    const { width, height, rotation = 0, label = `${name}-p${i + 1}` } = specs[i];
    const page = doc.addPage([width, height]);
    if (rotation) {
      page.setRotation(degrees(rotation));
    }
    page.drawText(label, { x: 30, y: Math.max(40, height - 60), size: 14, font, color: rgb(0.1, 0.1, 0.1) });
  }
  const bytes = await doc.save();
  return new File([bytes], name, { type: 'application/pdf' });
}

function buildEncryptedStubPdf(name) {
  const payload = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n2 0 obj\n<< /Filter /Standard /V 2 /R 3 /Encrypt >>\nendobj\ntrailer\n<< /Root 1 0 R /Encrypt 2 0 R >>\n%%EOF';
  return new File([new TextEncoder().encode(payload)], name, { type: 'application/pdf' });
}

describe('Tool 1 — Merge PDF Validation & Integrity', () => {
  it('merges multiple PDFs preserving order, mixed dimensions, portrait/landscape, and existing rotations without mutating inputs', async () => {
    const fileA = await buildMixedPdf('a.pdf', [
      { width: 595, height: 842, rotation: 0 },   // A4 portrait
      { width: 842, height: 595, rotation: 90 },  // A4 landscape + 90deg rotation
    ]);
    const fileB = await buildMixedPdf('b.pdf', [
      { width: 612, height: 792, rotation: 180 }, // US Letter + 180deg rotation
    ]);

    const origABytes = new Uint8Array(await fileA.arrayBuffer());
    const origBBytes = new Uint8Array(await fileB.arrayBuffer());

    const result = await mergePdfDocuments([fileA, fileB]);
    expect(result.pageCount).toBe(3);
    expect(result.blob.size).toBeGreaterThan(0);

    const mergedDoc = await PDFDocument.load(new Uint8Array(await result.blob.arrayBuffer()));
    expect(mergedDoc.getPageCount()).toBe(3);

    const p0 = mergedDoc.getPage(0);
    const p1 = mergedDoc.getPage(1);
    const p2 = mergedDoc.getPage(2);

    expect(p0.getSize()).toEqual({ width: 595, height: 842 });
    expect(p0.getRotation().angle).toBe(0);

    expect(p1.getSize()).toEqual({ width: 842, height: 595 });
    expect(p1.getRotation().angle).toBe(90);

    expect(p2.getSize()).toEqual({ width: 612, height: 792 });
    expect(p2.getRotation().angle).toBe(180);

    // Reorder (move B before A)
    const reordered = await mergePdfDocuments([fileB, fileA]);
    const reorderedDoc = await PDFDocument.load(new Uint8Array(await reordered.blob.arrayBuffer()));
    expect(reorderedDoc.getPage(0).getSize()).toEqual({ width: 612, height: 792 });
    expect(reorderedDoc.getPage(0).getRotation().angle).toBe(180);
    expect(reorderedDoc.getPage(1).getSize()).toEqual({ width: 595, height: 842 });

    // Confirm original files remain unchanged
    expect(new Uint8Array(await fileA.arrayBuffer())).toEqual(origABytes);
    expect(new Uint8Array(await fileB.arrayBuffer())).toEqual(origBBytes);
  });

  it('rejects fewer than 2 files, more than MAX_MERGE_FILE_COUNT, oversized files, corrupted files, and encrypted PDFs', async () => {
    const valid = await buildMixedPdf('valid.pdf', [{ width: 595, height: 842 }]);
    await expect(mergePdfDocuments([valid])).rejects.toThrow(/at least two/i);

    const tooMany = Array.from({ length: LIMITS.MAX_MERGE_FILE_COUNT + 1 }, () => valid);
    await expect(mergePdfDocuments(tooMany)).rejects.toThrow(/cannot merge more than/i);

    const fakeLarge = { name: 'huge.pdf', size: LIMITS.MAX_FILE_SIZE_BYTES + 1, arrayBuffer: async () => new ArrayBuffer(8) };
    await expect(mergePdfDocuments([valid, fakeLarge])).rejects.toThrow(/per-file size limit/i);

    const fakeBatchA = { name: 'b1.pdf', size: LIMITS.MAX_FILE_SIZE_BYTES, arrayBuffer: async () => new ArrayBuffer(8) };
    const fakeBatchB = { name: 'b2.pdf', size: LIMITS.MAX_FILE_SIZE_BYTES, arrayBuffer: async () => new ArrayBuffer(8) };
    const fakeBatchC = { name: 'b3.pdf', size: 1024, arrayBuffer: async () => new ArrayBuffer(8) };
    await expect(mergePdfDocuments([fakeBatchA, fakeBatchB, fakeBatchC])).rejects.toThrow(/batch limit/i);

    const corrupt = new File([new TextEncoder().encode('not-a-pdf')], 'corrupt.pdf', { type: 'application/pdf' });
    await expect(mergePdfDocuments([valid, corrupt])).rejects.toThrow(/corrupt/i);

    const encrypted = buildEncryptedStubPdf('locked.pdf');
    await expect(mergePdfDocuments([valid, encrypted])).rejects.toThrow(/password-protected/i);
  });
});

describe('Tool 2 — Split PDF Validation & Integrity', () => {
  it('supports consecutive ranges, non-consecutive ranges, individual selection, and multi-document ZIP packaging', async () => {
    const src = await buildMixedPdf('split-src.pdf', [
      { width: 595, height: 842, rotation: 0 },
      { width: 842, height: 595, rotation: 90 },
      { width: 612, height: 792, rotation: 180 },
      { width: 500, height: 700, rotation: 270 },
    ]);
    const origBytes = new Uint8Array(await src.arrayBuffer());

    const pages = parsePageSelection('1, 3-4', 4);
    expect(pages).toEqual([1, 3, 4]);

    const splitOut = await extractPages(src, pages);
    const splitDoc = await PDFDocument.load(new Uint8Array(await splitOut.blob.arrayBuffer()));
    expect(splitDoc.getPageCount()).toBe(3);
    expect(splitDoc.getPage(0).getSize()).toEqual({ width: 595, height: 842 });
    expect(splitDoc.getPage(1).getRotation().angle).toBe(180);
    expect(splitDoc.getPage(2).getRotation().angle).toBe(270);

    // Multi-group split + ZIP packaging
    const grouped = await splitIntoGroups(src, [
      { pageNumbers: [1, 2] },
      { pageNumbers: [3, 4] },
    ]);
    expect(grouped.files).toHaveLength(2);
    expect(grouped.files[0].name).toBe('split-src_part_1.pdf');
    expect(grouped.files[1].name).toBe('split-src_part_2.pdf');
    expect(grouped.zipBlob.type).toBe('application/zip');
    expect(grouped.zipBlob.size).toBeGreaterThan(0);

    // Verify original unchanged
    expect(new Uint8Array(await src.arrayBuffer())).toEqual(origBytes);
  });

  it('rejects invalid characters, overlapping/inverted/out-of-bounds ranges, and empty groups cleanly', async () => {
    expect(() => parsePageSelection('1a, 2', 5)).toThrow(/Invalid page number/i);
    expect(() => parsePageSelection('1-3x', 5)).toThrow(/Invalid page numbers in range/i);
    expect(() => parsePageSelection('2.5', 5)).toThrow(/Invalid page number/i);
    expect(() => parsePageSelection('4-2', 5)).toThrow(/start page cannot be greater/i);
    expect(() => parsePageSelection('0-2', 5)).toThrow(/positive/i);
    expect(() => parsePageSelection('1-6', 5)).toThrow(/exceeds total document pages/i);
    expect(() => parsePageSelection('', 5)).toThrow(/Please enter a page range/i);

    // Overlapping/duplicate selections resolve deterministically without duplicates
    expect(parsePageSelection('1-3, 2-4, 2', 5)).toEqual([1, 2, 3, 4]);

    const src = await buildMixedPdf('split-err.pdf', [{ width: 595, height: 842 }]);
    await expect(splitIntoGroups(src, [{ pageNumbers: [] }])).rejects.toThrow(/at least one page/i);
  });
});

describe('Tool 3 — Organize PDF Validation & Integrity', () => {
  it('reorders pages, applies individual page rotations without altering unrelated pages, and deletes pages while keeping >= 1', async () => {
    const src = await buildMixedPdf('org-src.pdf', [
      { width: 595, height: 842, rotation: 0 },
      { width: 842, height: 595, rotation: 90 },
      { width: 612, height: 792, rotation: 180 },
    ]);
    const origBytes = new Uint8Array(await src.arrayBuffer());

    // Delete page 2, reorder [3, 1], rotate only page 1 by +90deg (page 3 stays at 180deg)
    const out = await organizePdfPages(src, [3, 1], { pageRotations: { 1: 90 } });
    expect(out.pageCount).toBe(2);

    const outDoc = await PDFDocument.load(new Uint8Array(await out.blob.arrayBuffer()));
    expect(outDoc.getPageCount()).toBe(2);
    expect(outDoc.getPage(0).getSize()).toEqual({ width: 612, height: 792 });
    expect(outDoc.getPage(0).getRotation().angle).toBe(180);
    expect(outDoc.getPage(1).getSize()).toEqual({ width: 595, height: 842 });
    expect(outDoc.getPage(1).getRotation().angle).toBe(90);

    // Reject empty page order (0-page document) & out-of-bounds page number
    await expect(organizePdfPages(src, [])).rejects.toThrow(/at least one page/i);
    await expect(organizePdfPages(src, [1, 99])).rejects.toThrow(/Invalid page reference/i);

    // Original unchanged
    expect(new Uint8Array(await src.arrayBuffer())).toEqual(origBytes);
  });
});

describe('Tool 4 — Rotate PDF Validation & Integrity', () => {
  it('supports 90/180/270 degrees across all pages, selected ranges, and individual pages while composing with existing rotation', async () => {
    const src = await buildMixedPdf('rot-src.pdf', [
      { width: 595, height: 842, rotation: 90 },  // existing 90
      { width: 842, height: 595, rotation: 180 }, // existing 180
      { width: 612, height: 792, rotation: 270 }, // existing 270
    ]);
    const origBytes = new Uint8Array(await src.arrayBuffer());

    // 90 deg on all pages -> 180, 270, 0
    const out90 = await rotatePdfPages(src, { rotationAngle: 90, direction: 'clockwise', target: 'all' });
    const doc90 = await PDFDocument.load(new Uint8Array(await out90.blob.arrayBuffer()));
    expect(doc90.getPage(0).getRotation().angle).toBe(180);
    expect(doc90.getPage(1).getRotation().angle).toBe(270);
    expect(doc90.getPage(2).getRotation().angle).toBe(0);
    expect(doc90.getPage(0).getSize()).toEqual({ width: 595, height: 842 });

    // 180 deg on selected range [2, 3] -> page 1 stays 90, page 2 -> 0, page 3 -> 90
    const out180 = await rotatePdfPages(src, {
      rotationAngle: 180,
      direction: 'clockwise',
      target: 'custom',
      selectedPages: [2, 3],
    });
    const doc180 = await PDFDocument.load(new Uint8Array(await out180.blob.arrayBuffer()));
    expect(doc180.getPage(0).getRotation().angle).toBe(90);
    expect(doc180.getPage(1).getRotation().angle).toBe(0);
    expect(doc180.getPage(2).getRotation().angle).toBe(90);

    // 270 deg on individual page 1 -> 90 + 270 = 360 -> 0
    const out270 = await rotatePdfPages(src, { pageRotations: { 1: 270 } });
    const doc270 = await PDFDocument.load(new Uint8Array(await out270.blob.arrayBuffer()));
    expect(doc270.getPage(0).getRotation().angle).toBe(0);
    expect(doc270.getPage(1).getRotation().angle).toBe(180);

    // Original unchanged
    expect(new Uint8Array(await src.arrayBuffer())).toEqual(origBytes);
  });
});

describe('Tool 5 — Extract Pages Validation & Integrity', () => {
  it('extracts any valid page combination preserving selection order, dimensions, and original input', async () => {
    const src = await buildMixedPdf('ext-src.pdf', [
      { width: 595, height: 842, rotation: 0 },
      { width: 842, height: 595, rotation: 90 },
      { width: 612, height: 792, rotation: 180 },
      { width: 400, height: 600, rotation: 270 },
    ]);
    const origBytes = new Uint8Array(await src.arrayBuffer());

    // Custom non-ascending selection order [4, 2, 1]
    const out = await extractPages(src, [4, 2, 1]);
    expect(out.pageCount).toBe(3);

    const outDoc = await PDFDocument.load(new Uint8Array(await out.blob.arrayBuffer()));
    expect(outDoc.getPageCount()).toBe(3);
    expect(outDoc.getPage(0).getSize()).toEqual({ width: 400, height: 600 });
    expect(outDoc.getPage(0).getRotation().angle).toBe(270);
    expect(outDoc.getPage(1).getSize()).toEqual({ width: 842, height: 595 });
    expect(outDoc.getPage(1).getRotation().angle).toBe(90);
    expect(outDoc.getPage(2).getSize()).toEqual({ width: 595, height: 842 });
    expect(outDoc.getPage(2).getRotation().angle).toBe(0);

    // Reject invalid/out-of-bounds/empty page selections
    await expect(extractPages(src, [])).rejects.toThrow(/at least one page/i);
    await expect(extractPages(src, [5])).rejects.toThrow(/outside document boundaries/i);
    await expect(extractPages(src, [1.5])).rejects.toThrow(/outside document boundaries/i);

    // Original unchanged
    expect(new Uint8Array(await src.arrayBuffer())).toEqual(origBytes);
  });
});

describe('Tool 6 — Remove Pages Validation & Integrity', () => {
  it('removes marked pages, preserves remaining pages in original order, and prevents empty-document output', async () => {
    const src = await buildMixedPdf('rem-src.pdf', [
      { width: 595, height: 842, rotation: 0 },
      { width: 842, height: 595, rotation: 90 },
      { width: 612, height: 792, rotation: 180 },
      { width: 400, height: 600, rotation: 270 },
    ]);
    const origBytes = new Uint8Array(await src.arrayBuffer());

    // Remove pages 2 and 4 -> remaining [1, 3] in original order
    const out = await removePages(src, [4, 2]);
    expect(out.pageCount).toBe(2);

    const outDoc = await PDFDocument.load(new Uint8Array(await out.blob.arrayBuffer()));
    expect(outDoc.getPageCount()).toBe(2);
    expect(outDoc.getPage(0).getSize()).toEqual({ width: 595, height: 842 });
    expect(outDoc.getPage(0).getRotation().angle).toBe(0);
    expect(outDoc.getPage(1).getSize()).toEqual({ width: 612, height: 792 });
    expect(outDoc.getPage(1).getRotation().angle).toBe(180);

    // Prevent removing all pages (empty document output)
    await expect(removePages(src, [1, 2, 3, 4])).rejects.toThrow(/cannot remove all pages/i);
    // Reject out-of-bounds page number
    await expect(removePages(src, [5])).rejects.toThrow(/outside document boundaries/i);

    // Original unchanged
    expect(new Uint8Array(await src.arrayBuffer())).toEqual(origBytes);
  });
});
