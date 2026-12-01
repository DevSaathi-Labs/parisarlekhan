# ParisarLekhan — Document Tools Architecture and Feasibility Plan

**Author:** Software Architecture & Document Processing Engineering  
**Status:** PROPOSED — PENDING APPROVAL  
**Date:** November 2026  
**Target Environment:** Pure client-side browser execution (Next.js App Router, React 19, JavaScript ES2024, Web Workers)

---

## 1. System Architecture Overview

ParisarLekhan operates under a strict privacy-first architecture: **100% browser-local document processing**. User documents never leave the local browser environment; no backend file uploads, cloud processing, or remote telemetry exist.

### 1.1 Shared Document-Processing Pipeline

The application maintains a single, unified document-processing core in `src/operations/`. Both single-purpose tools (`/tools/[tool]`) and the composite multi-page workflow (`/smart-assignment`) consume these exact same primitives.

```
                      +---------------------------------------+
                      |           Presentation Layer          |
                      |  /tools/[tool]   |  /smart-assignment |
                      +-------------------+-------------------+
                                          |
                                          v
                      +---------------------------------------+
                      |         File Validation Layer         |
                      |  src/utils/file-validator.js          |
                      |  - Magic number header checks         |
                      |  - Size & corruption verification     |
                      +---------------------------------------+
                                          |
                                          v
                      +---------------------------------------+
                      |   Core Shared Operations Engine       |
                      |   src/operations/                     |
                      |   - merge.js        - organize.js     |
                      |   - split.js        - rotate.js       |
                      |   - compress.js     - resize.js       |
                      |   - overlays.js     - crop.js         |
                      |   - images-to-pdf.js- pdf-to-images.js|
                      |   - scanner.js      - html-to-pdf.js  |
                      +---------------------------------------+
                             |                         |
                             v                         v
            +-------------------------------+   +-----------------------------+
            |      PDF Manipulation Core    |   |     Image & Render Core     |
            |      pdf-lib (v1.17.1)        |   |     pdfjs-dist (Worker)     |
            |      Low-level PDF syntax,    |   |     HTML5 Canvas 2D / WebGL |
            |      pages, dictionaries      |   |     OffscreenCanvas / jszip |
            +-------------------------------+   +-----------------------------+
                                          |
                                          v
                      +---------------------------------------+
                      |       Export & Lifecycle Layer        |
                      |  src/utils/file-download.js           |
                      |  - Blob instantiation                 |
                      |  - URL.createObjectURL management     |
                      |  - Synchronous URL.revokeObjectURL    |
                      +---------------------------------------+
```

---

## 2. Tool-to-Processing-Function Mapping

Every tool maps directly to tested, UI-agnostic functions in `src/operations/`. No processing logic is embedded inside React components.

| Tool Name | Route Slug | Processing Module | Primary Processing Function(s) | Underlying Engine |
| :--- | :--- | :--- | :--- | :--- |
| **Merge PDF** | `merge-pdf` | `src/operations/merge.js` | `mergePdfDocuments(files)` | `pdf-lib` |
| **Split PDF** | `split-pdf` | `src/operations/split.js` | `parsePageRange()`, `extractPages()`, `splitIntoGroups()` | `pdf-lib`, `jszip` |
| **Organize PDF** | `organize-pdf` | `src/operations/organize.js` | `organizePdfPages(file, newOrder)` | `pdf-lib` |
| **Rotate PDF** | `rotate-pdf` | `src/operations/rotate.js` | `rotatePdfPages(file, options)` | `pdf-lib` |
| **Compress PDF** | `compress-pdf` | `src/operations/compress.js` | `evaluateCompression(file)` | `pdf-lib` |
| **Resize PDF** | `resize-pdf` | `src/operations/resize.js` | `resizePdfPages(file, options)` | `pdf-lib` |
| **Crop PDF** | `crop-pdf` | `src/operations/crop.js` | `cropPdfPages(file, cropBoxes, options)` | `pdf-lib` |
| **Add Overlay / Edit** | `add-overlay` / `edit-pdf` | `src/operations/overlays.js` | `applyOverlaysToPdf(file, overlays)` | `pdf-lib` |
| **Add Page Numbers** | `add-page-numbers` | `src/operations/overlays.js` | `addPageNumbersToPdf(file, options)` | `pdf-lib` |
| **Add Watermark** | `add-watermark` | `src/operations/overlays.js` | `addWatermarkToPdf(file, options)` | `pdf-lib` |
| **Images to PDF** | `images-to-pdf` | `src/operations/images-to-pdf.js` | `convertImagesToPdf(images, options)` | `pdf-lib`, Canvas |
| **Scan to PDF** | `scan-to-pdf` | `src/operations/scanner.js` & `images-to-pdf.js` | `applyScanFilters()`, `convertImagesToPdf()` | Canvas 2D, MediaDevices |
| **PDF to Images** | `pdf-to-images` | `src/operations/pdf-to-images.js` | `convertPdfToImages(file, options)` | `pdfjs-dist`, Canvas, `jszip` |
| **HTML to PDF** | `html-to-pdf` | `src/operations/html-to-pdf.js` | `renderHtmlDocumentToPdf(html, options)` | CSS Paged Media / sandboxed iframe |
| **Smart Assignment** | `/smart-assignment` | `src/operations/smart-assignment/` | `compileAssignmentPdf(pages, meta)` | Reuses all above modules |

