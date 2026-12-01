import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { PDFDocument, PageSizes } from 'pdf-lib';

// Provide React global for Vitest Node execution of JSX components
globalThis.React = React;

import SmartAssignmentPage from '@/app/smart-assignment/page.jsx';
import {
  TASK_TYPES,
  WORKFLOW_STEPS,
  SmartAssignmentShell,
  validateDetailsStep,
  isSmartAssignmentDirty,
  canNavigateToStep,
} from '@/components/operations/smart-assignment-shell.jsx';
import { SmartAssignmentProfiles } from '@/components/operations/smart-assignment-profiles.jsx';
import {
  SmartAssignmentImport,
  validateAndBuildAssignmentFiles,
} from '@/components/operations/smart-assignment-import.jsx';
import { SmartAssignmentOrganize } from '@/components/operations/smart-assignment-organize.jsx';
import { SmartAssignmentDetails } from '@/components/operations/smart-assignment-details.jsx';
import { SmartAssignmentChecks } from '@/components/operations/smart-assignment-checks.jsx';
import {
  SmartAssignmentPreview,
  triggerPdfDownload,
} from '@/components/operations/smart-assignment-preview.jsx';
import {
  buildAssignmentManifest,
  reorderManifestPage,
  rotateManifestPage,
  toggleExcludeManifestPage,
  compileAssignment,
} from '@/operations/smart-assignment.js';
import { runDocumentHealthChecks, CHECK_STATUS } from '@/operations/smart-assignment-health.js';
import { DEFAULT_PROFILE, resolveFilenameTemplate } from '@/operations/smart-assignment-profiles.js';

describe('Smart Assignment Page Header, Stepper & Step 1 UI', () => {
  it('renders clean page header without STUDENT SUBMISSION BUILDER and with Home breadcrumb', () => {
    const html = renderToStaticMarkup(React.createElement(SmartAssignmentPage));
    expect(html).toContain('Prepare your assignment.');
    expect(html).toContain('Combine your PDFs and photos, organise pages, and check your document before downloading.');
    expect(html).toContain('Home');
    expect(html).not.toContain('STUDENT SUBMISSION BUILDER');
    expect(html).not.toContain('USER-DEFINED PREFERENCE');
  });

  it('defines the 4 exact student-friendly document types', () => {
    expect(TASK_TYPES.map((t) => ({ id: t.id, title: t.title, description: t.description }))).toEqual([
      { id: 'assignment', title: 'Assignment', description: 'Questions, answers and problem sets.' },
      { id: 'lab-record', title: 'Lab record', description: 'Experiments, observations and diagrams.' },
      { id: 'project-report', title: 'Project report', description: 'Reports, case studies and documentation.' },
      { id: 'other', title: 'Other document', description: 'Forms, certificates and other submissions.' },
    ]);
  });

  it('defines the 6 concise step labels and exact step titles/descriptions', () => {
    expect(WORKFLOW_STEPS.map((s) => s.name)).toEqual(['Type', 'Files', 'Pages', 'Details', 'Check', 'Download']);
    expect(WORKFLOW_STEPS.map((s) => s.title)).toEqual([
      'Choose a document type',
      'Add your files',
      'Arrange your pages',
      'Set your submission details',
      'Check your document',
      'Review and download',
    ]);
  });

  it('renders Saved profile selector with Manage profiles CTA and desktop + mobile stepper markup', () => {
    const html = renderToStaticMarkup(React.createElement(SmartAssignmentShell));
    expect(html).toContain('Choose a document type');
    expect(html).toContain('Saved profile');
    expect(html).toContain('Reuse your preferred page size and submission settings.');
    expect(html).toContain('Manage profiles');
    expect(html).toContain('Step 1 of 6');
    expect(html).toContain('Start over');
    expect(html).not.toContain('User-Defined Preference');

    const profileHtml = renderToStaticMarkup(
      React.createElement(SmartAssignmentProfiles, {
        selectedProfileId: DEFAULT_PROFILE.id,
        onSelectProfile: () => {},
        onProfilePreferencesApplied: () => {},
      }),
    );
    expect(profileHtml).toContain('(Default)');
    expect(profileHtml).toContain('Manage profiles');
    expect(profileHtml).not.toContain('Clear All');
  });
});

