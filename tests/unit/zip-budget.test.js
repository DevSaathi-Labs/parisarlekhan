import { describe, it, expect, vi } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { MAX_ZIP_INPUT_BYTES, LIMITS } from '@/config/limits.js';
import {
  measureZipPayloadBytes,
  measureZipPayloadBytesAsync,
  createBudgetedZip,
} from '@/utils/zip-budget.js';
import { ErrorCategory } from '@/utils/error-model.js';
import { splitIntoGroups } from '@/operations/split.js';
import { buildDocxPackage } from '@/operations/office/docx-builder.js';
import { buildPptxPackage } from '@/operations/office/pptx-builder.js';
import { buildXlsxPackage } from '@/operations/office/xlsx-builder.js';

/**
 * Lightweight mock Zip constructor so 100 MiB boundary tests run instantaneously without allocating 100 MB RAM.
 */
function createMockZipClass({ outputSize = 1024 } = {}) {
  return class MockZip {
    constructor() {
      this.files = {};
      this.fileSpy = vi.fn((name, data) => {
        this.files[name] = { dir: false, name, _data: data };
      });
      this.generateSpy = vi.fn(async () => {
        const fakeBlob = new Blob(['ok']);
        Object.defineProperty(fakeBlob, 'size', { value: outputSize });
        return fakeBlob;
      });
    }

    file(name, data) {
      this.fileSpy(name, data);
    }

    async generateAsync(opts) {
      return this.generateSpy(opts);
    }
  };
}

describe('ZIP Packaging Budget — Constant & Payload Size Accounting', () => {
  it('defines MAX_ZIP_INPUT_BYTES as exact 100 MiB (100 * 1024 * 1024)', () => {
    expect(MAX_ZIP_INPUT_BYTES).toBe(100 * 1024 * 1024);
    expect(LIMITS.MAX_ZIP_INPUT_BYTES).toBe(MAX_ZIP_INPUT_BYTES);
  });

  it('measures UTF-8 strings by encoded byte length rather than string.length', () => {
    // ASCII: 5 chars === 5 bytes
    expect(measureZipPayloadBytes('hello')).toBe(5);
    // Devanagari & Emoji: UTF-8 byte length exceeds UTF-16 .length
    const unicodeText = 'नमस्ते 🚀';
    const expectedBytes = new TextEncoder().encode(unicodeText).byteLength;
    expect(expectedBytes).toBeGreaterThan(unicodeText.length);
    expect(measureZipPayloadBytes(unicodeText)).toBe(expectedBytes);
  });

  it('measures File and Blob sizes directly via .size without calling arrayBuffer()', () => {
    const mockArrayBuffer = vi.fn(() => {
      throw new Error('Should not allocate ArrayBuffer copy just to measure Blob size');
    });
    const fakeBlob = { size: 42 * 1024 * 1024, arrayBuffer: mockArrayBuffer };

    expect(measureZipPayloadBytes(fakeBlob)).toBe(42 * 1024 * 1024);
    expect(mockArrayBuffer).not.toHaveBeenCalled();

    const realFile = new File(['abc'], 'sample.txt', { type: 'text/plain' });
    expect(measureZipPayloadBytes(realFile)).toBe(3);
  });

  it('measures ArrayBuffer, TypedArray, and DataView via byteLength', () => {
    const ab = new ArrayBuffer(16);
    const u8 = new Uint8Array(10);
    const i32 = new Int32Array(4); // 16 bytes
    const dv = new DataView(ab, 4, 8); // 8 bytes

    expect(measureZipPayloadBytes(ab)).toBe(16);
    expect(measureZipPayloadBytes(u8)).toBe(10);
    expect(measureZipPayloadBytes(i32)).toBe(16);
    expect(measureZipPayloadBytes(dv)).toBe(8);
  });

  it('resolves Promise payloads safely via measureZipPayloadBytesAsync and rejects unsupported types', async () => {
    const res = await measureZipPayloadBytesAsync(Promise.resolve(new Uint8Array(12)));
    expect(res.byteLength).toBe(12);

    expect(() => measureZipPayloadBytes(null)).toThrow(/empty or missing/i);
    expect(() => measureZipPayloadBytes(undefined)).toThrow(/empty or missing/i);
    expect(() => measureZipPayloadBytes({ arbitrary: 'object' })).toThrow(/Unsupported data type/i);
    expect(() => measureZipPayloadBytes(12345)).toThrow(/Unsupported data type/i);
  });
});