---

## 3. Dependency Decision Table

To prevent bundle bloat, security vulnerabilities, and licensing conflicts, every existing and proposed dependency is strictly evaluated:

| Library / Engine | Current Status | Purpose / Role | Bundle Impact | License | Architecture Recommendation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`pdf-lib`** (1.17.1) | Installed | PDF creation, merging, page copying, dictionary manipulation, box adjustments | ~300 KB (gzipped ~85 KB) | MIT | **RETAIN & MAXIMIZE**. Central PDF engine. |
| **`pdfjs-dist`** (4.10.38) | Installed | High-fidelity PDF rendering to HTML5 Canvas for previews and image exports | Dynamic worker (`pdf.worker.min.mjs`) | Apache-2.0 | **RETAIN**. Offloaded to Web Worker. |
| **`jszip`** (3.10.2) | Installed | Client-side ZIP bundle packaging for multi-page exports and batch splits | ~100 KB (gzipped ~30 KB) | MIT / GPLv3 dual | **RETAIN**. Lightweight, stable. |
| **DOMPurify** | Proposed | Strict sanitization of untrusted HTML inputs for `html-to-pdf` | ~20 KB (gzipped ~7 KB) | Apache-2.0 / MPL-2.0 | **APPROVED CONDITIONAL**. Mandatory for HTML security if raw HTML input is supported. |
| **`mammoth.js`** | Evaluated | DOCX to raw HTML structure extraction | ~150 KB | BSD-2-Clause | **REJECTED FOR CONVERSION**. Lacks layout, pagination, headers, columns, font metrics. Produces unfaithful conversions. |
| **`sheetjs` (xlsx)** | Evaluated | Spreadsheet data parsing | ~350 KB | Apache-2.0 | **REJECTED FOR PDF CONVERSION**. Extracts tabular grids but has no print-layout, margin, or chart rendering engine. |
| **`pptxgenjs`** | Evaluated | PPTX generation/manipulation | ~250 KB | MIT | **REJECTED FOR REVERSE CONVERSION**. Does not parse or reconstruct vector slides from PDF. |
| **LibreOffice WASM** | Evaluated | Headless LibreOffice compiled to WebAssembly for browser-side Office conversion | **>120 MB initial download**, extreme memory usage (>1.5 GB RAM) | LGPL / MPL | **REJECTED**. Unusable for mobile and standard student laptop browsers. |
| **Self-Hosted LibreOffice Server** | Evaluated | Backend conversion microservice (`soffice --headless`) | Infrastructure cost, maintenance, security attack surface | LGPL / MPL | **BLOCKED**. Violates zero-server upload and browser-local architectural mandate. |
| **Commercial SDKs (Apryse / PSPDFKit)** | Evaluated | Proprietary client-side Office/PDF conversion engine | Proprietary WASM blobs | Commercial ($8k–$25k+/yr) | **BLOCKED**. Prohibitive cost; violates open, accessible student platform charter. |

---

## 4. Comprehensive Feasibility Assessment

