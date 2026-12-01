# Document Processing Architecture and Tool Capability Matrix

This document details the real 13-stage document processing pipeline in ParisarLekhan and provides an evidence-based capability matrix for all 24 tools.

---

## 1. The 13-Stage Document Processing Pipeline

Every document processing task follows a strict, defensive pipeline executing 100% within the browser tab:

```mermaid
sequenceDiagram
    autonumber
    actor User as User / Student
    participant Drop as FileDropzone (UI)
    participant Val as file-validator.js
    participant Guard as concurrency-guard.js
    participant Engine as pdf-lib / pdfjs-dist / jszip
    participant Down as download-helper.js

    User->>Drop: Drag-and-drop or select file
    Drop->>Val: validateBatchQueue(currentFiles, incomingFiles)
    Val->>Val: Check 0-byte, extension, batch size & 4-byte magic signature
    Val-->>Drop: Return { validFiles, rejected }
    
    User->>Drop: Click Process Action
    Drop->>Guard: concurrencyGuard.acquire(jobName)
    Note over Guard: Rejects if activeJobCount >= 1
    
    Drop->>Engine: Execute Operation (ArrayBuffer / Canvas)
    Engine->>Engine: Transform vector streams / generate OpenXML ZIP
    Engine-->>Drop: Return output { blob, pageCount }
    
    Drop->>Guard: concurrencyGuard.release(jobName)
    Drop->>Down: triggerBlobDownload(blob, filename)
    Down->>User: URL.createObjectURL -> click <a download> -> URL.revokeObjectURL
```

### Stage 1: File Intake
- **Source File**: [`src/components/common/file-dropzone.jsx`](../../src/components/common/file-dropzone.jsx)
- **Function**: `handleDrop` and `handleInputChange`
- **Mechanism**: Captures native browser `File` objects from `e.dataTransfer.files` or `<input type="file">`. Files remain in memory as `File` instances without writing to disk or uploading.

### Stage 2: Binary Header & File Validation
- **Source File**: [`src/utils/file-validator.js`](../../src/utils/file-validator.js)
- **Functions**: `validateInputFile` and `validateBatchQueue`
- **Validation Sequence**:
  1. **Zero-Byte Check**: `file.size === 0` rejected (`ERR_EMPTY_FILE`).
  2. **File Size Cap**: `file.size > LIMITS.MAX_FILE_SIZE_BYTES` (50 MB) rejected (`ERR_FILE_TOO_LARGE`).
  3. **Extension Check**: Verifies filename against allowed extensions.
  4. **Binary Magic Bytes**: Reads `file.slice(0, 8).arrayBuffer()`:
     - PDF: `0x25, 0x50, 0x44, 0x46` (`%PDF`)
     - PNG: `0x89, 0x50, 0x4E, 0x47`
     - JPEG: `0xFF, 0xD8, 0xFF`
     - WebP: `0x52, 0x49, 0x46, 0x46` (`RIFF`)
  5. **Batch Limits**: Enforces combined maximum batch size (100 MB) and max file count (20).

### Stage 3: PDF Document Loading & Structure Inspection
- **Source File**: [`src/utils/file-validator.js`](../../src/utils/file-validator.js)
- **Function**: `inspectPdfStructure(arrayBuffer, pdfjsLib)`
- **Mechanism**: Calls `pdfjsLib.getDocument({ data: arrayBuffer }).promise`. Detects password encryption (`ERR_PASSWORD_PROTECTED`), corrupt xref tables (`ERR_PDF_PARSE_FAILED`), and verifies page count `<= LIMITS.MAX_PAGE_COUNT` (300 pages).

### Stage 4: PDF.js Initialization and Worker Configuration
- **Source File**: [`src/utils/pdf-loader.js`](../../src/utils/pdf-loader.js)
- **Function**: `getPdfjs()`
- **Mechanism**: Dynamically imports `pdfjs-dist` on the client. Sets:
  ```javascript
  pdfjs.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';
  ```
  Points directly to the pinned worker script in [`public/workers/pdf.worker.min.mjs`](../../public/workers/pdf.worker.min.mjs). **No external CDN dependencies are invoked.**

