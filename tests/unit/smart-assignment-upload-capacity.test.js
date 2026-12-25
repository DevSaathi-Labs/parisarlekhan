import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  ASSIGNMENT_LIMITS,
  calculateAssignmentCapacity,
  compileAssignment,
  formatDecimalMb,
  validateAndBuildAssignmentFiles,
} from '@/operations/smart-assignment.js';

function makeFakeSizedPdf(name, sizeBytes) {
  const header = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]); // %PDF-1.7
  const file = new File([header], name, { type: 'application/pdf', lastModified: 1700000000000 });
  Object.defineProperty(file, 'size', { value: sizeBytes });
  return file;
}

describe('Smart Assignment Upload Capacity & Validation', () => {
  it('defines exact decimal MB limits (250 MB file, 500 MB total, 20 files)', () => {
    expect(ASSIGNMENT_LIMITS.MAX_FILE_SIZE_BYTES).toBe(250 * 1_000_000);
    expect(ASSIGNMENT_LIMITS.MAX_TOTAL_SIZE_BYTES).toBe(500 * 1_000_000);
    expect(ASSIGNMENT_LIMITS.MAX_FILE_COUNT).toBe(20);
    expect(formatDecimalMb(175 * 1_000_000)).toBe('175 MB');
  });

  it('rejects 0-byte files and accepts valid files below 250 MB', async () => {
    const empty = new File([], 'empty.pdf', { type: 'application/pdf' });
    const valid = makeFakeSizedPdf('valid.pdf', 10 * 1_000_000);
    const { validItems, rejections } = await validateAndBuildAssignmentFiles([empty, valid], []);
    expect(validItems).toHaveLength(1);
    expect(validItems[0].name).toBe('valid.pdf');
    expect(rejections).toHaveLength(1);
    expect(rejections[0].reason).toContain('0 bytes');
  });

  it('accepts a file at exactly 250 MB and rejects a file above 250 MB', async () => {
    const exact = makeFakeSizedPdf('exact-250.pdf', 250 * 1_000_000);
    const over = makeFakeSizedPdf('over-250.pdf', 250 * 1_000_000 + 1);
    const { validItems, rejections } = await validateAndBuildAssignmentFiles([exact, over], []);
    expect(validItems).toHaveLength(1);
    expect(validItems[0].name).toBe('exact-250.pdf');
    expect(rejections).toHaveLength(1);
    expect(rejections[0].name).toBe('over-250.pdf');
    expect(rejections[0].reason).toContain('250 MB');
  });

  it('accepts combined files up to exactly 500 MB and rejects additions above 500 MB', async () => {
    const f1 = makeFakeSizedPdf('part1.pdf', 250 * 1_000_000);
    const f2 = makeFakeSizedPdf('part2.pdf', 250 * 1_000_000);
    const f3 = makeFakeSizedPdf('part3.pdf', 1024);
    const { validItems, rejections } = await validateAndBuildAssignmentFiles([f1, f2, f3], []);
    expect(validItems).toHaveLength(2);
    expect(rejections).toHaveLength(1);
    expect(rejections[0].reason).toContain('500 MB');

    const cap = calculateAssignmentCapacity(validItems);
    expect(cap.totalBytes).toBe(500 * 1_000_000);
    expect(cap.remainingBytes).toBe(0);
  });

  it('accepts exactly 20 files and rejects the 21st file', async () => {
    const files = Array.from({ length: 21 }, (_, idx) =>
      makeFakeSizedPdf(`doc-${idx + 1}.pdf`, 1_000_000),
    );
    const { validItems, rejections } = await validateAndBuildAssignmentFiles(files, []);
    expect(validItems).toHaveLength(20);
    expect(rejections).toHaveLength(1);
    expect(rejections[0].name).toBe('doc-21.pdf');
    expect(rejections[0].reason).toContain('20 files maximum');
  });

  it('rejects unsupported extensions and misleading extensions with wrong magic bytes', async () => {
    const txt = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    const fakePdf = new File(['not a pdf'], 'disguised.pdf', { type: 'application/pdf' });
    const { validItems, rejections } = await validateAndBuildAssignmentFiles([txt, fakePdf], []);
    expect(validItems).toHaveLength(0);
    expect(rejections).toHaveLength(2);
  });

  it('recalculates remaining file and MB capacity when a file is removed', () => {
    const items = [
      { id: '1', name: 'a.pdf', size: 120 * 1_000_000 },
      { id: '2', name: 'b.pdf', size: 55 * 1_000_000 },
    ];
    const capBefore = calculateAssignmentCapacity(items);
    expect(capBefore).toEqual({
      fileCount: 2,
      totalBytes: 175 * 1_000_000,
      remainingFiles: 18,
      remainingBytes: 325 * 1_000_000,
    });
    const capAfter = calculateAssignmentCapacity(items.slice(0, 1));
    expect(capAfter).toEqual({
      fileCount: 1,
      totalBytes: 120 * 1_000_000,
      remainingFiles: 19,
      remainingBytes: 380 * 1_000_000,
    });
  });

  it('aborts compileAssignment cleanly when AbortSignal is triggered', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([400, 600]);
    const pdfBytes = await doc.save();
    const pdfFile = new File([pdfBytes], 'sample.pdf', { type: 'application/pdf' });
    const controller = new AbortController();
    controller.abort();

    await expect(
      compileAssignment(
        [
          {
            id: 'p1',
            sourceItemId: 's1',
            sourceFile: pdfFile,
            sourceType: 'pdf',
            sourcePageIndex: 1,
            rotationAngle: 0,
            isExcluded: false,
          },
        ],
        { signal: controller.signal },
      ),
    ).rejects.toMatchObject({ diagnosticCode: 'ERR_CANCELLED' });
  });
});
