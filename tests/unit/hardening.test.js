import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { zipSync, strToU8 } from 'fflate';
import { validateInputFile, estimatePdfPageCount } from '@/utils/file-validator.js';
import { evaluateMemoryGuard } from '@/utils/memory-guard.js';
import { createWorkerPool } from '@/workers/worker-pool.js';
import { verifyPdfOutput, verifyOfficeZipOutput } from '@/utils/output-verifier.js';

describe('Input Validation & Precheck Hardening', () => {
  it('rejects incompatible MIME types and invalid %PDF- magic bytes', async () => {
    const badMimeFile = new File(['%PDF-1.4\n'], 'doc.pdf', { type: 'text/plain' });
    const mimeRes = await validateInputFile(badMimeFile, ['.pdf']);
    expect(mimeRes.isValid).toBe(false);
    expect(mimeRes.code).toBe('ERR_MIME_MISMATCH');

    const badMagicFile = new File(['NOT_A_PDF'], 'fake.pdf', { type: 'application/pdf' });
    const magicRes = await validateInputFile(badMagicFile, ['.pdf']);
    expect(magicRes.isValid).toBe(false);
    expect(magicRes.code).toBe('ERR_INVALID_SIGNATURE');
  });

  it('estimates page count and detects /Encrypt up front', async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    doc.addPage();
    doc.addPage();
    const bytes = await doc.save({ useObjectStreams: false });
    const pdfFile = new File([bytes], 'three.pdf', { type: 'application/pdf' });

    const est = await estimatePdfPageCount(pdfFile);
    expect(est.estimatedPages).toBeGreaterThanOrEqual(3);
    expect(est.isEncrypted).toBe(false);
    expect(est.hasEof).toBe(true);

    const encFile = new File(['%PDF-1.4\n<< /Encrypt 1 0 R >>\n%%EOF'], 'locked.pdf', {
      type: 'application/pdf',
    });
    const encEst = await estimatePdfPageCount(encFile);
    expect(encEst.isEncrypted).toBe(true);
  });
});

describe('Memory Guard', () => {
  it('switches to lowMemoryMode when estimated peak exceeds deviceMemory budget', () => {
    const hugeFakeFile = { size: 200 * 1024 * 1024 }; // 200 MB * factor 8 = 1600 MB > max 1024 MB budget
    const mem = evaluateMemoryGuard([hugeFakeFile], 'pdf-to-jpg');
    expect(mem.lowMemoryMode).toBe(true);
    expect(mem.warning).toContain('low-memory sequential mode');

    const smallFile = { size: 1024 * 1024 };
    const okMem = evaluateMemoryGuard([smallFile], 'merge-pdf');
    expect(okMem.lowMemoryMode).toBe(false);
    expect(okMem.warning).toBeNull();
  });
});

describe('Worker Pool Timeout & Crash Retry', () => {
  it('times out a hung worker task and terminates the worker', async () => {
    let terminated = false;
    const pool = createWorkerPool(
      () => ({
        postMessage: () => {},
        terminate: () => {
          terminated = true;
        },
        onmessage: null,
        onerror: null,
      }),
      { maxSize: 1, name: 'timeout-test' }
    );

    await expect(pool.run('hang-op', {}, { timeoutMs: 40 })).rejects.toMatchObject({
      diagnosticCode: 'ERR_WORKER_TIMEOUT',
    });
    expect(terminated).toBe(true);
  });

  it('retries once automatically when a worker crashes and succeeds on the second attempt', async () => {
    let spawnCount = 0;
    const pool = createWorkerPool(
      () => {
        spawnCount += 1;
        const attempt = spawnCount;
        const worker = {
          onmessage: null,
          onerror: null,
          terminate: () => {},
          postMessage: ({ id }) => {
            setTimeout(() => {
              if (attempt === 1) {
                worker.onerror?.({ message: 'Simulated worker crash' });
              } else {
                worker.onmessage?.({ data: { id, type: 'result', data: { ok: true } } });
              }
            }, 5);
          },
        };
        return worker;
      },
      { maxSize: 1, name: 'retry-test' }
    );

    const res = await pool.run('flaky-op', { hello: 'world' }, { retries: 1 });
    expect(res).toEqual({ ok: true });
    expect(spawnCount).toBe(2);
  });
});

describe('Output Verification (PDF & Office ZIP)', () => {
  it('verifies valid PDF output via pdf.js and rejects empty/wrong page counts', async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    doc.addPage();
    const bytes = await doc.save({ useObjectStreams: false });
    const blob = new Blob([bytes], { type: 'application/pdf' });

    const verified = await verifyPdfOutput(blob, { expectedExactPages: 2 });
    expect(verified.valid).toBe(true);
    expect(verified.pageCount).toBe(2);

    await expect(verifyPdfOutput(blob, { expectedExactPages: 5 })).rejects.toMatchObject({
      diagnosticCode: 'ERR_OUTPUT_PAGE_COUNT',
    });
  });

  it('validates Office ZIP structure (docx/pptx/xlsx) and rejects corrupt archives', async () => {
    const validDocxBytes = zipSync({
      '[Content_Types].xml': strToU8('<Types/>'),
      '_rels/.rels': strToU8('<Relationships/>'),
      'word/document.xml': strToU8('<w:document/>'),
    });
    const validBlob = new Blob([validDocxBytes]);
    const res = await verifyOfficeZipOutput(validBlob, 'docx');
    expect(res.valid).toBe(true);
    expect(res.entryCount).toBe(3);

    const brokenDocxBytes = zipSync({
      '[Content_Types].xml': strToU8('<Types/>'),
    });
    await expect(verifyOfficeZipOutput(new Blob([brokenDocxBytes]), 'docx')).rejects.toMatchObject({
      diagnosticCode: 'ERR_OUTPUT_ZIP_INVALID',
    });
  });
});
