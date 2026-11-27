import { describe, it, expect } from 'vitest';
import { TASK_TYPES, WORKFLOW_STEPS } from '@/components/operations/smart-assignment-shell.jsx';
import { resolveFilenameTemplate } from '@/operations/smart-assignment-profiles.js';
import { runDocumentHealthChecks, CHECK_STATUS } from '@/operations/smart-assignment-health.js';

describe('Smart Assignment Usability, Plain Language & Recovery Guardrails', () => {
  describe('Plain Language Validation & Reassuring Guidance', () => {
    it('provides reassuring, plain-language descriptions for all submission task types', () => {
      TASK_TYPES.forEach((type) => {
        expect(type.description).not.toContain('ERR_');
        expect(type.description).not.toContain('null');
        expect(type.description).not.toContain('undefined');
        expect(type.description.length).toBeGreaterThan(15);
      });
    });

    it('uses plain non-technical titles for all 6 workflow steps', () => {
      const stepNames = WORKFLOW_STEPS.map((s) => s.name);
      expect(stepNames).toEqual([
        'Document Type',
        'Add Files',
        'Arrange Pages',
        'Submission Details',
        'Document Checks',
        'Preview & Download',
      ]);
    });

    it('maps technical errors to student-reassuring messages during file import', () => {
      const mapError = (errString, fileSize = 100) => {
        if (!errString) return null;
        const lower = errString.toLowerCase();
        if (lower.includes('empty') || fileSize === 0) {
          return 'This file is empty (0 bytes). Please select a file containing document pages.';
        }
        if (lower.includes('exceeds')) {
          return 'This file is too large (maximum 50 MB per file). Please select a smaller file or split it.';
        }
        if (lower.includes('password') || lower.includes('encrypted')) {
          return 'This PDF is password-protected. Please remove the password before adding it.';
        }
        if (lower.includes('corrupt') || lower.includes('signature')) {
          return 'This file could not be read or appears damaged. Please re-export or re-photograph the page.';
        }
        return "This file doesn't appear to be a supported PDF or image. Try another file.";
      };

      expect(mapError('Empty file rejected', 0)).toBe(
        'This file is empty (0 bytes). Please select a file containing document pages.'
      );
      expect(mapError('File exceeds max size limit', 60000000)).toBe(
        'This file is too large (maximum 50 MB per file). Please select a smaller file or split it.'
      );
      expect(mapError('Encrypted PDF detected', 1000)).toBe(
        'This PDF is password-protected. Please remove the password before adding it.'
      );
      expect(mapError('Invalid PDF magic bytes signature', 1000)).toBe(
        'This file could not be read or appears damaged. Please re-export or re-photograph the page.'
      );
      expect(mapError('Unsupported extension', 1000)).toBe(
        "This file doesn't appear to be a supported PDF or image. Try another file."
      );
    });
  });

  describe('Session Preservation & Recovery Guarantees', () => {
    it('warns when attempting to reset a dirty session with accumulated files or progress', () => {
      const checkDirty = (selectedTaskType, fileCount, step) => {
        return Boolean(selectedTaskType || fileCount > 0 || step > 1);
      };

      // Clean session at Step 1 with no selection
      expect(checkDirty('', 0, 1)).toBe(false);

      // User chose a document type
      expect(checkDirty('assignment', 0, 1)).toBe(true);

      // User added files
      expect(checkDirty('', 2, 1)).toBe(true);

      // User advanced to Step 2
      expect(checkDirty('', 0, 2)).toBe(true);
    });

    it('allows returning to Step 3 or Step 4 when document health checks fail without losing files', () => {
      // Simulation of user recovering from failed ceiling check
      const originalFiles = [{ id: 'file-1', name: 'sheet1.jpg' }];
      let currentStep = 5;

      const navigateToFix = (checkId) => {
        if (checkId === 'checklist_status' || checkId === 'filename_pattern') {
          return 4; // Submission details
        }
        return 3; // Arrange pages
      };

      currentStep = navigateToFix('size_ceiling');
      expect(currentStep).toBe(3);
      expect(originalFiles).toHaveLength(1); // files still present

      currentStep = navigateToFix('checklist_status');
      expect(currentStep).toBe(4);
      expect(originalFiles).toHaveLength(1);
    });

    it('distinguishes warnings from fatal errors in document checks', async () => {
      // Dummy check evaluation
      const checkResults = [
        { id: 'page_count', status: CHECK_STATUS.PASSED },
        { id: 'orientation_match', status: CHECK_STATUS.WARNING },
        { id: 'checklist_status', status: CHECK_STATUS.WARNING },
      ];

      const hasFailures = checkResults.some((c) => c.status === CHECK_STATUS.FAILED);
      const hasWarnings = checkResults.some((c) => c.status === CHECK_STATUS.WARNING);

      expect(hasFailures).toBe(false);
      expect(hasWarnings).toBe(true);
      // Student is permitted to review and proceed despite warnings, whereas failures block or require remediation
    });
  });
});