### 4.1 Crop PDF
- **Feasibility:** **HIGH (100% Browser Feasible)**
- **Proposed Implementation:**
  - Create `src/operations/crop.js`.
  - Load document via `PDFDocument.load(fileBytes)`.
  - For targeted pages, retrieve current bounding box via `page.getMediaBox()` and `page.getCropBox()`.
  - Calculate new coordinates: `x = crop.left`, `y = pageHeight - crop.top - crop.height`, `width = crop.width`, `height = crop.height`.
  - Apply `page.setCropBox(x, y, width, height)`. Optionally update `TrimBox` and `BleedBox`.
- **Critical PDF Spec Distinction:**
  - Changing `/CropBox` adjusts the viewing and printing viewport in standards-compliant PDF viewers.
  - The vector paths, text objects, and image streams outside the crop box **remain inside the PDF binary**. It does not perform destructive path clipping.
  - *UI Requirement:* The user interface must explicitly communicate: *"CropBox adjustment: Visually crops pages for viewing and printing. Content outside the crop box is hidden from display, but not permanently scrubbed from the file."*
- **Dependencies:** `pdf-lib` (already installed). No new dependencies.
- **Performance & Security:** Instantaneous (<150ms for 50 pages). Zero network activity.

---

### 4.2 Edit PDF (Redaction & Freeform Annotations)
- **Feasibility:** **MEDIUM-HIGH (Overlay & Annotation Mode Feasible; Arbitrary In-Place Text Editing Infeasible)**
- **Proposed Implementation:**
  - True arbitrary vector text editing (e.g., clicking on existing body text to retype a paragraph with font re-flowing) is impossible in pure JavaScript without commercial font engines.
  - Legitimate, useful client-side PDF editing consists of:
    1. Freeform text annotations (font, color, size, background).
    2. Image & signature stamps.
    3. Solid whiteout / blackout redaction rectangles (drawn over page coordinates).
    4. Freehand drawing / highlight paths.
  - Build `src/components/operations/edit-workspace.jsx` extending `src/operations/overlays.js`.
- **Dependencies:** `pdf-lib` (installed) + existing Canvas preview renderer.
- **Quality & Security:** Clean vector/image overlays rendered directly into page content stream.

---

### 4.3 Scan to PDF
- **Feasibility:** **HIGH (100% Browser Feasible)**
- **Proposed Implementation:**
  - Web camera capture via `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } })`.
  - Image staging canvas with client-side enhancement filters:
    - **Original Color:** Native camera capture.
    - **Grayscale:** Luminance conversion ($Y = 0.299R + 0.587G + 0.114B$).
    - **High-Contrast Document (B&W Scan):** Adaptive or fixed Otsu-style luminance thresholding for crisp printed text.
    - **Rotation & Framing:** 90° manual rotation and crop boundaries.
  - Generated pages are fed directly into `src/operations/images-to-pdf.js`.
- **Dependencies:** Native browser APIs (`MediaDevices`, `CanvasRenderingContext2D`), `pdf-lib`. No new dependencies.
- **Hardware & Browser Compatibility:** Modern Chrome, Edge, Firefox, Safari (iOS requires user gesture; camera permissions handled with clear state guidance).

---

### 4.4 HTML to PDF
- **Feasibility:** **MEDIUM (Feasible via Sandboxed Print CSS or Headless SVG/Canvas)**
- **Proposed Implementation:**
  - Two architectural models evaluated:
    - *Model A (Native Vector Print CSS):* Render HTML inside an isolated, invisible `<iframe>` using `@page { size: A4; margin: 15mm; }` and trigger `iframe.contentWindow.print()`. Produces pristine, 100% vector, selectable text, but relies on browser system print dialog.
    - *Model B (Direct File Download via Canvas/PDF-Lib):* Render DOM elements to Canvas (using standard HTML Canvas/SVG foreignObject) and assemble via `images-to-pdf`. Produces direct download, but rasterizes text (non-selectable).
  - *Recommended Architecture:* Hybrid approach — Provide structured Markdown/Rich-Text editor with Print CSS layout preview, and direct PDF generation using vector text placement or sandboxed print view.
- **Security Mandate:**
  - Untrusted HTML input poses extreme XSS and data-exfiltration risks.
  - The iframe MUST be configured with: `sandbox="allow-modals"` (disallowing `allow-scripts`, `allow-same-origin`, and `allow-top-navigation`).
  - If parsing raw HTML strings, enforce strict sanitization via `DOMPurify` before insertion.

