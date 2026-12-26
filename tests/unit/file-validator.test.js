import { describe, it, expect } from 'vitest';
import { validateInputFile, validateBatchQueue, inspectPdfStructure } from '@/utils/file-validator.js';
import { LIMITS } from '@/config/limits.js';

describe('File Validation Foundation', () => {
  it('rejects invalid or null file objects', async () => {
    const result = await validateInputFile(null);
    expect(result.isValid).toBe(false);
    expect(result.code).toBe('ERR_INVALID_FILE_OBJECT');
  });

  it('rejects 0-byte empty files', async () => {
    const emptyFile = new File([''], 'empty.pdf', { type: 'application/pdf' });
    const result = await validateInputFile(emptyFile);
    expect(result.isValid).toBe(false);
    expect(result.code).toBe('ERR_EMPTY_FILE');
    expect(result.error).toContain('is empty (0 bytes)');
  });

  it('rejects unsupported file extensions', async () => {
    const txtFile = new File(['hello world'], 'document.txt', { type: 'text/plain' });
    const result = await validateInputFile(txtFile, ['.pdf']);
    expect(result.isValid).toBe(false);
    expect(result.code).toBe('ERR_UNSUPPORTED_EXTENSION');
  });

  it('rejects files exceeding MAX_FILE_SIZE_BYTES limit', async () => {
    const oversizedFile = new File(['x'], 'big.pdf', { type: 'application/pdf' });
    Object.defineProperty(oversizedFile, 'size', {
      value: LIMITS.MAX_FILE_SIZE_BYTES + 1024,
    });

    const result = await validateInputFile(oversizedFile, ['.pdf']);
    expect(result.isValid).toBe(false);
    expect(result.code).toBe('ERR_FILE_TOO_LARGE');
  });

  it('rejects files with .pdf extension but invalid header signature (magic bytes mismatch)', async () => {
    const fakePdf = new File(['NOT_A_REAL_PDF_HEADER_DATA'], 'fake.pdf', { type: 'application/pdf' });
    const result = await validateInputFile(fakePdf, ['.pdf']);
    expect(result.isValid).toBe(false);
    expect(result.code).toBe('ERR_INVALID_SIGNATURE');
  });

  it('accepts valid PDF with %PDF magic bytes', async () => {
    const validHeader = '%PDF-1.7 mock content';
    const validFile = new File([validHeader], 'sample.pdf', { type: 'application/pdf' });
    const result = await validateInputFile(validFile, ['.pdf']);
    expect(result.isValid).toBe(true);
    expect(result.error).toBeNull();
  });
});

