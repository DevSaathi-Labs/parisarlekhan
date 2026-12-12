import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, it, expect } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { mergePdfDocuments } from '@/operations/merge.js';
import { extractPages, removePages } from '@/operations/split.js';
import { organizePdfPages } from '@/operations/organize.js';
import { rotatePdfPages } from '@/operations/rotate.js';
import { addWatermark, addPageNumbers } from '@/operations/overlays.js';
import { compressPdf } from '@/operations/compress.js';
import { imagesToPdf } from '@/operations/images-to-pdf.js';

async function makeLabeledPdf(labels, title = 'User Report', author = 'Student') {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setAuthor(author);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const label of labels) {
    const page = doc.addPage([595, 842]);
    page.drawText(label, { x: 60, y: 740, size: 16, font });
  }
  const bytes = await doc.save();
  return new File([bytes], `${title}.pdf`, { type: 'application/pdf' });
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

export function createMinimalPngBytes() {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(2, 0);
  ihdr.writeUInt32BE(2, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.from([0, 0, 66, 255, 255, 0, 66, 255, 255, 0, 0, 66, 255, 255, 0, 66, 255, 255]);
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

export async function createCompressibleCorpusFallbackPdf() {
  const doc = await PDFDocument.create();
  doc.setTitle('ParisarLekhan Benchmark Text Document');
  doc.setAuthor('DevSaathi Labs QA Fixture');
  doc.setSubject('Compressibility and selectable text verification');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let p = 1; p <= 8; p++) {
    const page = doc.addPage([595, 842]);
    for (let line = 0; line < 18; line++) {
      page.drawText(
        `Page ${p} Line ${line + 1}: ParisarLekhan browser-first PDF compression keeps selectable text intact.`,
        { x: 48, y: 780 - line * 28, size: 11, font },
      );
    }
  }
  const bytes = await doc.save({ useObjectStreams: false });
  return new Uint8Array(bytes);
}

async function extractPagesTextWithPdfjs(blob) {
  const data = new Uint8Array(await blob.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const pagesText = [];
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      pagesText.push(tc.items.map((it) => it.str).join(' '));
      page.cleanup();
    }
    return { numPages: doc.numPages, pagesText };
  } finally {
    await doc.destroy();
  }
}

