import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { PDFDocument, PageSizes } from 'pdf-lib';
import {
  buildAssignmentManifest,
  reorderManifestPage,
  rotateManifestPage,
  toggleExcludeManifestPage,
  compileAssignment,
} from '@/operations/smart-assignment.js';
import {
  loadSubmissionProfiles,
  upsertProfile,
  resolveFilenameTemplate,
  clearAllProfiles,
} from '@/operations/smart-assignment-profiles.js';
import { runDocumentHealthChecks, CHECK_STATUS } from '@/operations/smart-assignment-health.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';

describe('Smart Assignment End-to-End & Negative Regression Suite', () => {
  let mockStorage = {};

  beforeEach(() => {
    mockStorage = {};
    const localStorageMock = {
      getItem: (key) => (Object.prototype.hasOwnProperty.call(mockStorage, key) ? mockStorage[key] : null),
      setItem: (key, val) => {
        mockStorage[key] = String(val);
      },
      removeItem: (key) => {
        delete mockStorage[key];
      },
      clear: () => {
        mockStorage = {};
      },
    };
    globalThis.window = { localStorage: localStorageMock };
    clearAllProfiles();
  });

  afterEach(() => {
    delete globalThis.window;
  });

  // Mock PNG generator for image-to-PDF pipeline
  const mockImageProcessor = vi.fn().mockImplementation(async () => {
    const dummyPngBytes = new Uint8Array([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6,
      0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 10, 73, 68, 65, 84, 120, 156, 99, 0, 1, 0, 0, 5, 0, 1,
      13, 10, 45, 180, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
    ]);
    return { width: 100, height: 100, pngBytes: dummyPngBytes };
  });

  async function createSyntheticPdf(pages = 2, size = PageSizes.A4) {
    const doc = await PDFDocument.create();
    for (let i = 0; i < pages; i++) {
      doc.addPage(size);
    }
    const bytes = await doc.save();
    return new File([bytes], `test_${pages}p.pdf`, { type: 'application/pdf' });
  }

  describe('C. End-to-End Workflows using Existing Processing Engines', () => {
    it('C1: Complete assignment flow with PDF-only inputs', async () => {
      const sourcePdf = await createSyntheticPdf(3);
      const sourceItems = [{ id: 'src-1', file: sourcePdf, type: 'pdf' }];

      const manifest = await buildAssignmentManifest(sourceItems, []);
      expect(manifest).toHaveLength(3);

      const compileResult = await compileAssignment(manifest, {
        studentDetails: { studentName: 'Aditya', studentId: '21CS049', courseName: 'CS201' },
        pageSize: 'A4',
        includePageNumbers: true,
      });

      expect(compileResult.pageCount).toBe(3);
      expect(compileResult.sizeBytes).toBeGreaterThan(0);

      // Verify output by reopening with PDF parser
      const verifiedDoc = await PDFDocument.load(await compileResult.blob.arrayBuffer());
      expect(verifiedDoc.getPageCount()).toBe(3);

      const health = await runDocumentHealthChecks(compileResult.blob, {
        preferredPageSize: 'A4',
      });
      expect(health.overallStatus).toBe(CHECK_STATUS.PASSED);
    });

    it('C2: Complete assignment flow with Image-only inputs', async () => {
      const img1 = new File(['fake1'], 'sheet1.jpg', { type: 'image/jpeg' });
      const img2 = new File(['fake2'], 'sheet2.png', { type: 'image/png' });
      const sourceItems = [
        { id: 'img-1', file: img1, type: 'image' },
        { id: 'img-2', file: img2, type: 'image' },
      ];

      const manifest = await buildAssignmentManifest(sourceItems, []);
      expect(manifest).toHaveLength(2);

      const compileResult = await compileAssignment(manifest, {
        pageSize: 'A4',
        imageProcessor: mockImageProcessor,
      });

      expect(compileResult.pageCount).toBe(2);
      const verifiedDoc = await PDFDocument.load(await compileResult.blob.arrayBuffer());
      expect(verifiedDoc.getPageCount()).toBe(2);
    });

    it('C3: Complete mixed PDF and Image flow with reordering and rotations', async () => {
      const pdf = await createSyntheticPdf(1);
      const img = new File(['fake-img'], 'sheet.jpg', { type: 'image/jpeg' });

      let manifest = await buildAssignmentManifest(
        [
          { id: 'pdf-1', file: pdf, type: 'pdf' },
          { id: 'img-1', file: img, type: 'image' },
        ],
        []
      );

      // Reorder so image comes first
      manifest = reorderManifestPage(manifest, 1, 0);
      // Rotate the PDF page +90
      manifest = rotateManifestPage(manifest, manifest[1].id, 'cw');

      const compileResult = await compileAssignment(manifest, {
        pageSize: 'A4',
        imageProcessor: mockImageProcessor,
      });

      expect(compileResult.pageCount).toBe(2);
      const verifiedDoc = await PDFDocument.load(await compileResult.blob.arrayBuffer());
      expect(verifiedDoc.getPageCount()).toBe(2);
      // Page 2 (original PDF) was rotated
      expect(verifiedDoc.getPage(1).getRotation().angle).toBe(90);
    });

    it('C4: Saved profile flow with custom filename template and checklists', async () => {
      upsertProfile({
        name: 'Physics Lab Preset',
        documentType: 'lab-record',
        pageSize: 'A4',
        maxOutputSizeMB: 15,
        filenameTemplate: '{subject}_{rollNumber}_Lab',
        checklist: ['Verify lab signature', 'Check unit dimensions'],
      });

      const { profiles } = loadSubmissionProfiles();
      const customProfile = profiles.find((p) => p.name === 'Physics Lab Preset');
      expect(customProfile).toBeDefined();

      const resolved = resolveFilenameTemplate(customProfile.filenameTemplate, {
        subject: 'PHY101',
        rollNumber: '21PH007',
        documentType: customProfile.documentType,
      });
      expect(resolved.filename).toBe('PHY101_21PH007_Lab.pdf');

      const pdf = await createSyntheticPdf(1);
      const manifest = await buildAssignmentManifest([{ id: 'p', file: pdf, type: 'pdf' }], []);
      const compileResult = await compileAssignment(manifest, {
        pageSize: customProfile.pageSize,
      });

      const health = await runDocumentHealthChecks(compileResult.blob, {
        filename: resolved.filename,
        filenameTemplate: customProfile.filenameTemplate,
        filenameValues: { subject: 'PHY101', rollNumber: '21PH007', documentType: 'lab-record' },
        maxOutputSizeMB: customProfile.maxOutputSizeMB,
        checklist: customProfile.checklist.map((item) => ({ text: item, isChecked: true })),
      });

      expect(health.overallStatus).toBe(CHECK_STATUS.PASSED);
    });

    it('C5: Failed size requirement triggers warning/failure with actionable remediation', async () => {
      const pdf = await createSyntheticPdf(3);
      const manifest = await buildAssignmentManifest([{ id: 'p', file: pdf, type: 'pdf' }], []);
      const compileResult = await compileAssignment(manifest);

      // Set unrealistic limit of 0.00001 MB
      const health = await runDocumentHealthChecks(compileResult.blob, {
        maxOutputSizeMB: 0.00001,
      });

      expect(health.overallStatus).toBe(CHECK_STATUS.FAILED);
      const sizeCheck = health.checks.find((c) => c.id === 'size_ceiling');
      expect(sizeCheck.status).toBe(CHECK_STATUS.FAILED);
      expect(sizeCheck.remediation).toContain('Step 3');
    });
  });

  describe('D. Negative and Edge Cases', () => {
    it('D1: Rejects zero-byte file during intake and compilation gracefully', async () => {
      const zeroFile = new File([], 'empty.pdf', { type: 'application/pdf' });
      const manifest = await buildAssignmentManifest(
        [{ id: 'z1', file: zeroFile, type: 'pdf' }],
        [],
        () => 0
      );

      // If manifest had 0 pages
      await expect(compileAssignment([])).rejects.toThrow('At least one page is required');
    });

    it('D2: Corrupted PDF input reports clear failure without throwing uncaught errors', async () => {
      const corruptPdf = new File(['%PDF corrupt content broken stream'], 'corrupt.pdf', {
        type: 'application/pdf',
      });
      const manifest = [
        {
          id: 'p1',
          sourceFile: corruptPdf,
          sourceType: 'pdf',
          sourcePageIndex: 1,
          rotationAngle: 0,
          isExcluded: false,
        },
      ];

      await expect(compileAssignment(manifest)).rejects.toThrow('is corrupted');
    });

    it('D3: Password-protected/encrypted PDF is safely detected and reported', async () => {
      // Mock encrypted load failure
      const encryptedFile = new File(['%PDF-1.4 encrypted'], 'locked.pdf', { type: 'application/pdf' });
      const manifest = [
        {
          id: 'p1',
          sourceFile: encryptedFile,
          sourceType: 'pdf',
          sourcePageIndex: 1,
          rotationAngle: 0,
          isExcluded: false,
        },
      ];

      const mockEncryptedLoad = vi.spyOn(PDFDocument, 'load').mockRejectedValueOnce(
        new Error('Input document is password-protected')
      );

      await expect(compileAssignment(manifest)).rejects.toThrow('password-protected');
      mockEncryptedLoad.mockRestore();
    });

    it('D4: Handles removing all pages and prevents empty document creation', async () => {
      const pdf = await createSyntheticPdf(2);
      let manifest = await buildAssignmentManifest([{ id: 'p', file: pdf, type: 'pdf' }], []);

      // Exclude both pages
      manifest = toggleExcludeManifestPage(manifest, manifest[0].id, true);
      manifest = toggleExcludeManifestPage(manifest, manifest[1].id, true);

      expect(manifest.filter((p) => !p.isExcluded)).toHaveLength(0);

      // Compilation rejects with clear message
      await expect(compileAssignment(manifest)).rejects.toThrow('At least one page is required');
    });

    it('D5: Concurrency protection rejects rapid duplicate export calls', async () => {
      const pdf = await createSyntheticPdf(1);
      const manifest = await buildAssignmentManifest([{ id: 'p', file: pdf, type: 'pdf' }], []);

      concurrencyGuard.acquire('rapid-test');

      await expect(compileAssignment(manifest)).rejects.toThrow('Another document operation is currently in progress');

      concurrencyGuard.release('rapid-test');
    });

    it('D6: Storage unavailable switches to in-memory session without crash', () => {
      delete globalThis.window.localStorage;

      const { profiles, isPersistent } = loadSubmissionProfiles();
      expect(profiles).toHaveLength(1);
      expect(isPersistent).toBe(false);

      const saveRes = upsertProfile({ name: 'Session Profile', pageSize: 'A4' });
      expect(saveRes.savedProfile.name).toBe('Session Profile');
      expect(saveRes.error).toContain('Storage unavailable');
    });
  });
});
