# Testing, Quality, Build, and Deployment Architecture

This document outlines the testing strategy, test corpus, build verification, and deployment architecture of ParisarLekhan.

---

## 1. Test Architecture Overview

All tests are authored for **Vitest** running in a Node.js test environment with path alias resolution (`@/*` &rarr; `./src/*`).

- **Test Framework**: Vitest 3.2.7
- **Test Command**: `npm test` (or `npx vitest run`)
- **Total Test Suites**: 22 passed (22 total)
- **Total Test Cases**: 199 passed (199 total)
- **Execution Duration**: ~5.1 seconds

---

## 2. Test Suite Inventory

| Test File (`tests/unit/`) | Primary Subsystem Under Test | Number of Tests | Focus & Key Scenarios |
| :--- | :--- | :---: | :--- |
| `complete-qa-release-verification.test.js` | Release verification & registry truthfulness | 14 | Verifies all 24 tools, input limits, and truthful status states |
| `concurrency-guard.test.js` | Tab-level concurrency controller | 1 | Single active heavy operation lock and rejection of second job |
| `crop-and-scan.test.js` | Crop PDF & Scan to PDF operations | 8 | CropBox coordinate mapping, page-scope cropping, B&W filters |
| `file-validator.test.js` | Binary intake validator & structure inspector | 14 | 0-byte check, magic bytes (%PDF, PNG, JPG, WebP), xref errors |
| `html-and-images-conversion.test.js` | HTML to PDF & JPG to PDF conversions | 8 | HTML sanitization, print CSS injection, image fit modes |
| `images.test.js` | Multi-image to PDF converter | 4 | Page aspect ratio preservation and multi-image embedding |
| `operations.test.js` | Core PDF operations (merge, split, organize) | 6 | Multi-PDF merging, page range splitting, thumbnail reordering |
| `overlays.test.js` | Vector text, page numbers, watermarks | 6 | Sequential page numbering, prefix/suffix, watermark angles |
| `page-selection-and-operations.test.js` | Page selection parser & range validator | 10 | Comma-separated ranges (`1,3,5-8`), invalid inputs, bounds |
| `pdf-to-office.test.js` | PDF to Word, PowerPoint, Excel engines | 9 | OpenXML package generation, layout extraction, table heuristics |
| `pipeline-integration.test.js` | End-to-end PDF to image conversion | 4 | Multi-page image rendering, ZIP archive packaging |
| `registry-and-helpers.test.js` | Tool registry, categories, error model | 9 | Slug lookup, `AppError` categories, filename sanitization |
| `resize-compress.test.js` | PDF resizer & compression honesty engine | 4 | A4/Letter rescaling, before/after compression comparison |
| `smart-assignment-adapter.test.js` | Smart Assignment integration adapter | 7 | File validation intake, session items, compilation pipeline |
| `smart-assignment-export.test.js` | Smart Assignment PDF compilation | 5 | Vector page preservation, image fitting, header stamps |
| `smart-assignment-health.test.js` | Pre-submission quality & health engine | 8 | Orientation consistency, page count, roll number validation |
| `smart-assignment-import.test.js` | Multi-file intake & adversarial rejections | 11 | Corrupt files, 0-byte files, extension mismatches, batch caps |
| `smart-assignment-organize.test.js` | Multi-source page reordering | 7 | Cross-document page resequencing, rotation, deletion |
| `smart-assignment-profiles.test.js` | Saved college profiles in localStorage | 12 | Schema V1 validation, storage quota fallback, profile CRUD |
| `smart-assignment-regression.test.js` | End-to-end regression & stress workflows | 5 | PDF-only assignments, mixed photos+PDFs, error recovery |
| `smart-assignment-shell.test.js` | Workflow state transitions & wizard steps | 4 | Step index bounds, navigation prerequisites |
| `smart-assignment-usability.test.js` | Accessibility & checklist helpers | 6 | Accessibility attributes, checklist completion tracking |

---

## 3. Test Fixture Strategy

In accordance with strict student privacy guidelines, **no real or confidential student documents are used in test fixtures.**

All test documents and image buffers are synthesized programmatically in-memory:
1. **Synthetic PDFs**: Generated using `PDFDocument.create()` from `pdf-lib` with known text strings, page counts, and bounding dimensions.
2. **Synthetic Image Buffers**: Generated with standard magic byte headers (e.g. `[0xFF, 0xD8, 0xFF]` for JPEG, `[0x89, 0x50, 0x4E, 0x47]` for PNG) and minimal valid byte structures.
3. **Corrupt & Adversarial Fixtures**: Created with truncated byte buffers, mismatched file extensions (e.g. plain text renamed to `.pdf`), and 0-byte allocations.

---

## 4. Build and Deployment Validation

### 4.1 Running Verification Checks
To verify the entire codebase prior to release or deployment, execute:

```bash
# 1. Run unit and integration tests
npm test

# 2. Run lint checks
npm run lint

# 3. Compile static production export
npm run build
```

### 4.2 Production Build Verification (`npm run build`)
- Next.js compiles the entire application with `output: 'export'`.
- Validates all page routes, generates 37 static HTML pages, and verifies that dynamic routes (`/tools/[tool]`) have matching static params generated from `TOOLS_REGISTRY`.
- All output artifacts are written to `out/`.

---

## 5. Untested Areas and Testing Boundaries

The following areas are intentionally not covered by automated headless Vitest tests due to Node.js environment boundaries:

1. **Physical Camera Hardware Interaction (`getUserMedia`)**:
   `navigator.mediaDevices.getUserMedia` requires a real video capture device and browser security prompt. The scanner operations are tested using synthetic canvas ImageData frames rather than live WebRTC streams.
2. **Browser Native Print Dialogs (`window.print()`)**:
   In `html-to-pdf-workspace.jsx`, triggering `iframe.contentWindow.print()` invokes the host OS print dialog, which cannot be simulated in headless Node.js without end-to-end browser drivers like Playwright or Puppeteer.
3. **High-Memory Mobile Heap Exhaustion**:
   Vitest runs under Node.js V8 with multi-gigabyte heap limits. Low-memory mobile browser heap constraints (e.g. mobile Safari tab killing at ~250 MB) must be verified through manual device testing.