describe('Step Navigation, Dirty Detection & Details Validation Guards', () => {
  it('enforces safe forward/backward stepper navigation boundaries', () => {
    expect(
      canNavigateToStep({ targetStep: 2, currentStep: 1, maxReachedStep: 1, files: [] }),
    ).toBe(false);

    expect(
      canNavigateToStep({
        targetStep: 1,
        currentStep: 3,
        maxReachedStep: 3,
        files: [{ id: 'f1' }],
        activePages: [{ id: 'p1' }],
      }),
    ).toBe(true);

    expect(
      canNavigateToStep({
        targetStep: 3,
        currentStep: 4,
        maxReachedStep: 4,
        files: [{ id: 'f1' }],
        activePages: [{ id: 'p1' }],
        isCompiling: true,
      }),
    ).toBe(false);

    expect(
      canNavigateToStep({
        targetStep: 6,
        currentStep: 4,
        maxReachedStep: 6,
        files: [{ id: 'f1' }],
        activePages: [{ id: 'p1' }],
        compiledPdfBlob: null,
      }),
    ).toBe(false);
  });

  it('triggers Start over confirmation only when files added or settings edited', () => {
    expect(
      isSmartAssignmentDirty({
        selectedTaskType: 'assignment',
        selectedProfileId: 'default',
        files: [],
        studentDetails: {},
        hasCustomSettings: false,
        currentStep: 1,
      }),
    ).toBe(false);

    expect(isSmartAssignmentDirty({ files: [{ id: '1' }] })).toBe(true);
    expect(isSmartAssignmentDirty({ selectedTaskType: 'lab-record' })).toBe(true);
    expect(isSmartAssignmentDirty({ studentDetails: { studentName: 'Riya' } })).toBe(true);
    expect(isSmartAssignmentDirty({ currentStep: 2 })).toBe(true);
  });

  it('validates Step 4 file-size ceiling and filename pattern before PDF build', () => {
    expect(validateDetailsStep({ maxOutputSizeMB: '', filenameTemplate: '{subject}_{documentType}' }).isValid).toBe(true);
    expect(validateDetailsStep({ maxOutputSizeMB: '10', filenameTemplate: '{subject}_{documentType}' }).isValid).toBe(true);

    const badSize = validateDetailsStep({ maxOutputSizeMB: '0.1', filenameTemplate: '{subject}' });
    expect(badSize.isValid).toBe(false);
    expect(badSize.fieldErrors.maxOutputSizeMB).toBeDefined();

    const emptyTemplate = validateDetailsStep({ maxOutputSizeMB: '10', filenameTemplate: '   ' });
    expect(emptyTemplate.isValid).toBe(false);
    expect(emptyTemplate.fieldErrors.filenameTemplate).toBeDefined();
  });
});

describe('Step 2 File Validation & Edge Cases (Cancelled, Invalid, Corrupted, Duplicate, Oversized)', () => {
  it('handles cancelled (empty) file selection without mutating items', async () => {
    const existing = [];
    const res = await validateAndBuildAssignmentFiles([], existing);
    expect(res.validItems).toEqual([]);
    expect(res.rejections).toEqual([]);
  });

  it('rejects duplicate, corrupted PDF, unsupported, and oversized files while keeping valid PDFs', async () => {
    const doc = await PDFDocument.create();
    doc.addPage(PageSizes.A4);
    const validPdfBytes = await doc.save();
    const validPdf = new File([validPdfBytes], 'notes.pdf', { type: 'application/pdf', lastModified: 100 });

    const duplicatePdf = new File([validPdfBytes], 'notes.pdf', { type: 'application/pdf', lastModified: 100 });
    const corruptPdf = new File(['not a real pdf binary'], 'broken.pdf', { type: 'application/pdf', lastModified: 101 });
    const invalidTxt = new File(['hello'], 'readme.txt', { type: 'text/plain', lastModified: 102 });
    const oversized = new File([new Uint8Array(4)], 'huge.pdf', { type: 'application/pdf', lastModified: 103 });
    Object.defineProperty(oversized, 'size', { value: 60 * 1024 * 1024 });

    const firstPass = await validateAndBuildAssignmentFiles([validPdf], []);
    expect(firstPass.validItems).toHaveLength(1);
    expect(firstPass.rejections).toHaveLength(0);

    const secondPass = await validateAndBuildAssignmentFiles(
      [duplicatePdf, corruptPdf, invalidTxt, oversized],
      firstPass.validItems,
    );
    expect(secondPass.validItems).toHaveLength(0);
    expect(secondPass.rejections).toHaveLength(4);
    expect(secondPass.rejections[0].reason).toContain('Duplicate file');
  });

  it('renders Step 2 Add your files dropzone with real limits and accepted formats', () => {
    const html = renderToStaticMarkup(
      React.createElement(SmartAssignmentImport, { items: [], onItemsChange: () => {} }),
    );
    expect(html).toContain('PDF, JPG, PNG, WebP');
    expect(html).toContain('50 MB per file');
    expect(html).toContain('20 files');
  });
});