describe('ZIP Packaging Budget — Cumulative Limit Enforcement & Isolation', () => {
  it('generates a valid empty archive when 0 entries are added', async () => {
    const archive = createBudgetedZip({ context: 'test-empty' });
    const blob = await archive.generate({ type: 'blob' });
    expect(blob).toBeInstanceOf(Blob);

    const unzipped = await JSZip.loadAsync(await blob.arrayBuffer());
    expect(Object.keys(unzipped.files).length).toBe(0);
  });

  it('accepts single and multiple entries whose sum stays below the 100 MiB limit', async () => {
    const MockZip = createMockZipClass();
    const archive = createBudgetedZip({ ZipClass: MockZip, context: 'test-below' });

    archive.addEntry('part1.bin', { size: 30 * 1024 * 1024, arrayBuffer: vi.fn() });
    archive.addEntry('part2.bin', { size: 40 * 1024 * 1024, arrayBuffer: vi.fn() });

    expect(archive.getStats().cumulativeInputBytes).toBe(70 * 1024 * 1024);
    const output = await archive.generate({ type: 'blob' });
    expect(output).toBeInstanceOf(Blob);
  });

  it('accepts entries totaling exactly 100 MiB (boundary condition)', async () => {
    const MockZip = createMockZipClass({ outputSize: MAX_ZIP_INPUT_BYTES });
    const archive = createBudgetedZip({ ZipClass: MockZip, context: 'test-exact' });

    archive.addEntry('half1.bin', { size: 50 * 1024 * 1024, arrayBuffer: vi.fn() });
    archive.addEntry('half2.bin', { size: 50 * 1024 * 1024, arrayBuffer: vi.fn() });

    expect(archive.getStats().cumulativeInputBytes).toBe(MAX_ZIP_INPUT_BYTES);
    await expect(archive.generate({ type: 'blob' })).resolves.toBeInstanceOf(Blob);
  });

  it('rejects entries that push cumulative input 1 byte over 100 MiB before calling zip.file', () => {
    const MockZip = createMockZipClass();
    const archive = createBudgetedZip({ ZipClass: MockZip, context: 'test-over-by-1' });

    archive.addEntry('base.bin', { size: MAX_ZIP_INPUT_BYTES, arrayBuffer: vi.fn() });

    let caught;
    try {
      archive.addEntry('overflow.txt', 'a'); // +1 byte
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeDefined();
    expect(caught.category).toBe(ErrorCategory.VALIDATION);
    expect(caught.diagnosticCode).toBe('ERR_ZIP_BUDGET_EXCEEDED');
    expect(caught.userMessage).toContain('100 MB combined packaging limit');
    // Must not leave cumulative counter corrupted
    expect(archive.getStats().cumulativeInputBytes).toBe(MAX_ZIP_INPUT_BYTES);
  });

  it('rejects a single oversized entry (> 100 MiB) immediately without adding it', () => {
    const MockZip = createMockZipClass();
    const archive = createBudgetedZip({ ZipClass: MockZip, context: 'test-single-over' });

    expect(() =>
      archive.addEntry('huge.bin', { size: MAX_ZIP_INPUT_BYTES + 1, arrayBuffer: vi.fn() })
    ).toThrow(/100 MB combined packaging limit/i);

    expect(archive.getStats().entryCount).toBe(0);
    expect(archive.getStats().cumulativeInputBytes).toBe(0);
  });

  it('enforces secondary post-generation output-size guard if generated archive exceeds limit', async () => {
    const MockZip = createMockZipClass({ outputSize: MAX_ZIP_INPUT_BYTES + 2 * 1024 * 1024 });
    const archive = createBudgetedZip({ ZipClass: MockZip, context: 'test-output-guard' });

    archive.addEntry('small.txt', 'hello');
    await expect(archive.generate({ type: 'blob' })).rejects.toThrow(/100 MB combined packaging limit/i);
  });

  it('isolates counters across failed builds and multiple independent ZIP builds', async () => {
    const MockZip = createMockZipClass();

    const failedArchive = createBudgetedZip({ ZipClass: MockZip, context: 'failed-build' });
    failedArchive.addEntry('big.bin', { size: 80 * 1024 * 1024, arrayBuffer: vi.fn() });
    expect(() =>
      failedArchive.addEntry('too-much.bin', { size: 25 * 1024 * 1024, arrayBuffer: vi.fn() })
    ).toThrow(/100 MB combined packaging limit/i);

    // Subsequent new build must start completely clean at 0 bytes
    const freshArchive1 = createBudgetedZip({ ZipClass: MockZip, context: 'fresh-1' });
    const freshArchive2 = createBudgetedZip({ ZipClass: MockZip, context: 'fresh-2' });

    freshArchive1.addEntry('a.bin', { size: 60 * 1024 * 1024, arrayBuffer: vi.fn() });
    freshArchive2.addEntry('b.bin', { size: 60 * 1024 * 1024, arrayBuffer: vi.fn() });

    expect(freshArchive1.getStats().cumulativeInputBytes).toBe(60 * 1024 * 1024);
    expect(freshArchive2.getStats().cumulativeInputBytes).toBe(60 * 1024 * 1024);
    await expect(freshArchive1.generate({ type: 'blob' })).resolves.toBeInstanceOf(Blob);
    await expect(freshArchive2.generate({ type: 'blob' })).resolves.toBeInstanceOf(Blob);
  });
});

describe('ZIP Packaging Budget — End-to-End Compatibility with Existing Outputs', () => {
  it('keeps splitIntoGroups and Office OpenXML packages valid and openable via JSZip', async () => {
    // 1. Split PDF into ZIP groups
    const doc = await PDFDocument.create();
    doc.addPage([300, 400]);
    doc.addPage([300, 400]);
    const pdfFile = new File([await doc.save()], 'notes.pdf', { type: 'application/pdf' });

    const splitOut = await splitIntoGroups(pdfFile, [
      { label: 'G1', pageNumbers: [1] },
      { label: 'G2', pageNumbers: [2] },
    ]);
    const splitZip = await JSZip.loadAsync(await splitOut.zipBlob.arrayBuffer());
    expect(splitZip.file('notes_part_1.pdf')).not.toBeNull();
    expect(splitZip.file('notes_part_2.pdf')).not.toBeNull();

    // 2. DOCX, PPTX, XLSX OpenXML packages
    const pages = [{ pageNumber: 1, blocks: [{ type: 'heading', level: 1, text: 'Title' }] }];
    const docxZip = await JSZip.loadAsync(await (await buildDocxPackage(pages)).arrayBuffer());
    expect(docxZip.file('word/document.xml')).not.toBeNull();

    const pptxZip = await JSZip.loadAsync(await (await buildPptxPackage(pages)).arrayBuffer());
    expect(pptxZip.file('ppt/slides/slide1.xml')).not.toBeNull();

    const xlsxZip = await JSZip.loadAsync(
      await (await buildXlsxPackage([{ name: 'Sheet1', rows: [['A', 1]] }])).arrayBuffer()
    );
    expect(xlsxZip.file('xl/worksheets/sheet1.xml')).not.toBeNull();
  });
});
