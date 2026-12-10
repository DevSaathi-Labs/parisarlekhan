/**
 * @fileoverview Deterministic test corpus generator for ParisarLekhan performance benchmarks.
 * Generates:
 *   1. 1mb-text.pdf        (~1.0 MB decimal, multi-page digital text)
 *   2. 20mb-scanned.pdf    (~20.0 MB decimal, image-only raster pages, no text stream)
 *   3. 100p-text.pdf       (100 pages of structured headings, lists, paragraphs, and tables)
 *   4. 50mb-image-heavy.pdf (~50.0 MB decimal / 47.7 MiB, under 50 MiB validator cap, mixed text + large images)
 *   5. password-protected.pdf (valid encrypted PDF header/trailer triggering PasswordException)
 *   6. corrupt.pdf         (valid %PDF-1.4 magic bytes + corrupt body/xref)
 *   7. sample.png          (for jpg-to-pdf / scan-to-pdf)
 *   8. sample.html         (for html-to-pdf)
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const CORPUS_DIR = path.resolve(process.cwd(), 'benchmarks', 'corpus');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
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

/**
 * Creates a valid PNG with pseudo-random noisy scanlines so DEFLATE doesn't shrink it too much,
 * allowing deterministic target byte sizes for scanned/image-heavy PDFs.
 */
function createNoisyPng(width, height, seed = 1) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = 1 + width * 3;
  const raw = Buffer.alloc(stride * height);
  let s = seed >>> 0;
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < width; x++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const idx = rowStart + 1 + x * 3;
      raw[idx] = (s >>> 16) & 0xff;
      raw[idx + 1] = (s >>> 8) & 0xff;
      raw[idx + 2] = s & 0xff;
    }
  }

  const compressed = zlib.deflateSync(raw, { level: 1 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

async function generate1MbTextPdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const lineText =
    'ParisarLekhan benchmark text line: client-side PDF processing performance measurement corpus with dense digital text. ';
  let pageIndex = 0;

  // Build ~20-30 pages with dense text layers until serialized size >= 1,000,000 bytes
  while (true) {
    pageIndex++;
    const page = doc.addPage([595.28, 841.89]);
    page.drawText(`Section ${pageIndex}: Performance Audit Corpus`, {
      x: 40,
      y: 800,
      size: 14,
      font: bold,
      color: rgb(0.1, 0.1, 0.1),
    });

    for (let layer = 0; layer < 4; layer++) {
      let y = 775;
      for (let row = 0; row < 48; row++) {
        page.drawText(`${row + 1}. ${lineText}`, {
          x: 40,
          y,
          size: 9,
          font,
          color: rgb(0.15, 0.15, 0.15),
        });
        y -= 15;
      }
    }

    if (pageIndex >= 20 && pageIndex % 5 === 0) {
      const probe = await doc.save({ useObjectStreams: false });
      if (probe.byteLength >= 1_000_000) {
        return probe;
      }
    }
  }
}

async function generate100PageTextPdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  for (let p = 1; p <= 100; p++) {
    const page = doc.addPage([595.28, 841.89]);
    page.drawText(`Chapter ${p}: Document Layout & Table Benchmark`, {
      x: 50,
      y: 780,
      size: 18,
      font: bold,
    });
    page.drawText(
      'This paragraph contains digital selectable text for testing layout extraction, Word/PPTX/XLSX conversion, and page operations.',
      { x: 50, y: 745, size: 11, font, maxWidth: 495 }
    );
    page.drawText('- Bullet item one for semantic list detection', { x: 60, y: 700, size: 11, font });
    page.drawText('- Bullet item two for semantic list detection', { x: 60, y: 682, size: 11, font });

    // Simple 3-column table
    const tableRows = [
      ['Metric', 'Baseline', 'Unit'],
      ['Parse', String(p * 3), 'ms'],
      ['Process', String(p * 5), 'ms'],
    ];
    let y = 630;
    for (const r of tableRows) {
      page.drawText(r[0], { x: 60, y, size: 10, font });
      page.drawText(r[1], { x: 220, y, size: 10, font });
      page.drawText(r[2], { x: 360, y, size: 10, font });
      y -= 20;
    }
  }

  return doc.save();
}

