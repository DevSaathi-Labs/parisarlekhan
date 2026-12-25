# Smart Assignment — Upload Capacity, Validation & Architecture Implementation Report

**Branch:** `feat/smart-assignment-upload-capacity`  
**Route:** `/smart-assignment`  
**Status:** Implemented and verified locally (uncommitted and un-deployed).

---

## 1. Existing Upload Architecture
- Browser-local intake via `<input type="file" multiple>` and drag-and-drop in `SmartAssignmentImport` (`src/components/operations/smart-assignment-import.jsx`), plus Step 3 "Add more files" in `SmartAssignmentOrganize`.
- Files stay as immutable browser `File` objects in React state; `buildAssignmentManifest` discovers PDF page counts via `pdf-lib`, and `compileAssignment` assembles pages sequentially in the browser with zero server uploads.

## 2. Existing Limitations Discovered
See [upload-architecture-audit.md](./upload-architecture-audit.md) for the full audit:
1. Limits were `50 MiB` per file and `100 MiB` combined (`src/config/limits.js`).
2. `validateAndBuildAssignmentFiles` lived inside `smart-assignment-import.jsx` and checked combined size before per-file size.
3. `compileAssignment` retained all parsed `PDFDocument` instances simultaneously in `pdfDocCache` and did not yield between pages or support `AbortSignal` cancellation.
4. `processAdjustedImageForPdf` did not cap canvas pixel dimensions to `MAX_IMAGE_DIMENSION` (`4000px`).
5. The dropzone used cobalt-blue interactive states instead of Momentum Orange (`#FA500F`) and displayed binary MiB without remaining capacity.

## 3. New Limits (Decimal MB: 1 MB = 1,000,000 bytes)
- **Maximum per-file size:** `250 MB` (`250 * 1_000_000` bytes)
- **Maximum combined size:** `500 MB` (`500 * 1_000_000` bytes)
- **Maximum file count:** `20` files
- **Supported formats:** PDF, JPG, PNG, WebP

Defined centrally in `ASSIGNMENT_LIMITS` in `src/config/limits.js` and re-exported from `src/operations/smart-assignment.js`.

## 4. Centralised Validation Architecture
- `validateInputFile` (`src/utils/file-validator.js`) accepts `{ maxFileSizeBytes, bytesPerMb }` options so Smart Assignment validates `250 MB` decimal without altering other tools' `50 MiB` defaults.
- `validateAndBuildAssignmentFiles` (`src/operations/smart-assignment.js`) is the single source of truth shared by file picker, drag-and-drop, per-file replace, and Step 3 "Add more files".
- Validation order: file count (`<= 20`) -> duplicate signature check -> per-file validation (0-byte, `<= 250 MB`, extension, MIME, 8-byte binary magic header) -> combined batch size (`<= 500 MB`).

## 5. UI & Capacity Readout Improvements
- Updated `src/components/operations/smart-assignment-import.module.css` dropzone to Momentum Orange (`#FA500F`) for default dashed border, hover, drag-over, keyboard focus, and icon accent, while preserving the dark background and cobalt-blue `Continue` button.
- Updated copy to exact limits (`Up to 250 MB per file · Max 20 files (500 MB total).`) and live decimal-MB capacity readout (`X of 20 files selected`, `Total size: X MB / 500 MB · Y files (Z MB) remaining`).

## 6. Memory, Processing & Cancellation Improvements
- **Bounded PDF cache:** `compileAssignment` caps `pdfDocCache` to at most 2 open `PDFDocument` instances and clears it immediately after page copying and in `finally`.
- **Image dimension safety:** `processAdjustedImageForPdf` rejects images above `12000px` / `50 MP` and downscales output canvases to `MAX_IMAGE_DIMENSION` (`4000px` max edge), zeroing canvas dimensions immediately after `toBlob`.
- **Event-loop yielding & cancellation:** `compileAssignment` yields (`setTimeout(0)`) between pages and supports `AbortSignal` (`ERR_CANCELLED`), wired to a `Cancel` button in `SmartAssignmentShell`.
- **Thumbnail cleanup:** `SmartAssignmentOrganize` revokes image object URLs and calls `doc.destroy()` on cached PDF.js documents on unmount.

## 7. Privacy & Security
- Zero file bytes are transmitted over the network (verified via Playwright request listener: `networkUploads: []`).
- Files are validated by both extension/MIME and binary magic-byte signatures before parsing.

## 8. Test Cases & Actual Results
- **Unit & regression suite (`npm test`):** `59` test files, `429` tests passed (including `tests/unit/smart-assignment-upload-capacity.test.js` covering 0-byte, `< 250 MB`, exact `250 MB`, `> 250 MB`, exact `500 MB`, `> 500 MB`, `20` vs `21` files, unsupported/misleading extensions, capacity recalculation, and `AbortSignal` cancellation).
- **Playwright End-to-End Benchmarks (`out/smart-assignment`):**
  - `20-file batch (PDFs)` through Step 6 Download PDF: **Passed** (`950 ms`).
  - `Mixed PDF + JPG + PNG + WebP + 4500x4500 PNG` through Step 6 Download PDF: **Passed** (`2229 ms`).
  - `60 MB 10-page PDF` through Step 6 Download PDF: **Passed** (`4171 ms`, JS heap `86 MB` -> `75 MB`).
  - `480 MB (2 × 240 MB sparse-padded PDFs)`: Passed Step 2 validation and capacity readout (`2 of 20 files selected`, `480 MB / 500 MB`) and opened Step 3, but timed out (`30s`) transitioning Step 3 -> Step 4 due to main-thread `PDFDocument.load` parsing on `480 MB` of buffers.
- **Automated Quality Gates:** `npm run lint` (`0` errors, `9` pre-existing warnings), `npm run typecheck` (passed), `npm run build` (`51` static pages exported), `npm run seo:check` (`39` indexable + `4` `noindex` pages validated).

## 9. Known Browser & Device Limitations
- Because `pdf-lib` loads full PDF `ArrayBuffer`s into JavaScript heap memory on the main thread during manifest discovery (`buildAssignmentManifest`) and compilation (`compileAssignment`), **250 MB per-file / 500 MB combined limits are upper intake caps, not a guarantee across all devices**. Low-RAM mobile devices and 32-bit/constrained tabs can hit browser memory limits or multi-second main-thread pauses when compiling hundreds of megabytes of PDFs.

## 10. Files Modified / Added
- **Modified:** `src/config/limits.js`, `src/utils/file-validator.js`, `src/operations/smart-assignment.js`, `src/components/operations/smart-assignment-import.jsx`, `src/components/operations/smart-assignment-import.module.css`, `src/components/operations/smart-assignment-organize.jsx`, `src/components/operations/smart-assignment-shell.jsx`, `src/components/operations/smart-assignment-shell.module.css`, `tests/unit/smart-assignment-import.test.js`.
- **Added:** `tests/unit/smart-assignment-upload-capacity.test.js`, `docs/smart-assignment/upload-architecture-audit.md`, `docs/smart-assignment/upload-capacity-implementation.md`.
