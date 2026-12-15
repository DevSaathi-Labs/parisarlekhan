import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { mergePdfDocuments } from '@/operations/merge.js';
import { rotatePdfPages } from '@/operations/rotate.js';
import { extractPages } from '@/operations/split.js';
import { compressPdf } from '@/operations/compress.js';
import { convertHtmlToPdf } from '@/operations/html-to-pdf.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import { triggerBlobDownload } from '@/utils/download-helper.js';

async function makeTestPdfFile(name, pageCount = 1) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i += 1) {
    const page = doc.addPage([595, 842]);
    page.drawText(`${name} — Page ${i + 1}`, { x: 40, y: 780, size: 14 });
  }
  const bytes = await doc.save();
  return new File([bytes], name, { type: 'application/pdf' });
}

describe('Phase 9 — Repeated-Use Reliability, Cancellation, Retry & Download Cleanup', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    while (concurrencyGuard.isBusy()) {
      concurrencyGuard.release('test-cleanup');
    }
  });

  it('completes 10 consecutive jobs on the same and different files with valid PDF outputs and zero lock leaks', async () => {
    const fileA = await makeTestPdfFile('doc-a.pdf', 2);
    const fileB = await makeTestPdfFile('doc-b.pdf', 3);

    for (let i = 0; i < 10; i += 1) {
      concurrencyGuard.acquire(`job-${i}`);
      try {
        let out;
        if (i % 4 === 0) {
          out = await mergePdfDocuments([fileA, fileB]);
          expect(out.pageCount).toBe(5);
        } else if (i % 4 === 1) {
          out = await rotatePdfPages(fileA, { rotationAngle: 90, target: 'all' });
          expect(out.pageCount).toBe(2);
        } else if (i % 4 === 2) {
          out = await extractPages(fileB, [1, 3]);
          expect(out.pageCount).toBe(2);
        } else {
          out = await convertHtmlToPdf(`<h1>Job ${i}</h1><p>Repeated run</p>`);
          expect(out.pageCount).toBeGreaterThanOrEqual(1);
        }
        expect(out.blob).toBeInstanceOf(Blob);
        expect(out.blob.size).toBeGreaterThan(0);

        const reopened = await PDFDocument.load(new Uint8Array(await out.blob.arrayBuffer()));
        expect(reopened.getPageCount()).toBe(out.pageCount);
      } finally {
        concurrencyGuard.release(`job-${i}`);
      }
      expect(concurrencyGuard.isBusy()).toBe(false);
    }
  });

  it('supports cancellation via AbortSignal and recovers cleanly on subsequent retry', async () => {
    const file = await makeTestPdfFile('cancel-test.pdf', 2);
    const controller = new AbortController();
    controller.abort();

    await expect(rotatePdfPages(file, { rotationAngle: 90, signal: controller.signal })).rejects.toThrow(/cancel/i);
    expect(concurrencyGuard.isBusy()).toBe(false);

    // Retry with valid file & fresh signal succeeds
    const retried = await rotatePdfPages(file, { rotationAngle: 90 });
    expect(retried.pageCount).toBe(2);
    expect(retried.blob.size).toBeGreaterThan(0);
  });

  it('handles a corrupt-file processing error cleanly and succeeds on retry with valid input', async () => {
    const corrupt = new File([new TextEncoder().encode('not-a-pdf')], 'corrupt.pdf', {
      type: 'application/pdf',
    });
    const valid = await makeTestPdfFile('valid.pdf', 1);

    await expect(compressPdf(corrupt, { mode: 'structure' })).rejects.toThrow();
    expect(concurrencyGuard.isBusy()).toBe(false);

    const ok = await compressPdf(valid, { mode: 'structure' });
    expect(ok.blob.size).toBeGreaterThan(0);
  });

  it('validates output blobs in triggerBlobDownload and revokes Object URLs after download grace window', () => {
    expect(() => triggerBlobDownload(new Blob([]), 'empty.pdf')).toThrow(/empty/i);

    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-1');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const fakeLink = {
      href: '',
      download: '',
      style: {},
      parentNode: { removeChild: vi.fn() },
      click: vi.fn(),
    };
    const origDoc = globalThis.document;
    globalThis.document = {
      createElement: () => fakeLink,
      body: { appendChild: vi.fn(), removeChild: vi.fn() },
    };

    try {
      triggerBlobDownload(new Blob(['%PDF-1.4'], { type: 'application/pdf' }), 'report.pdf');
      expect(fakeLink.click).toHaveBeenCalledTimes(1);
      expect(fakeLink.download).toBe('report.pdf');
      expect(revokeUrlSpy).not.toHaveBeenCalled();

      vi.advanceTimersByTime(2000);
      expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-1');
    } finally {
      globalThis.document = origDoc;
      createUrlSpy.mockRestore();
      revokeUrlSpy.mockRestore();
    }
  });
});
