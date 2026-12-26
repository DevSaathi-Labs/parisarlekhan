/**
 * @fileoverview Pure browser-side deterministic submission health inspection engine.
 *
 * RIGOROUS TRUTH-IN-REPORTING INVARIANTS:
 * - Checks are 100% deterministic and report strictly what is measured from actual PDF bytes or user config.
 * - Result states: 'passed', 'warning', 'failed', 'not_checked'.
 * - NEVER reports a check as passed if its underlying measurement failed or was skipped.
 * - NEVER shows a green passed state for an unperformed check.
 * - NEVER claims handwriting is readable, academic correctness, or guaranteed college acceptance.
 * - Never claims automated blank-page detection in v1.
 * - Labels profiles as user-defined, not officially verified.
 */

import { retryImport } from '@/utils/chunk-error.js';
import { sanitizeFilenameComponent, resolveFilenameTemplate } from '@/operations/smart-assignment-profiles.js';

export const CHECK_STATUS = Object.freeze({
  PASSED: 'passed',
  WARNING: 'warning',
  FAILED: 'failed',
  NOT_CHECKED: 'not_checked',
});

/**
 * Common standard point dimensions (72 points/inch) with a small tolerance for rounding differences.
 */
const DIMENSION_TOLERANCE_PT = 4; // ~1.4mm tolerance

function matchStandardPageSize(width, height) {
  // A4: 595.28 x 841.89
  const isA4Portrait =
    Math.abs(width - 595.28) <= DIMENSION_TOLERANCE_PT && Math.abs(height - 841.89) <= DIMENSION_TOLERANCE_PT;
  const isA4Landscape =
    Math.abs(width - 841.89) <= DIMENSION_TOLERANCE_PT && Math.abs(height - 595.28) <= DIMENSION_TOLERANCE_PT;

  // Letter: 612 x 792
  const isLetterPortrait =
    Math.abs(width - 612) <= DIMENSION_TOLERANCE_PT && Math.abs(height - 792) <= DIMENSION_TOLERANCE_PT;
  const isLetterLandscape =
    Math.abs(width - 792) <= DIMENSION_TOLERANCE_PT && Math.abs(height - 612) <= DIMENSION_TOLERANCE_PT;

  if (isA4Portrait || isA4Landscape) return 'A4';
  if (isLetterPortrait || isLetterLandscape) return 'Letter';
  return 'Custom';
}

/**
 * Runs all deterministic document health checks against an output PDF blob and user preferences.
 *
 * @param {Blob|File} outputBlob - The generated submission PDF blob
 * @param {Object} requirements - Configured user requirements
 * @param {string} [requirements.filename] - The actual filename intended for download
 * @param {string} [requirements.filenameTemplate] - Filename template pattern
 * @param {Object} [requirements.filenameValues] - Values passed to template (subject, rollNumber, etc.)
 * @param {number|null} [requirements.maxOutputSizeMB] - Optional portal ceiling
 * @param {'A4'|'Letter'|'any'} [requirements.preferredPageSize] - Expected page size
 * @param {'portrait'|'landscape'|'any'} [requirements.preferredOrientation] - Expected orientation
 * @param {number|null} [requirements.expectedMinPages] - Optional expected minimum page count
 * @param {number|null} [requirements.expectedMaxPages] - Optional expected maximum page count
 * @param {Array<{ text: string, isChecked: boolean }>} [requirements.checklist] - Student manual checklist items
 * @param {Function} [pdfParser] - Injectable loader for testing (defaults to lazy `pdf-lib` PDFDocument.load)
 * @returns {Promise<{
 *   overallStatus: 'passed' | 'warning' | 'failed',
 *   metrics: { sizeBytes: number, sizeMB: number, pageCount: number, pages: Array<Object> },
 *   checks: Array<{
 *     id: string,
 *     name: string,
 *     category: 'automated' | 'manual',
 *     status: 'passed' | 'warning' | 'failed' | 'not_checked',
 *     measured: string,
 *     configured: string,
 *     explanation: string,
 *     remediation: string | null
 *   }>
 * }>}
 */