---

### 4.5 Office Document Conversions (Word, PowerPoint, Excel to PDF)
- **Feasibility:** **BLOCKED BY TECHNICAL LIMITATIONS**
- **Detailed Findings:**
  1. **Word to PDF (`.docx`):**
     - Modern DOCX documents are zipped OpenXML packages.
     - Accurate conversion requires computing font metrics, line-breaking algorithms, word hyphenation, multi-column balancing, floating image anchor positioning, table cell auto-sizing, and headers/footers across page boundaries.
     - Pure JavaScript libraries (`mammoth.js`, `docx-preview`) do not render a printable page layout. They extract unstructured HTML that strips margins, page breaks, and exact alignments.
     - Presenting extracted HTML as "Word to PDF" produces severely deformed, unprofessional documents.
  2. **PowerPoint to PDF (`.pptx`):**
     - PPTX relies on complex shape geometries, theme palettes, master slide inheritance, and custom text containers.
     - No browser-side JavaScript engine exists that can render PPTX slides into PDF vector pages faithfully.
  3. **Excel to PDF (`.xlsx`):**
     - Spreadsheets require evaluating formulas, determining print boundaries, scaling sheets to fit page widths, handling merged headers, and rendering embedded charts.
     - Merely dumping sheet cells to an HTML table truncates wide datasets and drops all visual formatting.
- **Engine Alternatives Evaluated:**
  - *LibreOffice WASM:* Exceeds 120 MB compressed download. Takes 15–30 seconds to initialize WebAssembly memory space. Causes frequent browser tab crashes on devices with <8 GB RAM.
  - *Self-Hosted LibreOffice Microservice:* Violates core mandate (zero document upload to servers). Adds ongoing server hosting fees ($300–$1,200/year), cold-start latencies, queue management, and server security liabilities (CVEs in document parsers).
  - *Commercial WASM SDKs (Apryse / PSPDFKit):* Prohibitive annual licensing ($8,000 to $25,000+). Unviable for an open educational utility.
- **Architectural Decision:** **BLOCKED**. ParisarLekhan will not advertise or implement fake or distorted Office conversions. Users will receive clear educational guidance recommending native Office/Google Docs "Save as PDF".

---

### 4.6 Reverse Conversions (PDF to Word, PowerPoint, Excel)
- **Feasibility:** **BLOCKED BY TECHNICAL LIMITATIONS**
- **Detailed Findings:**
  1. **PDF to Word:** PDFs do not store paragraphs, headers, or word wraps—they store absolute coordinate drawing operations (`(Hello) 10 200 Td`). Reconstructing semantic DOCX paragraphs and tables requires complex Document Layout Analysis (DLA) machine learning models. Naive text extraction generates thousands of disconnected, uneditable text frames.
  2. **PDF to PowerPoint:** Sticking a full-page raster image of a PDF page onto a blank PPTX slide is deceptive; it is not an editable presentation.
  3. **PDF to Excel:** Table detection algorithms (e.g. CascadeTabNet, Lattice/Stream heuristics) require significant native dependencies (OpenCV/Python) not viable in lightweight client-side JS.
- **Architectural Decision:** **BLOCKED**.

---

## 5. File Change and Implementation Plan

### 5.1 New Operation Modules to Create
1. `src/operations/crop.js`: Core PDF crop logic manipulating `/CropBox` and `/MediaBox` via `pdf-lib`.
2. `src/operations/scanner.js`: Camera stream acquisition, canvas frame capture, and image filter processing.
3. `src/operations/html-to-pdf.js`: Sandboxed iframe DOM creation and print styling utilities.

### 5.2 Existing Files to Modify
1. `src/config/tools.js`:
   - Register `crop-pdf` (`status: 'available'`).
   - Register `scan-to-pdf` (`status: 'available'`).
   - Register `edit-pdf` (`status: 'available'`, clearly labeled as *Annotate & Redact*).
   - Register `html-to-pdf` (`status: 'available'`).
   - Update `protect-pdf`, `word-to-pdf`, `powerpoint-to-pdf`, `excel-to-pdf`, `pdf-to-word`, etc., with truthful status descriptions explaining architectural constraints.
