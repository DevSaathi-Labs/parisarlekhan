# Smart Assignment — Upload & Processing Architecture Audit

**Branch:** `feat/smart-assignment-upload-capacity`  
**Scope:** `/smart-assignment` (`src/app/smart-assignment/page.jsx`, `src/components/operations/smart-assignment-shell.jsx`, `src/components/operations/smart-assignment-import.jsx`, `src/components/operations/smart-assignment-organize.jsx`, `src/operations/smart-assignment.js`, `src/utils/file-validator.js`, `src/config/limits.js`).

---

## 1. Current Upload & Processing Flow
1. **File Selection (`smart-assignment-import.jsx` & `smart-assignment-organize.jsx`)**:
   - Users select files via `<input type="file" multiple>` (picker or per-file replace) or drag-and-drop (`onDrop`).
   - Files remain browser `File` objects inside React state (`files` in `SmartAssignmentShell`). Zero bytes are uploaded to any server.
2. **Validation (`validateAndBuildAssignmentFiles` -> `validateAssignmentFile` -> `validateInputFile`)**:
   - Checks batch count (`LIMITS.MAX_MERGE_FILE_COUNT = 20`), duplicate `(name, size, lastModified)` signatures, combined batch size (`LIMITS.MAX_TOTAL_BATCH_BYTES = 100 * 1024 * 1024`), 0-byte rejection, per-file size (`LIMITS.MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024`), extension, MIME consistency, and 8-byte binary magic-byte headers (`%PDF`, JPEG, PNG, WebP).
3. **Manifest Discovery (`buildAssignmentManifest`)**:
   - Image files create 1 `AssignmentPageDescriptor` without decoding the full bitmap.
   - PDF files read `item.file.arrayBuffer()` on the main thread via `PDFDocument.load(buffer)` solely to read `getPageCount()`.
4. **Page Organization (`smart-assignment-organize.jsx`)**:
   - Renders lazy thumbnails: `URL.createObjectURL(page.sourceFile)` for images (revoked on unmount) and `pdfjs.getDocument` for PDFs (cached in a component-level `Map`).
5. **PDF Compilation (`compileAssignment` in `src/operations/smart-assignment.js`)**:
   - Runs sequentially on the main thread under `concurrencyGuard.acquire('smart-assignment-export')`.
   - Image pages are decoded via `new Image()` + HTML5 `<canvas>` in `processAdjustedImageForPdf` and embedded as PNG via `outputDoc.embedPng`.
   - PDF pages are loaded via `sourceFile.arrayBuffer()` -> `PDFDocument.load()` and copied via `outputDoc.copyPages()`.
   - Optional `resizePdfPages`, `addTextOverlay`, and `addPageNumbers` each serialize and reload the assembled PDF.

---

## 2. Existing Limitations & Risks for 250 MB / 500 MB Capacity
1. **Hardcoded 50 MiB / 100 MiB Binary Limits**: `src/config/limits.js` caps per-file size at `50 * 1024 * 1024` and batch total at `100 * 1024 * 1024`.
2. **Simultaneous Source PDF Retention**: `compileAssignment` retains every loaded `PDFDocument` in `pdfDocCache` (`new Map()`) for the entire compilation loop. With 20 PDFs totaling 500 MB, keeping all parsed `PDFDocument` trees in RAM simultaneously risks tab OOM crashes.
3. **Unbounded Image Canvas Allocation**: `processAdjustedImageForPdf` sets `canvas.width = sWidth; canvas.height = sHeight` without capping dimensions or checking pixel count, risking GPU/canvas memory exhaustion on large photos.
4. **Main-Thread Blocking & Cancellation**: `compileAssignment` loops through all pages synchronously between awaits without yielding to the event loop and has no `AbortSignal` cancellation path.
5. **PDF.js Thumbnail Cache Cleanup**: `smart-assignment-organize.jsx` caches `PDFDocumentProxy` instances without calling `doc.destroy()` on unmount.
6. **Validation & Capacity UI Gaps**:
   - `validateAndBuildAssignmentFiles` lives inside `smart-assignment-import.jsx` instead of the shared operations/utils layer.
   - The UI displays `formatBytes` (1024-based MiB) rather than decimal MB (`1 MB = 1,000,000 bytes`) and does not show remaining file count or remaining MB capacity (`X of 20 files selected`, `Total size: X MB / 500 MB`).
   - The dropzone uses cobalt-blue interactive states instead of Momentum Orange (`#FA500F`).

---

## 3. Required Improvements
1. Define centralized decimal MB limits (`250 * 1_000_000` per file, `500 * 1_000_000` total, `20` files) in `src/config/limits.js` and enforce them through a single shared validator (`validateAndBuildAssignmentFiles` + `validateInputFile`).
2. Update the dropzone to Momentum Orange (`#FA500F`) for default dashed border, hover, drag-over, and keyboard focus states, and display live capacity metrics (`X of 20 files selected`, `Total size: X MB / 500 MB`).
3. Bound `pdfDocCache` in `compileAssignment` (keep only the active/last 2 `PDFDocument` instances, clear in `finally`), cap decoded image canvas dimensions safely, support `AbortSignal` cancellation, and yield between pages.
4. Destroy cached PDF.js thumbnail documents on unmount in `smart-assignment-organize.jsx`.
5. Verify actual 250 MB / 500 MB / 20-file / mixed-format end-to-end processing in headless Chromium and document any real browser memory ceilings honestly.