export async function runDocumentHealthChecks(outputBlob, requirements = {}, pdfParser = null) {
  const checks = [];

  // ==========================================================================
  // Check 1: Output Existence & Non-Empty Byte Stream
  // ==========================================================================
  const sizeBytes = outputBlob ? outputBlob.size || 0 : 0;
  const exactSizeMB = sizeBytes / (1024 * 1024);
  const sizeMB = Math.round(exactSizeMB * 100) / 100;

  if (!outputBlob || sizeBytes === 0) {
    checks.push({
      id: 'output_exists',
      name: 'Output File Generated',
      category: 'automated',
      status: CHECK_STATUS.FAILED,
      measured: '0 bytes (empty or missing)',
      configured: 'Non-empty PDF file',
      explanation: 'The compilation process resulted in an empty document stream.',
      remediation: 'Return to Step 2 or 3 and ensure at least one document or page is active.',
    });

    return {
      overallStatus: CHECK_STATUS.FAILED,
      metrics: { sizeBytes: 0, sizeMB: 0, pageCount: 0, pages: [] },
      checks,
    };
  }

  checks.push({
    id: 'output_exists',
    name: 'Output File Generated',
    category: 'automated',
    status: CHECK_STATUS.PASSED,
    measured: `${sizeBytes.toLocaleString()} bytes (${sizeMB} MB)`,
    configured: 'Non-empty PDF stream',
    explanation: 'Document output was generated and contains valid binary data.',
    remediation: null,
  });

  // ==========================================================================
  // Check 2: PDF Parsing and Structural Integrity
  // ==========================================================================
  let pdfDoc = null;
  let pageCount = 0;
  const pageDetails = [];

  try {
    const arrayBuf = await outputBlob.arrayBuffer();
    const loader =
      typeof pdfParser === 'function'
        ? pdfParser
        : (await retryImport(() => import('pdf-lib'), 3)).PDFDocument.load;
    pdfDoc = await loader(arrayBuf, { ignoreEncryption: false, updateMetadata: false });
    pageCount = pdfDoc.getPageCount();

    for (let i = 0; i < pageCount; i++) {
      const page = pdfDoc.getPage(i);
      const { width, height } = page.getSize();
      const rotation = (page.getRotation().angle || 0) % 360;

      // Effective dimensions taking rotation into account
      const effectiveW = rotation === 90 || rotation === 270 ? height : width;
      const effectiveH = rotation === 90 || rotation === 270 ? width : height;
      const orientation = effectiveW > effectiveH ? 'landscape' : 'portrait';
      const recognizedPreset = matchStandardPageSize(effectiveW, effectiveH);

      pageDetails.push({
        pageNumber: i + 1,
        width: Math.round(width * 10) / 10,
        height: Math.round(height * 10) / 10,
        rotation,
        orientation,
        recognizedPreset,
      });
    }

    checks.push({
      id: 'pdf_parse',
      name: 'PDF Structure & Decodability',
      category: 'automated',
      status: CHECK_STATUS.PASSED,
      measured: `Readable PDF (${pageCount} ${pageCount === 1 ? 'page' : 'pages'})`,
      configured: 'Standard compliant PDF',
      explanation: 'PDF successfully parsed by the document viewer without corruption or decryption blocks.',
      remediation: null,
    });
  } catch (err) {
    checks.push({
      id: 'pdf_parse',
      name: 'PDF Structure & Decodability',
      category: 'automated',
      status: CHECK_STATUS.FAILED,
      measured: 'Parse failed / Corrupt data',
      configured: 'Readable PDF document',
      explanation: `Could not load generated PDF: ${err?.message || 'Structural error'}.`,
      remediation: 'Re-run compilation or inspect corrupted source files in Step 2.',
    });

    return {
      overallStatus: CHECK_STATUS.FAILED,
      metrics: { sizeBytes, sizeMB, pageCount: 0, pages: [] },
      checks,
    };
  }

  // ==========================================================================
  // Check 3: Maximum Output File Size Limit (User-Configured Ceiling)
  // ==========================================================================
  const maxOutputSizeMB = requirements.maxOutputSizeMB ? Number(requirements.maxOutputSizeMB) : null;
  if (maxOutputSizeMB && maxOutputSizeMB > 0) {
    if (exactSizeMB <= maxOutputSizeMB) {
      checks.push({
        id: 'size_ceiling',
        name: 'File Size Ceiling',
        category: 'automated',
        status: CHECK_STATUS.PASSED,
        measured: `${sizeMB} MB`,
        configured: `Limit: ${maxOutputSizeMB} MB`,
        explanation: `Total file size is within your configured portal limit of ${maxOutputSizeMB} MB.`,
        remediation: null,
      });
    } else {
      checks.push({
        id: 'size_ceiling',
        name: 'File Size Ceiling',
        category: 'automated',
        status: CHECK_STATUS.FAILED,
        measured: `${sizeMB} MB`,
        configured: `Limit: ${maxOutputSizeMB} MB`,
        explanation: `The file exceeds your specified limit of ${maxOutputSizeMB} MB by ${(exactSizeMB - maxOutputSizeMB).toFixed(2)} MB.`,
        remediation: 'Return to Step 3 and lower image adjustments or remove unnecessary high-resolution scans.',
      });
    }
  } else {
    checks.push({
      id: 'size_ceiling',
      name: 'File Size Ceiling',
      category: 'automated',
      status: CHECK_STATUS.NOT_CHECKED,
      measured: `${sizeMB} MB`,
      configured: 'No ceiling configured',
      explanation: 'No maximum file size limit was set in your submission profile.',
      remediation: null,
    });
  }

  // ==========================================================================
  // Check 4: Page Count & Optional Expected Range
  // ==========================================================================
  const expectedMinPages = requirements.expectedMinPages ? Number(requirements.expectedMinPages) : null;
  const expectedMaxPages = requirements.expectedMaxPages ? Number(requirements.expectedMaxPages) : null;

  if (pageCount === 0) {
    checks.push({
      id: 'page_count',
      name: 'Page Count',
      category: 'automated',
      status: CHECK_STATUS.FAILED,
      measured: '0 pages',
      configured: 'At least 1 page',
      explanation: 'The output document contains zero pages.',
      remediation: 'Return to Step 3 and include at least one active page.',
    });
  } else if (expectedMinPages || expectedMaxPages) {
    const minOk = !expectedMinPages || pageCount >= expectedMinPages;
    const maxOk = !expectedMaxPages || pageCount <= expectedMaxPages;

    const rangeStr =
      expectedMinPages && expectedMaxPages
        ? `${expectedMinPages} - ${expectedMaxPages} pages`
        : expectedMinPages
        ? `≥ ${expectedMinPages} pages`
        : `≤ ${expectedMaxPages} pages`;

    if (minOk && maxOk) {
      checks.push({
        id: 'page_count',
        name: 'Page Count Expectation',
        category: 'automated',
        status: CHECK_STATUS.PASSED,
        measured: `${pageCount} pages`,
        configured: rangeStr,
        explanation: `Document page count falls strictly within your expected range.`,
        remediation: null,
      });
    } else {
      checks.push({
        id: 'page_count',
        name: 'Page Count Expectation',
        category: 'automated',
        status: CHECK_STATUS.WARNING,
        measured: `${pageCount} pages`,
        configured: rangeStr,
        explanation: `Page count (${pageCount}) does not match your expected target of ${rangeStr}.`,
        remediation: 'Review Step 3 to confirm whether pages were accidentally duplicated or missing.',
      });
    }
  } else {
    checks.push({
      id: 'page_count',
      name: 'Page Count Verification',
      category: 'automated',
      status: CHECK_STATUS.PASSED,
      measured: `${pageCount} ${pageCount === 1 ? 'page' : 'pages'}`,
      configured: 'Standard document (≥ 1 page)',
      explanation: `Document has a valid, non-zero page count.`,
      remediation: null,
    });
  }

  // ==========================================================================
  // Check 5 & 6: Page Dimensions Consistency & Preferred Size
  // ==========================================================================
  const distinctPresets = Array.from(new Set(pageDetails.map((p) => p.recognizedPreset)));
  const hasMixedSizes = distinctPresets.length > 1;
  const preferredPageSize = requirements.preferredPageSize;

  if (preferredPageSize && preferredPageSize !== 'any') {
    const allMatchPreferred = pageDetails.every((p) => p.recognizedPreset === preferredPageSize);

    if (allMatchPreferred) {
      checks.push({
        id: 'page_size_match',
        name: 'Page Size Conformity',
        category: 'automated',
        status: CHECK_STATUS.PASSED,
        measured: `All ${pageCount} pages are ${preferredPageSize}`,
        configured: preferredPageSize,
        explanation: `All pages match your preferred ${preferredPageSize} dimension standard.`,
        remediation: null,
      });
    } else {
      const nonMatchingCount = pageDetails.filter((p) => p.recognizedPreset !== preferredPageSize).length;
      checks.push({
        id: 'page_size_match',
        name: 'Page Size Conformity',
        category: 'automated',
        status: CHECK_STATUS.WARNING,
        measured: `${nonMatchingCount} of ${pageCount} pages differ from ${preferredPageSize}`,
        configured: preferredPageSize,
        explanation: `Some pages use different physical dimensions (${distinctPresets.join(', ')}).`,
        remediation: 'If uniform sheets are required, verify source PDF sizes or standardize in Step 4.',
      });
    }
  } else {
    if (hasMixedSizes) {
      checks.push({
        id: 'page_size_match',
        name: 'Page Dimensions Uniformity',
        category: 'automated',
        status: CHECK_STATUS.WARNING,
        measured: `Mixed page dimensions: ${distinctPresets.join(', ')}`,
        configured: 'Uniform document pages',
        explanation: 'Document contains mixed sheet sizes across pages.',
        remediation: 'Check if non-standard or custom-cropped pages are acceptable for your portal.',
      });
    } else {
      checks.push({
        id: 'page_size_match',
        name: 'Page Dimensions Uniformity',
        category: 'automated',
        status: CHECK_STATUS.PASSED,
        measured: `Uniform ${distinctPresets[0] || 'dimensions'}`,
        configured: 'Uniform document pages',
        explanation: 'All pages share identical page dimensions.',
        remediation: null,
      });
    }
  }

  // ==========================================================================
  // Check 7: Page Orientation Consistency & Preference
  // ==========================================================================
  const distinctOrientations = Array.from(new Set(pageDetails.map((p) => p.orientation)));
  const hasMixedOrientations = distinctOrientations.length > 1;
  const preferredOrientation = requirements.preferredOrientation;

  if (preferredOrientation && preferredOrientation !== 'any') {
    const allMatchOrientation = pageDetails.every((p) => p.orientation === preferredOrientation);

    if (allMatchOrientation) {
      checks.push({
        id: 'orientation_match',
        name: 'Page Orientation Alignment',
        category: 'automated',
        status: CHECK_STATUS.PASSED,
        measured: `All pages are ${preferredOrientation}`,
        configured: preferredOrientation,
        explanation: `All pages match your preferred ${preferredOrientation} orientation.`,
        remediation: null,
      });
    } else {
      const mismatchCount = pageDetails.filter((p) => p.orientation !== preferredOrientation).length;
      checks.push({
        id: 'orientation_match',
        name: 'Page Orientation Alignment',
        category: 'automated',
        status: CHECK_STATUS.WARNING,
        measured: `${mismatchCount} of ${pageCount} pages are not ${preferredOrientation}`,
        configured: preferredOrientation,
        explanation: `Found rotated or landscape pages that do not match your preference.`,
        remediation: 'Return to Step 3 and use the rotation buttons (⟲ / ⟳) to correct sideways pages.',
      });
    }
  } else {
    if (hasMixedOrientations) {
      checks.push({
        id: 'orientation_match',
        name: 'Page Orientation Alignment',
        category: 'automated',
        status: CHECK_STATUS.WARNING,
        measured: 'Mixed portrait and landscape pages',
        configured: 'No preference configured',
        explanation: 'Document contains both portrait and landscape oriented pages.',
        remediation: 'Verify in Step 3 that camera scan sheets were not accidentally left rotated sideways.',
      });
    } else {
      checks.push({
        id: 'orientation_match',
        name: 'Page Orientation Alignment',
        category: 'automated',
        status: CHECK_STATUS.PASSED,
        measured: `Uniform ${distinctOrientations[0]}`,
        configured: 'Uniform orientation',
        explanation: `All pages share the same orientation (${distinctOrientations[0]}).`,
        remediation: null,
      });
    }
  }

  // ==========================================================================
  // Check 8: Output Filename Pattern Compliance
  // ==========================================================================
  const actualFilename = requirements.filename ? requirements.filename.trim() : '';
  const filenameTemplate = requirements.filenameTemplate ? requirements.filenameTemplate.trim() : '';

  if (filenameTemplate) {
    const expected = resolveFilenameTemplate(filenameTemplate, requirements.filenameValues || {});

    if (actualFilename && actualFilename.toLowerCase() === expected.filename.toLowerCase()) {
      checks.push({
        id: 'filename_pattern',
        name: 'Filename Template Match',
        category: 'automated',
        status: CHECK_STATUS.PASSED,
        measured: actualFilename,
        configured: filenameTemplate,
        explanation: `Download filename matches your template rule (${expected.filename}).`,
        remediation: null,
      });
    } else {
      checks.push({
        id: 'filename_pattern',
        name: 'Filename Template Match',
        category: 'automated',
        status: actualFilename ? CHECK_STATUS.WARNING : CHECK_STATUS.FAILED,
        measured: actualFilename || 'Not specified',
        configured: `Template: ${filenameTemplate} → Expected: ${expected.filename}`,
        explanation: `The filename differs from your configured naming convention.`,
        remediation: 'Update student placeholder values or filename in Step 4.',
      });
    }
  } else {
    checks.push({
      id: 'filename_pattern',
      name: 'Filename Template Match',
      category: 'automated',
      status: CHECK_STATUS.NOT_CHECKED,
      measured: actualFilename || 'Default naming',
      configured: 'No custom pattern configured',
      explanation: 'No custom filename template pattern was set.',
      remediation: null,
    });
  }

  // ==========================================================================
  // Check 9: Personal Checklist Items (Manual Student Confirmation)
  // ==========================================================================
  const checklist = Array.isArray(requirements.checklist) ? requirements.checklist : [];
  if (checklist.length > 0) {
    const uncheckedCount = checklist.filter((item) => !item.isChecked).length;

    if (uncheckedCount === 0) {
      checks.push({
        id: 'checklist_status',
        name: 'Personal Submission Checklist',
        category: 'manual',
        status: CHECK_STATUS.PASSED,
        measured: `All ${checklist.length} items checked`,
        configured: `${checklist.length} personal verification items`,
        explanation: 'All personal submission checklist items were confirmed by you.',
        remediation: null,
      });
    } else {
      checks.push({
        id: 'checklist_status',
        name: 'Personal Submission Checklist',
        category: 'manual',
        status: CHECK_STATUS.WARNING,
        measured: `${uncheckedCount} of ${checklist.length} items unchecked`,
        configured: `${checklist.length} personal verification items`,
        explanation: 'You have unchecked personal checklist items in Step 4.',
        remediation: 'Review and mark off personal checklist items in Step 4 before final download.',
      });
    }
  } else {
    checks.push({
      id: 'checklist_status',
      name: 'Personal Submission Checklist',
      category: 'manual',
      status: CHECK_STATUS.NOT_CHECKED,
      measured: '0 items',
      configured: 'No checklist items configured',
      explanation: 'No personal checklist items were defined.',
      remediation: null,
    });
  }

  // ==========================================================================
  // Compute Overall Status
  // ==========================================================================
  let overallStatus = CHECK_STATUS.PASSED;
  if (checks.some((c) => c.status === CHECK_STATUS.FAILED)) {
    overallStatus = CHECK_STATUS.FAILED;
  } else if (checks.some((c) => c.status === CHECK_STATUS.WARNING)) {
    overallStatus = CHECK_STATUS.WARNING;
  }

  return {
    overallStatus,
    metrics: {
      sizeBytes,
      sizeMB,
      pageCount,
      pages: pageDetails,
    },
    checks,
  };
}