describe('Batch Queue Validation', () => {
  it('enforces single document constraint when allowMultiple is false', async () => {
    const file1 = new File(['%PDF-1'], 'doc1.pdf', { type: 'application/pdf' });
    const file2 = new File(['%PDF-2'], 'doc2.pdf', { type: 'application/pdf' });

    const { validFiles, rejected } = await validateBatchQueue([], [file1, file2], {
      allowMultiple: false,
    });

    expect(validFiles.length).toBe(0);
    expect(rejected.length).toBe(1);
    expect(rejected[0].reason).toContain('only supports a single document');
  });

  it('detects and rejects duplicate files based on name, size, and timestamp', async () => {
    const timestamp = Date.now();
    const file1 = new File(['%PDF-1.7'], 'doc1.pdf', { type: 'application/pdf', lastModified: timestamp });
    const fileDuplicate = new File(['%PDF-1.7'], 'doc1.pdf', { type: 'application/pdf', lastModified: timestamp });

    const { validFiles, rejected } = await validateBatchQueue([file1], [fileDuplicate], {
      allowMultiple: true,
      maxFileCount: 5,
    });

    expect(validFiles.length).toBe(0);
    expect(rejected.length).toBe(1);
    expect(rejected[0].reason).toContain('Duplicate file');
  });

  it('enforces maximum file count in batch operations', async () => {
    const file1 = new File(['%PDF-1'], 'f1.pdf', { type: 'application/pdf' });
    const file2 = new File(['%PDF-2'], 'f2.pdf', { type: 'application/pdf' });
    const file3 = new File(['%PDF-3'], 'f3.pdf', { type: 'application/pdf' });

    const { validFiles, rejected } = await validateBatchQueue([file1, file2], [file3], {
      allowMultiple: true,
      maxFileCount: 2,
    });

    expect(validFiles.length).toBe(0);
    expect(rejected.length).toBe(1);
    expect(rejected[0].reason).toContain('Exceeds the limit of 2 file(s)');
  });

  it('enforces combined total batch byte limit', async () => {
    const file1 = new File(['%PDF-1'], 'doc1.pdf', { type: 'application/pdf' });
    Object.defineProperty(file1, 'size', { value: LIMITS.MAX_TOTAL_BATCH_BYTES - 10 * 1024 * 1024 });

    const file2 = new File(['%PDF-2'], 'doc2.pdf', { type: 'application/pdf' });
    Object.defineProperty(file2, 'size', { value: 20 * 1024 * 1024 }); // Total > 300 MB batch limit

    const { validFiles, rejected } = await validateBatchQueue([file1], [file2], {
      allowMultiple: true,
      maxFileCount: 10,
    });

    expect(validFiles.length).toBe(0);
    expect(rejected.length).toBe(1);
    expect(rejected[0].reason).toContain('exceeds the total combined batch limit');
  });
});

describe('PDF Structure Inspection & Edge Cases', () => {
  it('detects corrupt/damaged PDF documents gracefully', async () => {
    const mockPdfjsCorrupt = {
      getDocument: () => ({
        promise: Promise.reject(new Error('Invalid XRef stream')),
        destroy: () => Promise.resolve(),
      }),
    };

    const buffer = new ArrayBuffer(16);
    const result = await inspectPdfStructure(buffer, mockPdfjsCorrupt);
    expect(result.isValid).toBe(false);
    expect(result.code).toBe('ERR_CORRUPT_PDF');
    expect(result.error).toContain('structure is damaged or corrupt');
  });

  it('detects password-protected PDF documents and reports actionable error', async () => {
    const mockPdfjsPassword = {
      getDocument: () => ({
        promise: Promise.reject(new Error('PASSWORD_PROTECTED')),
        destroy: () => Promise.resolve(),
      }),
    };

    const buffer = new ArrayBuffer(16);
    const result = await inspectPdfStructure(buffer, mockPdfjsPassword);
    expect(result.isValid).toBe(false);
    expect(result.isEncrypted).toBe(true);
    expect(result.code).toBe('ERR_PASSWORD_PROTECTED');
    expect(result.error).toContain('password-protected');
  });

  it('enforces page count limit on valid documents', async () => {
    const mockPdfjsLargePages = {
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: LIMITS.MAX_PAGE_COUNT + 10,
          destroy: () => Promise.resolve(),
        }),
        destroy: () => Promise.resolve(),
      }),
    };

    const buffer = new ArrayBuffer(16);
    const result = await inspectPdfStructure(buffer, mockPdfjsLargePages);
    expect(result.isValid).toBe(false);
    expect(result.code).toBe('ERR_PAGE_LIMIT_EXCEEDED');
    expect(result.error).toContain(`exceeding the platform limit of ${LIMITS.MAX_PAGE_COUNT} pages`);
  });

  it('successfully accepts valid parsed PDF document under page limit', async () => {
    const mockDoc = {
      numPages: 12,
      destroy: () => Promise.resolve(),
    };
    const mockPdfjsValid = {
      getDocument: () => ({
        promise: Promise.resolve(mockDoc),
        destroy: () => Promise.resolve(),
      }),
    };

    const buffer = new ArrayBuffer(16);
    const result = await inspectPdfStructure(buffer, mockPdfjsValid);
    expect(result.isValid).toBe(true);
    expect(result.pageCount).toBe(12);
    expect(result.error).toBeNull();
  });
});