### Stage 5: Vector Document Manipulation (`pdf-lib`)
- **Source Files**: [`src/operations/merge.js`](../../src/operations/merge.js), [`src/operations/split.js`](../../src/operations/split.js), [`src/operations/crop.js`](../../src/operations/crop.js), [`src/operations/rotate.js`](../../src/operations/rotate.js), [`src/operations/resize.js`](../../src/operations/resize.js)
- **Mechanism**: Loads documents via `PDFDocument.load(arrayBuffer, { ignoreEncryption: false })`. Uses `copyPages` and `addPage` to preserve original vector content, fonts, and page aspect ratios without rasterization.
- **CropBox vs. MediaBox**: In `crop.js`, adjusts `page.setCropBox(x, y, width, height)`. Preserves the underlying `MediaBox` and vector data while updating the visual viewing viewport.

### Stage 6: Image Decoding & Transformation
- **Source File**: [`src/operations/images-to-pdf.js`](../../src/operations/images-to-pdf.js)
- **Function**: `processImageForPdf(imageFile, pdfDoc, options)`
- **Mechanism**: Reads images into ArrayBuffers, determines format via magic bytes, and embeds via `pdfDoc.embedJpg` or `pdfDoc.embedPng`. Calculates aspect-preserving dimensions (`contain`, `fill`, `original`) against target page presets (A4 or US Letter).

### Stage 7: Office and HTML Conversion Pipelines
- **Office Conversion**: [`src/operations/pdf-to-office.js`](../../src/operations/pdf-to-office.js) and [`src/operations/office/`](../../src/operations/office/)
  - Uses `pdfjs-dist` text item coordinates (`transform[4]`, `transform[5]`) in `pdf-layout-extractor.js`.
  - Reconstructs semantic headings, paragraphs, bullet lists, and tables via Y-coordinate clustering.
  - Generates OpenXML XML structures (`word/document.xml`, `ppt/slides/slide1.xml`, `xl/worksheets/sheet1.xml`).
  - Packages valid OpenXML ZIP files locally using `jszip`.
- **HTML Conversion**: [`src/operations/html-to-pdf.js`](../../src/operations/html-to-pdf.js)
  - Sanitizes HTML strings (strips `<script>`, `<iframe>`, `onclick`, `javascript:` protocols).
  - Injects print CSS (`@page { size: ...; margin: ... }`).
  - Compiles vector paragraphs, headings, and lists into PDF pages via `pdf-lib`.

### Stage 8: Page Selection & Indexing
- **Source File**: [`src/utils/page-selection.js`](../../src/utils/page-selection.js)
- **Functions**: `parsePageSelection(input, maxPages)` and `formatPageRanges(pages)`
- **Mechanism**: Parses strings like `1, 3, 5-8`. Enforces 1-based indexing, validates ranges (`start <= end <= maxPages`), deduplicates page numbers, and preserves natural ascending order.

### Stage 9: Operation Scheduling & Concurrency Guard
- **Source File**: [`src/utils/concurrency-guard.js`](../../src/utils/concurrency-guard.js)
- **Object**: `concurrencyGuard`
- **Mechanism**: Maintains `activeJobCount`. When `acquire()` is called, throws `AppError('Another document operation is currently in progress')` if a job is running. `release()` is guaranteed via `finally` blocks across all workspaces.

### Stage 10: Worker Message Handling & Lifecycles
- PDF.js delegates parsing, font decoding, and stream decompression to its dedicated Web Worker (`pdf.worker.min.mjs`). PDF.js communicates internally over `MessageChannel`.
- Heavy vector operations (`pdf-lib`) execute asynchronously on microtask ticks within the main thread, bounded by the concurrency guard.

### Stage 11: Output Validation
- Operations verify that generated Blobs have `size > 0` and valid MIME types before presenting the download button.
- In `compress.js`, the output size is strictly compared against `originalSize`. If `compressedSize >= originalSize`, the system honestly reports `isSmaller: false` and offers the user the original file without degradation.

