import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

import { mergePdfDocuments } from '@/operations/merge.js';
import { extractPages, removePages, splitIntoGroups } from '@/operations/split.js';
import { organizePdfPages } from '@/operations/organize.js';
import { rotatePdfPages } from '@/operations/rotate.js';
import { compressPdf } from '@/operations/compress.js';
import { resizePdfPages } from '@/operations/resize.js';
import { cropPdfPages } from '@/operations/crop.js';
import {
  addTextOverlay,
  addPageNumbers,
  addWatermark,
  applyMultipleAnnotationsToPdf,
} from '@/operations/overlays.js';

const CORPUS_DIR = path.resolve(process.cwd(), 'benchmarks', 'corpus');

function loadCorpusFile(name) {
  const filePath = path.join(CORPUS_DIR, name);
  const bytes = fs.readFileSync(filePath);
  return new File([bytes], name, { type: 'application/pdf' });
}

async function openWithPdfJs(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  const doc = await pdfjsLib.getDocument({ data: buf, verbosity: 0 }).promise;
  return doc;
}

const hasCorpus = fs.existsSync(path.join(CORPUS_DIR, '100p-text.pdf'));

describe.skipIf(!hasCorpus)('pdf-lib Tools — Corpus Verification & pdf.js Integrity', () => {
  it('merge-pdf: merges 1mb-text.pdf + 100p-text.pdf, preserves page order, and opens in pdf.js', async () => {
    const f1 = loadCorpusFile('1mb-text.pdf');
    const f2 = loadCorpusFile('100p-text.pdf');

    const d1 = await PDFDocument.load(await f1.arrayBuffer(), { updateMetadata: false });
    const d2 = await PDFDocument.load(await f2.arrayBuffer(), { updateMetadata: false });
    const expectedCount = d1.getPageCount() + d2.getPageCount();

    const res = await mergePdfDocuments([f1, f2]);
    expect(res.pageCount).toBe(expectedCount);

    const pdfjsDoc = await openWithPdfJs(res.blob);
    expect(pdfjsDoc.numPages).toBe(expectedCount);

    // Verify page order: page 1 from 1mb-text, page (d1+1) from 100p-text
    const p1Text = (await (await pdfjsDoc.getPage(1)).getTextContent()).items.map((i) => i.str).join(' ');
    const pAfterText = (await (await pdfjsDoc.getPage(d1.getPageCount() + 1)).getTextContent()).items
      .map((i) => i.str)
      .join(' ');
    expect(p1Text).toContain('Section 1');
    expect(pAfterText).toContain('Chapter 1');
    await pdfjsDoc.destroy();
  });

  it('split-pdf / extract-pages: extracts requested range from 100p-text.pdf in exact order and opens in pdf.js', async () => {
    const f = loadCorpusFile('100p-text.pdf');
    const requested = [10, 1, 50, 100];
    const res = await extractPages(f, requested);
    expect(res.pageCount).toBe(4);

    const pdfjsDoc = await openWithPdfJs(res.blob);
    expect(pdfjsDoc.numPages).toBe(4);
    const p1 = (await (await pdfjsDoc.getPage(1)).getTextContent()).items.map((i) => i.str).join(' ');
    const p2 = (await (await pdfjsDoc.getPage(2)).getTextContent()).items.map((i) => i.str).join(' ');
    const p4 = (await (await pdfjsDoc.getPage(4)).getTextContent()).items.map((i) => i.str).join(' ');
    expect(p1).toContain('Chapter 10');
    expect(p2).toContain('Chapter 1');
    expect(p4).toContain('Chapter 100');
    await pdfjsDoc.destroy();
  });

  it('splitIntoGroups: splits 100p-text.pdf into 2 groups + streaming ZIP', async () => {
    const f = loadCorpusFile('100p-text.pdf');
    const res = await splitIntoGroups(f, [
      { label: 'First', pageNumbers: [1, 2, 3] },
      { label: 'Last', pageNumbers: [99, 100] },
    ]);
    expect(res.files).toHaveLength(2);
    expect(res.files[0].pageCount).toBe(3);
    expect(res.files[1].pageCount).toBe(2);
    expect(res.zipBlob.size).toBeGreaterThan(0);

    const pdfjsDoc = await openWithPdfJs(res.files[1].blob);
    expect(pdfjsDoc.numPages).toBe(2);
    const p1 = (await (await pdfjsDoc.getPage(1)).getTextContent()).items.map((i) => i.str).join(' ');
    expect(p1).toContain('Chapter 99');
    await pdfjsDoc.destroy();
  });

  it('remove-pages: removes pages from 100p-text.pdf by copying kept pages and opens in pdf.js', async () => {
    const f = loadCorpusFile('100p-text.pdf');
    const res = await removePages(f, [1, 2, 3]);
    expect(res.pageCount).toBe(97);

    const pdfjsDoc = await openWithPdfJs(res.blob);
    expect(pdfjsDoc.numPages).toBe(97);
    const p1 = (await (await pdfjsDoc.getPage(1)).getTextContent()).items.map((i) => i.str).join(' ');
    expect(p1).toContain('Chapter 4');
    await pdfjsDoc.destroy();
  });

  it('organize-pdf: reorders and rotates pages from 100p-text.pdf and opens in pdf.js', async () => {
    const f = loadCorpusFile('100p-text.pdf');
    const order = [100, 50, 1];
    const res = await organizePdfPages(f, order, { pageRotations: { 100: 90 } });
    expect(res.pageCount).toBe(3);

    const pdfjsDoc = await openWithPdfJs(res.blob);
    expect(pdfjsDoc.numPages).toBe(3);
    const page1 = await pdfjsDoc.getPage(1);
    expect(page1.rotate).toBe(90);
    const p1Text = (await page1.getTextContent()).items.map((i) => i.str).join(' ');
    expect(p1Text).toContain('Chapter 100');
    await pdfjsDoc.destroy();
  });

  it('rotate-pdf: mutates 100p-text.pdf in place and opens in pdf.js', async () => {
    const f = loadCorpusFile('100p-text.pdf');
    const res = await rotatePdfPages(f, { rotationAngle: 90, direction: 'clockwise', target: 'all' });
    expect(res.pageCount).toBe(100);

    const pdfjsDoc = await openWithPdfJs(res.blob);
    expect(pdfjsDoc.numPages).toBe(100);
    expect((await pdfjsDoc.getPage(1)).rotate).toBe(90);
    expect((await pdfjsDoc.getPage(100)).rotate).toBe(90);
    await pdfjsDoc.destroy();
  });

  it('crop-pdf: mutates CropBox on 20mb-scanned.pdf in place and opens in pdf.js', async () => {
    const f = loadCorpusFile('20mb-scanned.pdf');
    const res = await cropPdfPages(f, {
      targetScope: 'all',
      cropBox: { x: 20, y: 20, width: 400, height: 600 },
    });
    expect(res.pageCount).toBe(10);

    const pdfjsDoc = await openWithPdfJs(res.blob);
    expect(pdfjsDoc.numPages).toBe(10);
    const vp = (await pdfjsDoc.getPage(1)).getViewport({ scale: 1 });
    expect(Math.round(vp.width)).toBe(400);
    expect(Math.round(vp.height)).toBe(600);
    await pdfjsDoc.destroy();
  });

  it('resize-pdf: mutates 100p-text.pdf to Letter in place and opens in pdf.js', async () => {
    const f = loadCorpusFile('100p-text.pdf');
    const res = await resizePdfPages(f, { targetPreset: 'Letter', orientation: 'portrait', mode: 'contain' });
    expect(res.pageCount).toBe(100);

    const pdfjsDoc = await openWithPdfJs(res.blob);
    expect(pdfjsDoc.numPages).toBe(100);
    const vp = (await pdfjsDoc.getPage(1)).getViewport({ scale: 1 });
    expect(Math.round(vp.width)).toBe(612);
    expect(Math.round(vp.height)).toBe(792);
    await pdfjsDoc.destroy();
  });

  it('compress-pdf: structure mode on 50mb-image-heavy.pdf preserves all 20 pages and opens in pdf.js', async () => {
    const f = loadCorpusFile('50mb-image-heavy.pdf');
    const res = await compressPdf(f, { mode: 'structure' });

    const pdfjsDoc = await openWithPdfJs(res.blob);
    expect(pdfjsDoc.numPages).toBe(20);
    await pdfjsDoc.destroy();
  });

  it('add-page-numbers, add-watermark, and edit-pdf: process 100p-text.pdf and open in pdf.js', async () => {
    const f = loadCorpusFile('100p-text.pdf');

    const numbered = await addPageNumbers(f, { format: 'n-of-total', position: 'bottom-center' });
    expect(numbered.pageCount).toBe(100);
    const dNum = await openWithPdfJs(numbered.blob);
    expect(dNum.numPages).toBe(100);
    await dNum.destroy();

    const watermarked = await addWatermark(f, { watermarkText: 'DRAFT', opacity: 0.2 });
    expect(watermarked.pageCount).toBe(100);
    const dWm = await openWithPdfJs(watermarked.blob);
    expect(dWm.numPages).toBe(100);
    await dWm.destroy();

    const edited = await applyMultipleAnnotationsToPdf(f, [{ type: 'text', text: 'Reviewed', pageNumbers: [1, 100] }]);
    expect(edited.pageCount).toBe(100);
    const dEdit = await openWithPdfJs(edited.blob);
    expect(dEdit.numPages).toBe(100);
    await dEdit.destroy();
  });

  it('up-front error handling: rejects password-protected.pdf and corrupt.pdf cleanly', async () => {
    const valid = loadCorpusFile('100p-text.pdf');
    const encrypted = loadCorpusFile('password-protected.pdf');
    const corrupt = loadCorpusFile('corrupt.pdf');

    await expect(mergePdfDocuments([valid, encrypted])).rejects.toThrow(/password-protected/i);
    await expect(mergePdfDocuments([valid, corrupt])).rejects.toThrow(/corrupt/i);
    await expect(extractPages(encrypted, [1])).rejects.toThrow(/password-protected/i);
    await expect(rotatePdfPages(corrupt, { rotationAngle: 90 })).rejects.toThrow(/corrupt/i);
  });
});