describe('Full End-to-End PDF Assembly, Verification, Download & Reader Re-Open', () => {
  it('builds a real mixed assignment PDF, reorders/rotates/removes pages, passes checks, downloads, and re-opens cleanly', async () => {
    // Create 2 distinct PDFs (Page A: A4 width=595, Page B: Letter width=612, Page C: Letter extra)
    const pdf1 = await PDFDocument.create();
    const p1 = pdf1.addPage([400, 700]); // distinguishable custom page
    p1.drawText('First Uploaded Sheet');
    const file1 = new File([await pdf1.save()], 'part1.pdf', { type: 'application/pdf' });

    const pdf2 = await PDFDocument.create();
    pdf2.addPage([595.28, 841.89]).drawText('Second Sheet Keep');
    pdf2.addPage([595.28, 841.89]).drawText('Unwanted Blank Sheet');
    const file2 = new File([await pdf2.save()], 'part2.pdf', { type: 'application/pdf' });

    const pngBytes = new Uint8Array([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0,
      0, 0, 31, 21, 196, 137, 0, 0, 0, 10, 73, 68, 65, 84, 120, 156, 99, 0, 1, 0, 0, 5, 0, 1, 13, 10,
      45, 180, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
    ]);
    const imageFile = new File([pngBytes], 'diagram.png', { type: 'image/png' });

    const items = [
      { id: 'item-1', file: file1, type: 'pdf', name: 'part1.pdf', size: file1.size },
      { id: 'item-2', file: file2, type: 'pdf', name: 'part2.pdf', size: file2.size },
      { id: 'item-3', file: imageFile, type: 'image', name: 'diagram.png', size: imageFile.size },
    ];

    // Step 3: Build manifest (4 pages total), reorder diagram before part1, rotate diagram +90deg, remove unwanted page 3 of pdf2
    let manifest = await buildAssignmentManifest(items, []);
    expect(manifest).toHaveLength(4);

    manifest = reorderManifestPage(manifest, 3, 0); // image now at index 0
    manifest = rotateManifestPage(manifest, manifest[0].id, 'cw'); // +90 deg
    manifest = toggleExcludeManifestPage(manifest, manifest[3].id, true); // exclude pdf2 page 2

    // Step 3 UI renders active numbering without crashing
    const organizeHtml = renderToStaticMarkup(
      React.createElement(SmartAssignmentOrganize, { pages: manifest, onPagesChange: () => {}, files: items, onFilesChange: () => {} }),
    );
    expect(organizeHtml).toContain('<strong>3</strong> pages in final document');
    expect(organizeHtml).toContain('Page 1');
    expect(organizeHtml).toContain('Excluded');
    expect(organizeHtml).toContain('Restore');
    expect(organizeHtml).toContain('1 page is excluded');

    // Step 4: Configure details & resolve filename
    const { filename } = resolveFilenameTemplate('{subject}_{rollNumber}_{documentType}', {
      subject: 'CS201',
      rollNumber: '21CS049',
      documentType: 'assignment',
    });
    expect(filename).toBe('CS201_21CS049_Assignment.pdf');

    const detailsHtml = renderToStaticMarkup(
      React.createElement(SmartAssignmentDetails, {
        documentType: 'assignment',
        studentDetails: { studentName: 'Asha', studentId: '21CS049', courseName: 'CS201' },
        submissionRequirements: { preferredPageSize: 'A4', filenameTemplate: '{subject}_{rollNumber}_{documentType}' },
      }),
    );
    expect(detailsHtml).toContain('CS201_21CS049_Assignment.pdf');

    // Compile final PDF using real compileAssignment + mock imageProcessor for Node Canvas-free env
    const compiled = await compileAssignment(manifest, {
      studentDetails: { studentName: 'Asha', studentId: '21CS049', courseName: 'CS201' },
      pageSize: 'A4',
      includePageNumbers: true,
      imageProcessor: async () => ({ width: 200, height: 150, pngBytes }),
    });

    expect(compiled.pageCount).toBe(3);
    expect(compiled.sizeBytes).toBeGreaterThan(0);

    // Step 5: Document checks
    const health = await runDocumentHealthChecks(compiled.blob, {
      filename,
      filenameTemplate: '{subject}_{rollNumber}_{documentType}',
      filenameValues: { subject: 'CS201', rollNumber: '21CS049', documentType: 'assignment' },
      preferredPageSize: 'A4',
      preferredOrientation: 'any',
      maxOutputSizeMB: 10,
      checklist: [{ text: 'Checked order', isChecked: true }],
    });
    expect(health.overallStatus).toBe(CHECK_STATUS.WARNING);
    expect(health.metrics.pageCount).toBe(3);

    const checksHtml = renderToStaticMarkup(
      React.createElement(SmartAssignmentChecks, { healthReport: health, onNavigateToStep: () => {} }),
    );
    expect(checksHtml).toContain('Passed with warnings to review');
    expect(checksHtml).toContain('Warnings');
    expect(checksHtml).toContain('Passed checks');

    // Step 6: Preview UI + Download trigger + Download Failure recovery
    const previewHtml = renderToStaticMarkup(
      React.createElement(SmartAssignmentPreview, {
        pdfBlob: compiled.blob,
        filename,
        metrics: health.metrics,
        selectedPageSize: 'A4',
        warnings: health.checks,
        onNavigateToStep: () => {},
      }),
    );
    expect(previewHtml).toContain('Download PDF');
    expect(previewHtml).toContain('Return to editing');
    expect(previewHtml).toContain('Page size: A4');

    const mockAnchor = { click: vi.fn(), parentNode: { removeChild: vi.fn() } };
    const mockDoc = {
      createElement: () => mockAnchor,
      body: { appendChild: vi.fn() },
    };
    expect(
      triggerPdfDownload({ pdfBlob: compiled.blob, objectUrl: 'blob:test', filename, doc: mockDoc }),
    ).toBe(true);
    expect(mockAnchor.download).toBe('CS201_21CS049_Assignment.pdf');
    expect(mockAnchor.click).toHaveBeenCalledTimes(1);

    // Download failure throws cleanly when empty/invalid blob
    expect(() =>
      triggerPdfDownload({ pdfBlob: new Blob([]), objectUrl: 'blob:test', filename, doc: mockDoc }),
    ).toThrow();

    // Independent PDF reader verification of final generated output
    const reopened = await PDFDocument.load(await compiled.blob.arrayBuffer());
    expect(reopened.getPageCount()).toBe(3);
    // Page 0 was rotated image (+90 deg)
    expect(reopened.getPage(0).getRotation().angle).toBe(90);
    // Page 1 was part1 (custom 400x700 kept cleanly)
    const p1Size = reopened.getPage(1).getSize();
    expect(Math.round(p1Size.width)).toBe(400);
    expect(Math.round(p1Size.height)).toBe(700);
  });
});

describe('Responsive Light-Theme CSS Verification (360px - 1440px)', () => {
  it('ensures no dark-mode background-incompatible light hex text remains in Smart Assignment modules', () => {
    const cssFiles = [
      'src/app/smart-assignment/smart-assignment.module.css',
      'src/components/operations/smart-assignment-shell.module.css',
      'src/components/operations/smart-assignment-profiles.module.css',
      'src/components/operations/smart-assignment-import.module.css',
      'src/components/operations/smart-assignment-organize.module.css',
      'src/components/operations/smart-assignment-details-checks.module.css',
      'src/components/operations/smart-assignment-preview.module.css',
    ];

    cssFiles.forEach((rel) => {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(content).toContain('@media');
      // Ensure old dark-mode card colors are gone
      expect(content).not.toContain('rgba(255, 255, 255, 0.02)');
      expect(content).not.toContain('color: #f1f5f9');
      expect(content).not.toContain('color: #cbd5e1');
    });
  });
});
