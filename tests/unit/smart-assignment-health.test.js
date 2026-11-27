import { describe, it, expect } from 'vitest';
import { PDFDocument, PageSizes } from 'pdf-lib';
import {
  runDocumentHealthChecks,
  CHECK_STATUS,
} from '@/operations/smart-assignment-health.js';

describe('Smart Assignment Document Health Checks Engine', () => {
  async function createSyntheticPdfBlob(pagesConfig = [{ size: 'A4', orientation: 'portrait' }]) {
    const doc = await PDFDocument.create();
    for (const p of pagesConfig) {
      const dims = p.size === 'Letter' ? PageSizes.Letter : PageSizes.A4;
      const w = p.orientation === 'landscape' ? dims[1] : dims[0];
      const h = p.orientation === 'landscape' ? dims[0] : dims[1];
      doc.addPage([w, h]);
    }
    const bytes = await doc.save();
    return new Blob([bytes], { type: 'application/pdf' });
  }

  describe('Core Automated Health Checks', () => {
    it('detects empty or missing output blob and reports clean failure', async () => {
      const report = await runDocumentHealthChecks(null);
      expect(report.overallStatus).toBe(CHECK_STATUS.FAILED);
      expect(report.checks[0].id).toBe('output_exists');
      expect(report.checks[0].status).toBe(CHECK_STATUS.FAILED);
      expect(report.checks[0].remediation).toContain('Step 2 or 3');
    });

    it('detects corrupt or unparseable PDF stream gracefully', async () => {
      const corruptBlob = new Blob(['not a valid pdf content'], { type: 'application/pdf' });
      const report = await runDocumentHealthChecks(corruptBlob);

      expect(report.overallStatus).toBe(CHECK_STATUS.FAILED);
      const parseCheck = report.checks.find((c) => c.id === 'pdf_parse');
      expect(parseCheck).toBeDefined();
      expect(parseCheck.status).toBe(CHECK_STATUS.FAILED);
      expect(parseCheck.explanation).toContain('Could not load');
    });

    it('correctly verifies file under and over configured portal size ceiling', async () => {
      const blob = await createSyntheticPdfBlob([{ size: 'A4', orientation: 'portrait' }]);

      // Check with a very generous limit (should PASS)
      const passReport = await runDocumentHealthChecks(blob, { maxOutputSizeMB: 10 });
      const passCheck = passReport.checks.find((c) => c.id === 'size_ceiling');
      expect(passCheck.status).toBe(CHECK_STATUS.PASSED);

      // Check with an impossible tiny limit (should FAIL)
      const failReport = await runDocumentHealthChecks(blob, { maxOutputSizeMB: 0.0001 });
      const failCheck = failReport.checks.find((c) => c.id === 'size_ceiling');
      expect(failCheck.status).toBe(CHECK_STATUS.FAILED);
      expect(failCheck.explanation).toContain('exceeds');
      expect(failReport.overallStatus).toBe(CHECK_STATUS.FAILED);

      // Check when no limit is configured (should be NOT_CHECKED)
      const noLimitReport = await runDocumentHealthChecks(blob, { maxOutputSizeMB: null });
      const noLimitCheck = noLimitReport.checks.find((c) => c.id === 'size_ceiling');
      expect(noLimitCheck.status).toBe(CHECK_STATUS.NOT_CHECKED);
    });

    it('accurately verifies page count and user-configured expected ranges', async () => {
      const blob3 = await createSyntheticPdfBlob([
        { size: 'A4', orientation: 'portrait' },
        { size: 'A4', orientation: 'portrait' },
        { size: 'A4', orientation: 'portrait' },
      ]);

      // Range 2 - 5 pages (should PASS)
      const rangePass = await runDocumentHealthChecks(blob3, {
        expectedMinPages: 2,
        expectedMaxPages: 5,
      });
      const pagePassCheck = rangePass.checks.find((c) => c.id === 'page_count');
      expect(pagePassCheck.status).toBe(CHECK_STATUS.PASSED);

      // Range 5 - 10 pages (should WARN student)
      const rangeWarn = await runDocumentHealthChecks(blob3, {
        expectedMinPages: 5,
        expectedMaxPages: 10,
      });
      const pageWarnCheck = rangeWarn.checks.find((c) => c.id === 'page_count');
      expect(pageWarnCheck.status).toBe(CHECK_STATUS.WARNING);
    });

    it('verifies uniform page dimensions and flags mixed page sizes', async () => {
      // Uniform A4 document
      const uniformBlob = await createSyntheticPdfBlob([
        { size: 'A4', orientation: 'portrait' },
        { size: 'A4', orientation: 'portrait' },
      ]);

      const uniformReport = await runDocumentHealthChecks(uniformBlob, { preferredPageSize: 'A4' });
      const uniformCheck = uniformReport.checks.find((c) => c.id === 'page_size_match');
      expect(uniformCheck.status).toBe(CHECK_STATUS.PASSED);

      // Mixed A4 and Letter document
      const mixedBlob = await createSyntheticPdfBlob([
        { size: 'A4', orientation: 'portrait' },
        { size: 'Letter', orientation: 'portrait' },
      ]);

      const mixedReport = await runDocumentHealthChecks(mixedBlob, { preferredPageSize: 'A4' });
      const mixedCheck = mixedReport.checks.find((c) => c.id === 'page_size_match');
      expect(mixedCheck.status).toBe(CHECK_STATUS.WARNING);
      expect(mixedCheck.explanation).toContain('different physical dimensions');
    });

    it('verifies orientation preferences and flags mixed or conflicting orientations', async () => {
      // Document with one portrait and one landscape page
      const mixedOrientBlob = await createSyntheticPdfBlob([
        { size: 'A4', orientation: 'portrait' },
        { size: 'A4', orientation: 'landscape' },
      ]);

      // Expecting all portrait
      const orientReport = await runDocumentHealthChecks(mixedOrientBlob, {
        preferredOrientation: 'portrait',
      });
      const orientCheck = orientReport.checks.find((c) => c.id === 'orientation_match');
      expect(orientCheck.status).toBe(CHECK_STATUS.WARNING);
      expect(orientCheck.explanation).toContain('rotated or landscape pages');

      // Allowing any orientation
      const anyOrientReport = await runDocumentHealthChecks(mixedOrientBlob, {
        preferredOrientation: 'any',
      });
      const anyOrientCheck = anyOrientReport.checks.find((c) => c.id === 'orientation_match');
      expect(anyOrientCheck.status).toBe(CHECK_STATUS.WARNING);
      expect(anyOrientCheck.measured).toContain('Mixed');
    });

    it('verifies compliance with filename pattern template', async () => {
      const blob = await createSyntheticPdfBlob([{ size: 'A4', orientation: 'portrait' }]);

      const matchingReport = await runDocumentHealthChecks(blob, {
        filename: 'Physics_21CS049_Assignment.pdf',
        filenameTemplate: '{subject}_{rollNumber}_{documentType}',
        filenameValues: {
          subject: 'Physics',
          rollNumber: '21CS049',
          documentType: 'assignment',
        },
      });
      const matchCheck = matchingReport.checks.find((c) => c.id === 'filename_pattern');
      expect(matchCheck.status).toBe(CHECK_STATUS.PASSED);

      const mismatchReport = await runDocumentHealthChecks(blob, {
        filename: 'Random_Document_Name.pdf',
        filenameTemplate: '{subject}_{rollNumber}_{documentType}',
        filenameValues: {
          subject: 'Physics',
          rollNumber: '21CS049',
          documentType: 'assignment',
        },
      });
      const mismatchCheck = mismatchReport.checks.find((c) => c.id === 'filename_pattern');
      expect(mismatchCheck.status).toBe(CHECK_STATUS.WARNING);
    });

    it('tracks manual personal checklist items and warns when items remain unchecked', async () => {
      const blob = await createSyntheticPdfBlob([{ size: 'A4', orientation: 'portrait' }]);

      // All checked
      const checkedReport = await runDocumentHealthChecks(blob, {
        checklist: [
          { text: 'Attach circuit diagrams', isChecked: true },
          { text: 'Verify student roll number', isChecked: true },
        ],
      });
      const checkPassed = checkedReport.checks.find((c) => c.id === 'checklist_status');
      expect(checkPassed.status).toBe(CHECK_STATUS.PASSED);

      // 1 unchecked item
      const uncheckedReport = await runDocumentHealthChecks(blob, {
        checklist: [
          { text: 'Attach circuit diagrams', isChecked: true },
          { text: 'Verify student roll number', isChecked: false },
        ],
      });
      const checkWarning = uncheckedReport.checks.find((c) => c.id === 'checklist_status');
      expect(checkWarning.status).toBe(CHECK_STATUS.WARNING);
      expect(checkWarning.measured).toContain('1 of 2 items unchecked');
    });
  });
});