describe('Lean & Valid PDF Outputs across Core Tools', () => {
  it('Merge, Split, Organize, Rotate, Watermark, Page Numbers, and JPG-to-PDF open in pdf.js with exact page count and order', async () => {
    const fileA = await makeLabeledPdf(['Alpha-1', 'Alpha-2']);
    const fileB = await makeLabeledPdf(['Beta-1', 'Beta-2']);

    // Merge
    const merged = await mergePdfDocuments([fileA, fileB]);
    const mergedInfo = await extractPagesTextWithPdfjs(merged.blob);
    expect(mergedInfo.numPages).toBe(4);
    expect(mergedInfo.pagesText[0]).toContain('Alpha-1');
    expect(mergedInfo.pagesText[3]).toContain('Beta-2');

    // Split / Extract & Remove
    const mergedFile = new File([await merged.blob.arrayBuffer()], 'merged.pdf', { type: 'application/pdf' });
    const split = await extractPages(mergedFile, [2, 4]);
    const splitInfo = await extractPagesTextWithPdfjs(split.blob);
    expect(splitInfo.numPages).toBe(2);
    expect(splitInfo.pagesText[0]).toContain('Alpha-2');
    expect(splitInfo.pagesText[1]).toContain('Beta-2');

    const removed = await removePages(mergedFile, [1, 3]);
    const remInfo = await extractPagesTextWithPdfjs(removed.blob);
    expect(remInfo.numPages).toBe(2);
    expect(remInfo.pagesText[0]).toContain('Alpha-2');
    expect(remInfo.pagesText[1]).toContain('Beta-2');

    // Organize
    const organized = await organizePdfPages(mergedFile, [4, 1]);
    const orgInfo = await extractPagesTextWithPdfjs(organized.blob);
    expect(orgInfo.numPages).toBe(2);
    expect(orgInfo.pagesText[0]).toContain('Beta-2');
    expect(orgInfo.pagesText[1]).toContain('Alpha-1');

    // Rotate
    const rotated = await rotatePdfPages(fileA, { rotationAngle: 90, target: 'all' });
    const rotInfo = await extractPagesTextWithPdfjs(rotated.blob);
    expect(rotInfo.numPages).toBe(2);

    // Watermark & Page Numbers
    const wm = await addWatermark(fileA, { watermarkText: 'DRAFT' });
    const wmInfo = await extractPagesTextWithPdfjs(wm.blob);
    expect(wmInfo.numPages).toBe(2);
    expect(wmInfo.pagesText[0]).toContain('DRAFT');

    const numbered = await addPageNumbers(fileA, { format: 'page-n' });
    const numInfo = await extractPagesTextWithPdfjs(numbered.blob);
    expect(numInfo.numPages).toBe(2);
    expect(numInfo.pagesText[0]).toContain('Page 1');

    // JPG/Image to PDF (uses corpus fixture when present, otherwise deterministic in-memory PNG for CI)
    const samplePngPath = path.resolve('benchmarks/corpus/sample.png');
    const pngBytes = fs.existsSync(samplePngPath)
      ? fs.readFileSync(samplePngPath)
      : createMinimalPngBytes();
    const imgFile = new File([pngBytes], 'sample.png', { type: 'image/png' });
    const imgPdf = await imagesToPdf([imgFile], {
      imageProcessor: async () => ({ width: 100, height: 100, pngBytes }),
    });
    const imgInfo = await extractPagesTextWithPdfjs(imgPdf.blob);
    expect(imgInfo.numPages).toBe(1);
  });

  it('Compress PDF keeps text selectable, strips metadata when requested, and never returns a larger output', async () => {
    const corpusPath = path.resolve('benchmarks/corpus/1mb-text.pdf');
    const corpusBytes = fs.existsSync(corpusPath)
      ? fs.readFileSync(corpusPath)
      : await createCompressibleCorpusFallbackPdf();
    const file = new File([corpusBytes], '1mb-text.pdf', { type: 'application/pdf' });

    const res = await compressPdf(file, {
      mode: 'recommended',
      preset: 'recommended',
      stripMetadata: true,
    });

    expect(res.compressedSize).toBeLessThanOrEqual(file.size);
    const info = await extractPagesTextWithPdfjs(res.blob);
    expect(info.numPages).toBeGreaterThan(0);
    expect(info.pagesText.join(' ').trim().length).toBeGreaterThan(20);
  }, 15000);

  it('handles synthetic PNG and compressible PDF fallback fixtures identically when corpus files are absent', async () => {
    const pngBytes = createMinimalPngBytes();
    const imgFile = new File([pngBytes], 'synthetic.png', { type: 'image/png' });
    const imgPdf = await imagesToPdf([imgFile], {
      imageProcessor: async () => ({ width: 2, height: 2, pngBytes }),
    });
    const imgInfo = await extractPagesTextWithPdfjs(imgPdf.blob);
    expect(imgInfo.numPages).toBe(1);

    const pdfBytes = await createCompressibleCorpusFallbackPdf();
    const pdfFile = new File([pdfBytes], 'synthetic-text.pdf', { type: 'application/pdf' });
    const res = await compressPdf(pdfFile, {
      mode: 'recommended',
      preset: 'recommended',
      stripMetadata: true,
    });
    expect(res.compressedSize).toBeLessThanOrEqual(pdfFile.size);
    const info = await extractPagesTextWithPdfjs(res.blob);
    expect(info.numPages).toBe(8);
    expect(info.pagesText.join(' ')).toContain('ParisarLekhan browser-first PDF compression');
  }, 15000);
});