async function generateImagePdf(targetBytes, pageCount, includeText) {
  const doc = await PDFDocument.create();
  const font = includeText ? await doc.embedFont(StandardFonts.Helvetica) : null;

  // Each 1000x800 noisy PNG at level 1 is ~2.4 MB; tune dimensions to hit targetBytes across pageCount
  const perPageTarget = Math.floor(targetBytes / pageCount);
  // Rough 3 bytes/pixel uncompressed, deflate level 1 on random data is ~1.0x
  const pixelsNeeded = Math.max(10_000, Math.floor(perPageTarget / 3));
  const width = Math.min(2000, Math.max(200, Math.round(Math.sqrt(pixelsNeeded * 1.25))));
  const height = Math.max(200, Math.round(pixelsNeeded / width));

  for (let i = 0; i < pageCount; i++) {
    const pngBuf = createNoisyPng(width, height, i + 101);
    const img = await doc.embedPng(pngBuf);
    const page = doc.addPage([595.28, 841.89]);
    page.drawImage(img, { x: 20, y: 120, width: 555, height: 600 });
    if (includeText && font) {
      page.drawText(`Image-heavy page ${i + 1} of ${pageCount}`, {
        x: 40,
        y: 780,
        size: 14,
        font,
      });
    }
  }

  return doc.save({ useObjectStreams: false });
}

function generatePasswordProtectedPdf() {
  // Minimal valid PDF 1.4 with /Encrypt dictionary (standard security handler)
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\n',
    '4 0 obj\n<< /Filter /Standard /V 2 /R 3 /Length 128 /P -4 /O <0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF> /U <0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF> >>\nendobj\n',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R /Encrypt 4 0 R /ID [<0123456789ABCDEF> <0123456789ABCDEF>] >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

function generateCorruptPdf() {
  return Buffer.from(
    '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 999 0 R >>\nendobj\nCORRUPT_STREAM_DATA_WITHOUT_XREF_OR_EOF\n',
    'utf8'
  );
}

async function main() {
  fs.mkdirSync(CORPUS_DIR, { recursive: true });

  console.log('Generating test corpus in', CORPUS_DIR);

  const text1Mb = await generate1MbTextPdf();
  fs.writeFileSync(path.join(CORPUS_DIR, '1mb-text.pdf'), text1Mb);
  console.log('1mb-text.pdf:', (text1Mb.byteLength / (1024 * 1024)).toFixed(2), 'MiB');

  const text100p = await generate100PageTextPdf();
  fs.writeFileSync(path.join(CORPUS_DIR, '100p-text.pdf'), text100p);
  console.log('100p-text.pdf:', (text100p.byteLength / (1024 * 1024)).toFixed(2), 'MiB');

  const scanned20Mb = await generateImagePdf(20_000_000, 10, false);
  fs.writeFileSync(path.join(CORPUS_DIR, '20mb-scanned.pdf'), scanned20Mb);
  console.log('20mb-scanned.pdf:', (scanned20Mb.byteLength / (1024 * 1024)).toFixed(2), 'MiB');

  // Keep just under 50 MiB (52,428,800 bytes) so file-validator accepts it (~48.5 MiB = ~50.8 MB decimal)
  const heavy50Mb = await generateImagePdf(50_000_000, 20, true);
  fs.writeFileSync(path.join(CORPUS_DIR, '50mb-image-heavy.pdf'), heavy50Mb);
  console.log('50mb-image-heavy.pdf:', (heavy50Mb.byteLength / (1024 * 1024)).toFixed(2), 'MiB', `(${heavy50Mb.byteLength} bytes)`);

  const protectedPdf = generatePasswordProtectedPdf();
  fs.writeFileSync(path.join(CORPUS_DIR, 'password-protected.pdf'), protectedPdf);
  console.log('password-protected.pdf:', protectedPdf.byteLength, 'bytes');

  const corruptPdf = generateCorruptPdf();
  fs.writeFileSync(path.join(CORPUS_DIR, 'corrupt.pdf'), corruptPdf);
  console.log('corrupt.pdf:', corruptPdf.byteLength, 'bytes');

  const samplePng = createNoisyPng(800, 600, 42);
  fs.writeFileSync(path.join(CORPUS_DIR, 'sample.png'), samplePng);
  console.log('sample.png:', samplePng.byteLength, 'bytes');

  const sampleHtml = `<h1>ParisarLekhan Benchmark</h1>\n<p>${'Sample paragraph content for HTML to PDF conversion benchmark. '.repeat(25)}</p>\n<ul><li>Item 1</li><li>Item 2</li></ul>`;
  fs.writeFileSync(path.join(CORPUS_DIR, 'sample.html'), sampleHtml);
  console.log('sample.html:', Buffer.byteLength(sampleHtml), 'bytes');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