2. `src/app/tools/[tool]/page.jsx`:
   - Add route mappings for new workspace components: `<CropWorkspace />`, `<ScanWorkspace />`, `<EditWorkspace />`, `<HtmlToPdfWorkspace />`.
3. `src/components/operations/`:
   - Create `crop-workspace.jsx` & `crop-workspace.module.css`.
   - Create `scan-workspace.jsx` & `scan-workspace.module.css`.
   - Create `edit-workspace.jsx` & `edit-workspace.module.css`.
   - Create `html-to-pdf-workspace.jsx` & `html-to-pdf-workspace.module.css`.
4. `src/utils/file-validator.js`:
   - Add format validation rules for scanner capture inputs and HTML text payloads.

### 5.3 Automated Test Suites to Add
1. `tests/unit/crop.test.js`:
   - Crop box coordinate calculations.
   - Negative/out-of-bounds crop values.
   - Multi-page selective cropping.
   - Preservation of original page content streams.
2. `tests/unit/scanner.test.js`:
   - Image filter transformations (grayscale, contrast, thresholding).
   - Canvas-to-blob generation.
3. `tests/unit/html-to-pdf.test.js`:
   - HTML sanitization and script stripping.
   - Print CSS rule validation.

---

## 6. Implementation Sequence & Milestones

Execution will proceed in four disciplined phases:

```
+-------------------------------------------------------------------------------+
| PHASE 1: Core PDF Manipulation Extensions                                     |
| - Implement src/operations/crop.js                                            |
| - Build tests/unit/crop.test.js                                               |
| - Build CropWorkspace UI component with visual boundary controls             |
| - Register crop-pdf in tools registry & dynamic route                         |
+-------------------------------------------------------------------------------+
                                        |
                                        v
+-------------------------------------------------------------------------------+
| PHASE 2: Standalone Scan to PDF Tool                                          |
| - Implement src/operations/scanner.js (Filters: Color, Grayscale, High-B&W)   |
| - Integrate with existing src/operations/images-to-pdf.js                     |
| - Build ScanWorkspace UI with camera viewport and upload fallback             |
| - Unit tests for image filtering algorithms                                   |
+-------------------------------------------------------------------------------+
                                        |
                                        v
+-------------------------------------------------------------------------------+
| PHASE 3: Dedicated Edit & Redaction Workspace                                 |
| - Extend src/operations/overlays.js to support redaction bounding boxes       |
| - Build EditWorkspace UI with interactive text stamping and whiteout tools   |
| - Verify transparent vs solid overlay rendering                               |
+-------------------------------------------------------------------------------+
                                        |
                                        v
+-------------------------------------------------------------------------------+
| PHASE 4: Sandboxed HTML to PDF Generation                                     |
| - Implement src/operations/html-to-pdf.js with strict sandboxing              |
| - Build HtmlToPdfWorkspace UI with live layout preview and print styling      |
| - Security tests verifying script execution prevention                        |
+-------------------------------------------------------------------------------+
```

---

## 7. Quality Standards & Acceptance Criteria

Every new tool must satisfy these rigorous acceptance criteria before merging:

1. **Zero Server Telemetry / Zero Cloud Upload:**
   - Network inspector confirms 0 HTTP POST/PUT requests containing document data during all operations.
2. **Deterministic Output & Memory Management:**
   - All `URL.createObjectURL` references are tracked and explicitly revoked upon document replacement or unmount.
   - Canvas buffers are garbage-collected; zero memory leaks across repeated runs.
3. **Accessibility Compliance:**
   - All interactive controls (crop selectors, camera triggers, sliders) are keyboard operable with visible focus rings and WCAG 2.1 AA contrast ratios.
4. **Automated Test Coverage:**
   - 100% of new operation functions covered by unit tests in `tests/unit/`.
   - Full Vitest suite passes (`npm test`).
5. **Truth in Advertising:**
   - No feature promises capabilities beyond its technical implementation (e.g. Crop explicitly discloses visual vs destructive clipping; Edit explicitly discloses overlay/redaction vs vector text rewriting).
   - Infeasible Office conversion tools display transparent, educational notices explaining why local privacy prohibits server-side conversion.
