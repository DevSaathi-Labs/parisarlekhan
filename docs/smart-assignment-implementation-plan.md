# ParisarLekhan — Smart Assignment Implementation Plan

**Target Feature**: Smart Assignment (Unified Student Homework & Submission Builder)  
**Architecture**: 100% Client-Side In-Browser Execution (Zero Server Uploads)  
**Target Audience**: Students, researchers, and educators assembling course submissions from mixed sources  

---

## 1. Scope and Non-Goals

### In-Scope (v1 Capabilities):
- **Heterogeneous Intake**: Accept a mixture of phone photos (`.jpg`, `.jpeg`, `.png`, `.webp`) and existing PDF documents in a single dropzone.
- **Normalized In-Memory Page Manifest**: Convert all incoming sources into a flat, ordered list of pages with lazy thumbnail previews.
- **Visual Page Organization**: Interactive thumbnail grid to reorder pages (drag/up/down), rotate individual crooked camera scans (90° increments), and exclude/delete accidental blank pages.
- **Student Submission Header & Stamping**: Optional clean header/footer overlay on pages with:
  - Student Name
  - Roll Number / Student ID
  - Course / Subject Code
  - Assignment Title
  - Dynamic Page Numbering (`Page X of Y`)
- **Versioned Local Student Profile Presets**: Store student identity details (Name, Roll No, Course) in `localStorage` under a validated, versioned schema (`v: 1`) so students do not need to retype them for every assignment.
- **Submission Readiness Checks**: Pre-flight verification against standard university LMS portal constraints:
  - File size check against preset portal caps (e.g. 5 MB, 10 MB, 20 MB).
  - Page orientation check (flagging sideways or inverted pages).
  - Total page count sanity check.
- **Unified Single-File Export**: Output compilation into a standardized A4 or Letter PDF with strict before/after byte reporting and instant download.

### Non-Goals (Explicitly Out of Scope for v1):
- No server-side storage or database synchronization of assignments.
- No direct automated upload or login to third-party university LMS APIs (Canvas, Blackboard, Moodle).
- No OCR (Optical Character Recognition) text transcription libraries (avoids massive WASM bundle bloat).
- No unverified claims of "official acceptance" by specific universities; checks report only verifiable mechanical metrics.

---

## 2. Reusable Code Identified in the Audit

The implementation will directly reuse the production-hardened primitives already present in the codebase:

| Capability | Existing Function / Component | File Path |
| :--- | :--- | :--- |
| **File Intake & Validation** | `validateInputFile`, `validateBatchQueue` | [`src/utils/file-validator.js`](file:///d:/OneDrive/Desktop/parisarlekhan/src/utils/file-validator.js) |
| **PDF Inspection & Worker** | `inspectPdfStructure`, `getPdfjs` | [`src/utils/file-validator.js`](file:///d:/OneDrive/Desktop/parisarlekhan/src/utils/file-validator.js), [`src/utils/pdf-loader.js`](file:///d:/OneDrive/Desktop/parisarlekhan/src/utils/pdf-loader.js) |
| **Image Processing & Sizing** | `processImageForPdf` | [`src/operations/images-to-pdf.js`](file:///d:/OneDrive/Desktop/parisarlekhan/src/operations/images-to-pdf.js) |
| **PDF Rendering to Images** | `renderPageToImageBlob` | [`src/operations/pdf-to-images.js`](file:///d:/OneDrive/Desktop/parisarlekhan/src/operations/pdf-to-images.js) |
| **PDF Merging & Structure** | `mergePdfDocuments` | [`src/operations/merge.js`](file:///d:/OneDrive/Desktop/parisarlekhan/src/operations/merge.js) |
| **Page Rotation** | `rotatePdfPages` | [`src/operations/rotate.js`](file:///d:/OneDrive/Desktop/parisarlekhan/src/operations/rotate.js) |
| **Page Extraction & Slicing** | `extractPages` | [`src/operations/split.js`](file:///d:/OneDrive/Desktop/parisarlekhan/src/operations/split.js) |
| **Header & Number Stamping** | `addTextOverlay`, `addPageNumbers` | [`src/operations/overlays.js`](file:///d:/OneDrive/Desktop/parisarlekhan/src/operations/overlays.js) |
| **Structural & Raster Optimization** | `compressPdf` | [`src/operations/compress.js`](file:///d:/OneDrive/Desktop/parisarlekhan/src/operations/compress.js) |
| **Safe Download & Revocation** | `triggerBlobDownload`, `sanitizeFilename` | [`src/utils/download-helper.js`](file:///d:/OneDrive/Desktop/parisarlekhan/src/utils/download-helper.js) |
| **Tab Concurrency Protection** | `concurrencyGuard` | [`src/utils/concurrency-guard.js`](file:///d:/OneDrive/Desktop/parisarlekhan/src/utils/concurrency-guard.js) |
| **Standard UI Blocks** | `Button`, `Icon`, `StatusBadge`, `ResultPanel` | `src/components/common/`, `src/components/operations/` |

---

## 3. Data-Flow Architecture

```
[ User Files (PDFs + Phone Images) ]
                  │
                  ▼
   [ Smart Intake & Validation ]
   Checks signatures, size bounds, 0-byte files
                  │
                  ▼
       [ In-Memory Page Manifest ]
   Normalizes every page: { id, source, pageNum, rotation, isExcluded }
                  │
                  ▼
    [ Interactive Assignment Workspace ]
   - Lazy thumbnail rendering (<canvas> cleanup)
   - Visual reordering (drag / move up / move down)
   - Individual page rotation (90° increments)
   - Student details form (Name, Roll No, Subject)
   - Pre-flight LMS submission checks (Size, Page Count)
                  │
                  ▼
      [ Compilation Pipeline Engine ]
   1. Convert single images to standard PDF pages
   2. Extract active pages from source PDFs with rotation
   3. Merge all elements into continuous document
   4. Apply student header & dynamic page numbering
   5. If size exceeds LMS threshold, offer optional optimization
                  │
                  ▼
         [ Output Verification ]
   Inspect output Blob, verify byte count, load in pdf-lib
                  │
                  ▼
       [ Result Panel & Download ]
   Triggers instant download & revokes Object URL
```

---

## 4. Proposed Feature Structure

Following ParisarLekhan's modular architecture:

```
src/
├── operations/
│   └── smart-assignment.js             <-- Core compilation pipeline
├── components/
│   └── operations/
│       ├── smart-assignment-workspace.jsx       <-- Interactive student workspace
│       ├── smart-assignment-workspace.module.css<-- Accessible responsive styles
│       └── student-profile-modal.jsx            <-- Profile preset manager
├── utils/
│   └── student-profile-storage.js      <-- Versioned localStorage manager
tests/
└── unit/
    └── smart-assignment.test.js        <-- Unit and integration pipeline tests
```

---

## 5. State and File Lifecycle

1. **Intake State (`idle` / `validating`)**:
   - Accepts multiple files. Drops non-conforming or duplicate files with explicit rejection feedback.
2. **Page Manifest Assembly**:
   - Each input file is parsed:
     - For images: generates a 1-page entry with an image data object URL.
     - For PDFs: iterates `1..doc.numPages`, queuing lazy thumbnail generation.
3. **Workspace Configuration (`ready`)**:
   - Student arranges pages, rotates sideways scans, and inputs metadata.
4. **Processing State (`processing`)**:
   - Acquires tab concurrency lock (`concurrencyGuard.acquireLock('smart-assignment')`).
   - Progress reported at distinct pipeline stages: `Preparing pages...`, `Merging documents...`, `Applying header stamps...`, `Verifying output...`.
5. **Success State (`success`)**:
   - Releases lock. Displays `ResultPanel` showing final size, page count, and download button.
6. **Cleanup Hook**:
   - On component unmount or reset: revokes all in-flight thumbnail Object URLs, clears canvas contexts, and destroys PDF.js document instances.

---

## 6. Student Profile Storage Schema

To preserve privacy while enhancing convenience, student identity presets are stored locally in the browser under strict versioned validation.

```json
{
  "version": 1,
  "updatedAt": "2026-11-27T18:15:00.000Z",
  "profile": {
    "studentName": "Aarav Sharma",
    "studentId": "2024-CS-042",
    "courseName": "Data Structures & Algorithms",
    "assignmentTitle": "Assignment 3 — Balanced Trees"
  },
  "preferences": {
    "pageSize": "A4",
    "headerPosition": "top-right",
    "numberingFormat": "page-x-of-y",
    "maxPortalSizeMb": 10
  }
}
```

**Safety Invariant**: No document content, filenames, or file binaries are ever written to `localStorage`. Only the explicit text fields in the above schema are stored.

---

## 7. Submission Checks and Limitations

The workflow runs explicit, truthful pre-flight checks:

1. **LMS File Size Guard**:
   - Evaluates total output bytes against configured portal ceilings (e.g. 10 MB or 20 MB).
   - If exceeded, flags a warning: `"Output is 14.2 MB. Your selected portal ceiling is 10 MB."` Offers structural optimization or JPEG downsampling.
2. **Page Orientation Audit**:
   - Scans page rotation metadata; flags pages that are rotated 90° or 270° so students don't submit upside-down homework.
3. **Missing Header Alert**:
   - If header stamping is enabled but Student Name or ID is left blank, highlights the field before processing.
4. **Honest Limitations Disclosure**:
   - The UI states clearly: *"Checks verify size and formatting bounds. Verify your institution's specific portal requirements before final submission."*

---

## 8. Testing Plan

A new test suite (`tests/unit/smart-assignment.test.js`) will be created covering:
- **Mixed File Ingestion**: Simultaneous ingestion of 2 synthetic PDFs and 3 PNG/JPEG image files.
- **Page Resequencing & Exclusions**: Removing pages 2 and 4, reversing remainder, and asserting final page order.
- **Scan Rotation**: Rotating a landscape scan by 90° and verifying output PDF orientation.
- **Student Header Stamping**: Asserting correct text injection (Name, ID, Page numbers) into PDF content streams.
- **LMS Threshold Checks**: Boundary testing output size against 5 MB, 10 MB, and 20 MB limits.
- **Profile Storage Validator**: Testing schema migration, corrupted storage recovery, and sanitization.

---

## 9. Known Risks & Quality Release Gates

1. **Mobile Canvas Out-of-Memory Risk**:
   - *Risk*: Multiple large smartphone photos (12MP+) drawn to simultaneous full-size canvases can exceed mobile RAM.
   - *Mitigation*: Strictly downscale thumbnails to 140px width; release canvas width/height to 0 immediately after drawing.
2. **Release Quality Gates**:
   - Clean install using existing lockfile.
   - `npm test` passes with 100% success (all existing 56 tests + new Smart Assignment tests).
   - `npm run lint` passes with 0 warnings or errors.
   - `npm run build` succeeds with static HTML export (`out/`).
   - Zero document data emitted over network or stored in browser cache.