### Stage 12: Blob URL Generation & Revocation
- **Source File**: [`src/utils/download-helper.js`](../../src/utils/download-helper.js)
- **Function**: `triggerBlobDownload(blob, filename)`
- **Mechanism**:
  ```javascript
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = sanitizeFilename(filename);
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(objectUrl);
  }, 200);
  ```
  Guarantees Object URLs are revoked immediately after triggering the browser download prompt, preventing memory leaks.

### Stage 13: Error Handling & Cancellation
- **Source File**: [`src/utils/error-model.js`](../../src/utils/error-model.js)
- **Class**: `AppError`
- **Categories**: `VALIDATION`, `UNSUPPORTED`, `PROCESSING`, `CANCELLATION`, `UNEXPECTED`.
- Surfaces safe, actionable instructions to users while logging non-sensitive diagnostic codes (`ERR_INVALID_SIGNATURE`, `ERR_EMPTY_FILE`) in development.

---

## 2. Tool Capability Matrix

| Tool Name | Route | UI Component | Processing Function | Formats In &rarr; Out | Engines | Execution | Worker Used? | Tests | Status | Limitations |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Merge PDF** | `/tools/merge-pdf` | `MergeWorkspace` | `mergePdfDocuments` | `.pdf` &rarr; `.pdf` | `pdf-lib` | 100% Browser | PDF.js (preview) | `operations.test.js` | **Available** | Max 20 files, 100 MB combined batch |
| **Split PDF** | `/tools/split-pdf` | `SplitWorkspace` | `splitPdfDocument` | `.pdf` &rarr; `.pdf` | `pdf-lib` | 100% Browser | PDF.js (preview) | `operations.test.js` | **Available** | Must leave at least 1 page |
| **Organize PDF** | `/tools/organize-pdf`| `OrganizeWorkspace`| `reorganizePdfDocument`| `.pdf` &rarr; `.pdf` | `pdf-lib`, `pdfjs-dist` | 100% Browser | PDF.js (thumbnails)| `operations.test.js` | **Available** | Cannot delete last remaining page |
| **Rotate PDF** | `/tools/rotate-pdf` | `RotateWorkspace` | `rotatePdfPages` | `.pdf` &rarr; `.pdf` | `pdf-lib` | 100% Browser | PDF.js (preview) | `operations.test.js` | **Available** | 90°, 180°, 270° increments |
| **Compress PDF** | `/tools/compress-pdf`| `CompressWorkspace`| `compressPdfDocument` | `.pdf` &rarr; `.pdf` | `pdf-lib` | 100% Browser | No | `resize-compress.test.js`| **Available** | Structural stream optimization only |
| **Resize PDF** | `/tools/resize-pdf` | `ResizeWorkspace` | `resizePdfPages` | `.pdf` &rarr; `.pdf` | `pdf-lib` | 100% Browser | PDF.js (preview) | `resize-compress.test.js`| **Available** | A4 and US Letter presets |
| **Crop PDF** | `/tools/crop-pdf` | `CropWorkspace` | `cropPdfPages` | `.pdf` &rarr; `.pdf` | `pdf-lib` | 100% Browser | PDF.js (canvas) | `crop-and-scan.test.js` | **Available** | Adjusts CropBox; not permanent redaction |
| **Edit PDF** | `/tools/edit-pdf` | `EditWorkspace` | `addTextOverlay`, `addImageOverlay` | `.pdf` &rarr; `.pdf` | `pdf-lib`, Canvas | 100% Browser | PDF.js (canvas) | `overlays.test.js` | **Available** | Places overlays; does not reflow embedded text |
| **Add Page Numbers**| `/tools/add-page-numbers`| `PageNumbersWorkspace`| `addPageNumbers` | `.pdf` &rarr; `.pdf` | `pdf-lib` | 100% Browser | PDF.js (preview) | `overlays.test.js` | **Available** | Standard 14 PDF fonts |
| **Add Watermark**| `/tools/add-watermark`| `WatermarkWorkspace`| `addTextOverlay`, `addImageOverlay`| `.pdf` &rarr; `.pdf` | `pdf-lib` | 100% Browser | PDF.js (preview) | `overlays.test.js` | **Available** | Custom rotation & opacity |
| **Protect PDF** | `/tools/protect-pdf` | `ProtectPdfNotice` | None (Notice only) | `.pdf` | None | N/A | No | `complete-qa...test.js` | **Unavailable**| Requires verified AES-256 pure JS |
| **Extract Pages**| `/tools/extract-pages`| `SplitWorkspace` | `splitPdfDocument` | `.pdf` &rarr; `.pdf` | `pdf-lib` | 100% Browser | PDF.js (preview) | `operations.test.js` | **Available** | Shares implementation with Split PDF |
| **Remove Pages** | `/tools/remove-pages` | `OrganizeWorkspace`| `removePdfPages` | `.pdf` &rarr; `.pdf` | `pdf-lib` | 100% Browser | PDF.js (thumbnails)| `operations.test.js` | **Available** | Shares implementation with Organize PDF |
| **JPG to PDF** | `/tools/jpg-to-pdf` | `ImagesToPdfWorkspace`| `convertImagesToPdf` | Images &rarr; `.pdf` | `pdf-lib`, Canvas | 100% Browser | No | `images.test.js` | **Available** | JPEG, PNG, WebP inputs |
| **Word to PDF** | `/tools/word-to-pdf` | `ToolShell` | Blocked | `.docx` &rarr; `.pdf`| None | N/A | No | `registry...test.js` | **Unavailable**| Requires server Word rendering engine |
| **PowerPoint to PDF**| `/tools/powerpoint-to-pdf`| `ToolShell` | Blocked | `.pptx` &rarr; `.pdf`| None | N/A | No | `registry...test.js` | **Unavailable**| Requires server presentation rendering engine |
| **Excel to PDF** | `/tools/excel-to-pdf`| `ToolShell` | Blocked | `.xlsx` &rarr; `.pdf`| None | N/A | No | `registry...test.js` | **Unavailable**| Requires server spreadsheet rendering engine |
| **HTML to PDF** | `/tools/html-to-pdf` | `HtmlToPdfWorkspace`| `convertHtmlToPdf` | `.html` &rarr; `.pdf` | `pdf-lib`, iframe | 100% Browser | No | `html-and-images...test.js`| **Available**| Client-safe vector parsing & print CSS |
| **Scan to PDF** | `/tools/scan-to-pdf` | `ScanWorkspace` | `captureStreamFrame`, `convertImagesToPdf`| Camera &rarr; `.pdf` | Canvas, `pdf-lib` | 100% Browser | No | `crop-and-scan.test.js` | **Available** | Requires device camera permissions |
| **PDF to JPG** | `/tools/pdf-to-jpg` | `PdfToImagesWorkspace`| `convertPdfToImages` | `.pdf` &rarr; `.jpg`/`.zip`| `pdfjs-dist`, Canvas | 100% Browser | Yes (PDF.js) | `pipeline...test.js` | **Available** | Single JPG or packaged ZIP archive |
| **PDF to PNG** | `/tools/pdf-to-png` | `PdfToImagesWorkspace`| `convertPdfToImages` | `.pdf` &rarr; `.png`/`.zip`| `pdfjs-dist`, Canvas | 100% Browser | Yes (PDF.js) | `pipeline...test.js` | **Available** | Lossless vector crispness |
| **PDF to Word** | `/tools/pdf-to-word` | `PdfToOfficeWorkspace`| `convertPdfToWord` | `.pdf` &rarr; `.docx` | `pdfjs-dist`, `jszip` | 100% Browser | Yes (PDF.js) | `pdf-to-office.test.js` | **Available** | Digital text only; scanned PDFs require OCR |
| **PDF to PowerPoint**| `/tools/pdf-to-powerpoint`| `PdfToOfficeWorkspace`| `convertPdfToPowerPoint` | `.pdf` &rarr; `.pptx` | `pdfjs-dist`, `jszip` | 100% Browser | Yes (PDF.js) | `pdf-to-office.test.js` | **Available** | Reconstructed slide titles & text frames |
| **PDF to Excel** | `/tools/pdf-to-excel` | `PdfToOfficeWorkspace`| `convertPdfToExcel` | `.pdf` &rarr; `.xlsx` | `pdfjs-dist`, `jszip` | 100% Browser | Yes (PDF.js) | `pdf-to-office.test.js` | **Available** | Reconstructed table rows & numeric cells |
