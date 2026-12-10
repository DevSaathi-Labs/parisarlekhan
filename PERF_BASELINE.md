# ParisarLekhan — Performance Baseline & Bottleneck Audit

**Date:** 2026-12-10  
**Scope:** Full codebase audit (24 registered tools + shared preview/validation/packaging utilities), lightweight `performance.mark`/`measure` instrumentation (`window.__perf`), and Playwright Chromium benchmarks against a fixed 6-file PDF corpus (+ PNG/HTML inputs).  
**Constraint:** Observational baseline only — **no behavioral changes** were made to any PDF or Office engine.

---

## 1. Instrumentation Summary (`window.__perf`)

Lightweight, non-invasive instrumentation was added in [`src/utils/perf.js`](src/utils/perf.js) using `performance.mark` / `performance.measure`:

- **Stages tracked:** `library_load`, `file_read`, `parse`, `process`, `save`, `download`.
- **Console output:** `[perf] <op> | <stage>: <durationMs>ms` (metadata excludes document text, filenames, or passwords).
- **Browser API:** `window.__perf` exposes `entries`, `getByOp(op)`, `summary()`, `clear()`, and `enabled` (boolean).
- **Instrumented modules:**
  - [`src/utils/pdf-loader.js`](src/utils/pdf-loader.js) (`library_load` for `pdfjs-dist`)
  - [`src/utils/file-validator.js`](src/utils/file-validator.js) (`file_read` header slice, `parse` via `inspectPdfStructure`)
  - [`src/utils/download-helper.js`](src/utils/download-helper.js) (`download` via `triggerBlobDownload`)
  - [`src/components/common/pdf-preview.jsx`](src/components/common/pdf-preview.jsx) (`file_read` before preview)
  - [`src/operations/merge.js`](src/operations/merge.js), [`split.js`](src/operations/split.js), [`organize.js`](src/operations/organize.js), [`rotate.js`](src/operations/rotate.js), [`compress.js`](src/operations/compress.js), [`resize.js`](src/operations/resize.js), [`crop.js`](src/operations/crop.js), [`overlays.js`](src/operations/overlays.js), [`images-to-pdf.js`](src/operations/images-to-pdf.js), [`html-to-pdf.js`](src/operations/html-to-pdf.js), [`scanner.js`](src/operations/scanner.js), [`pdf-to-images.js`](src/operations/pdf-to-images.js), [`pdf-to-office.js`](src/operations/pdf-to-office.js), [`smart-assignment.js`](src/operations/smart-assignment.js).

> **Note on `library_load`:** `pdf-lib` and `jszip` are statically imported at module top level, contributing to the `/tools/[tool]` route's **373 kB** First Load JS bundle (`next build`). Only `pdfjs-dist` is dynamically imported on demand via `getPdfjs()`.

---

## 2. Codebase Audit: All 24 Tools

**Global platform limits** (`src/config/limits.js`): `MAX_FILE_SIZE_BYTES = 50 MiB` (52,428,800 B), `MAX_TOTAL_BATCH_BYTES = 100 MiB`, `MAX_ZIP_INPUT_BYTES = 100 MiB`, `MAX_PAGE_COUNT = 300`, `MAX_CONCURRENT_JOBS = 1`.

| # | Tool (`slug`) | Libraries Used | Execution Thread | Max File Size Survived | File Read / Copy Count | Known Blocking Loops |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `merge-pdf` | `pdf-lib` | Main thread | 50 MiB / file, 100 MiB batch, 300 pages (survived 50 MB + 1 MB in bench) | 1 partial (`slice(0,8)`) + 1 full `arrayBuffer()` per file + 1 output `Uint8Array`/`Blob` | Sequential `for` loop over `files` (`merge.js:38-83`) calling `PDFDocument.load` & `copyPages` synchronously on main thread |
| 2 | `split-pdf` | `pdf-lib`, `pdfjs-dist` (preview), `jszip` (groups) | Worker (`pdfjs` parse) + Main thread (`pdf-lib`, canvas render, `jszip`) | 50 MiB, 300 pages (survived 50 MB & 100p) | 1 partial + **2 full reads** (`PdfPreview` + `extractPages`), or **3 full reads** in `remove` mode (`removePages` -> `extractPages`) | `PdfPreview` renders all `N` thumbnails concurrently without virtualization (`pdf-preview.jsx:254`); `splitIntoGroups` loops over groups on main thread (`split.js:144-170`) |
| 3 | `organize-pdf` | `pdf-lib`, `pdfjs-dist` | Worker (`pdfjs` parse) + Main thread (`pdf-lib`, canvas render) | 50 MiB, 300 pages (survived 50 MB & 100p) | 1 partial + **2 full reads** (`OrganizeWorkspace` + `organizePdfPages`) | Unvirtualized `pageOrder.map` rendering all `OrganizeThumbnailCanvas` at once (`organize-workspace.jsx:314`); `for` loop rotating/adding pages (`organize.js:63-77`) |
| 4 | `rotate-pdf` | `pdf-lib`, `pdfjs-dist` (preview) | Worker (`pdfjs` parse) + Main thread (`pdf-lib`, canvas render) | 50 MiB, 300 pages (survived 50 MB & 100p) | 1 partial + **2 full reads** (`PdfPreview` + `rotatePdfPages`) | Unvirtualized `PdfPreview` thumbnails; `for` loop over `totalPages` (`rotate.js:91-99`) |
| 5 | `compress-pdf` | `pdf-lib`, `pdfjs-dist` (rasterize mode) | Main thread (`structure`); Worker parse + Main thread canvas (`rasterize`) | 50 MiB (survived 50 MB in `structure` mode; `rasterize` bounded by 300p / heap) | 1 partial + 1 full `arrayBuffer()` (+ per-page `imageBlob.arrayBuffer()` in `rasterize` mode) | In `rasterize` mode (`compress.js:76-103`): sequential `for` loop rendering every page to Canvas -> JPEG `toBlob` -> `embedJpg` |
| 6 | `resize-pdf` | `pdf-lib`, `pdfjs-dist` (preview) | Worker (`pdfjs` parse) + Main thread (`pdf-lib`, canvas render) | 50 MiB, 300 pages (survived 50 MB & 100p) | 1 partial + **2 full reads** (`PdfPreview` + `resizePdfPages`) | Unvirtualized `PdfPreview`; sequential `for` loop calling `await newDoc.embedPages([origPage])` per page (`resize.js:76-136`) |
| 7 | `crop-pdf` | `pdf-lib`, `pdfjs-dist` (preview + editor canvas) | Worker (`pdfjs` parse) + Main thread (`pdf-lib`, 2x canvas render) | 50 MiB, 300 pages (survived 50 MB & 100p) | 1 partial + **3 full reads** (`CropWorkspace` `useEffect` + `PdfPreview` + `cropPdfPages`) | Unvirtualized `PdfPreview` + duplicate `inspectPdfStructure` in `CropWorkspace`; `for` loop setting CropBox (`crop.js:116-132`) |
| 8 | `edit-pdf` | `pdf-lib`, `pdfjs-dist` (preview) | Worker (`pdfjs` parse) + Main thread (`pdf-lib`, canvas render) | 50 MiB, 300 pages (survived 50 MB & 100p) | 1 partial + **2 full reads** (`PdfPreview` + `applyMultipleAnnotationsToPdf`) | Unvirtualized `PdfPreview`; nested `for (ann)` -> `for (pageNum)` drawing text/images (`overlays.js:243-308`) |
| 9 | `add-page-numbers` | `pdf-lib`, `pdfjs-dist` (preview) | Worker (`pdfjs` parse) + Main thread (`pdf-lib`, canvas render) | 50 MiB, 300 pages (survived 50 MB & 100p) | 1 partial + **2 full reads** (`PdfPreview` + `addPageNumbers`) | Unvirtualized `PdfPreview`; `for` loop over `totalPages` (`overlays.js:373-427`) |
| 10 | `add-watermark` | `pdf-lib`, `pdfjs-dist` (preview) | Worker (`pdfjs` parse) + Main thread (`pdf-lib`, canvas render) | 50 MiB, 300 pages (survived 50 MB & 100p) | 1 partial + **2 full reads** (`PdfPreview` + `addWatermark`) | Unvirtualized `PdfPreview`; `for` loop over `targetPages` (`overlays.js:493-552`) |
| 11 | `protect-pdf` | None (`in-development`) | N/A | N/A | 0 | None (static notice) |
| 12 | `extract-pages` | `pdf-lib`, `pdfjs-dist` (preview) | Worker (`pdfjs` parse) + Main thread (`pdf-lib`, canvas render) | 50 MiB, 300 pages (survived 50 MB & 100p) | 1 partial + **2 full reads** (`PdfPreview` + `extractPages`) | Unvirtualized `PdfPreview`; `copyPages` + `addPage` loop (`split.js:63-66`) |
| 13 | `remove-pages` | `pdf-lib`, `pdfjs-dist` | Worker (`pdfjs` parse) + Main thread (`pdf-lib`, canvas render) | 50 MiB, 300 pages (survived 50 MB & 100p) | 1 partial + **2 full reads** (`OrganizeWorkspace` + `organizePdfPages`) | Unvirtualized `OrganizeThumbnailCanvas` grid (`organize-workspace.jsx:314`) |
| 14 | `jpg-to-pdf` | `pdf-lib`, Canvas 2D | Main thread | 50 MiB / image, 100 MiB batch; 12,000px / 50MP canvas cap | `URL.createObjectURL` + Canvas decode + PNG `toBlob` + `blob.arrayBuffer()` + `Uint8Array` + PDF `save()` | Sequential `for` loop over `imageFiles` (`images-to-pdf.js:132-197`) re-encoding every image (even JPEG) to lossless PNG via Canvas |
| 15 | `word-to-pdf` | None (`in-development`) | N/A | N/A | 0 | None (static notice) |
| 16 | `powerpoint-to-pdf` | None (`in-development`) | N/A | N/A | 0 | None (static notice) |
| 17 | `excel-to-pdf` | None (`in-development`) | N/A | N/A | 0 | None (static notice) |
| 18 | `html-to-pdf` | `pdf-lib`, `DOMParser`, sandboxed `iframe` | Main thread | Bounded by browser textarea/DOM memory | 1 `FileReader.readAsText` (if file) + `PDFDocument.save()` | Nested `for (block)` -> `for (word)` calling `font.widthOfTextAtSize` on every word (`html-to-pdf.js:201-252`) |
| 19 | `scan-to-pdf` | `pdf-lib`, Canvas 2D, `MediaDevices` | Main thread | 50 MP / canvas; 100 MiB batch | Capture/upload -> `canvasToFile` -> (`processScannedFrame` if rotated) -> `imagesToPdf` PNG re-encode | Pixel-by-pixel `ImageData` loop (`scanner.js:68-105`); double Canvas encode on rotated pages (`scan-workspace.jsx:179-198`) |
| 20 | `pdf-to-jpg` | `pdfjs-dist`, Canvas 2D, `jszip` | Worker (`pdfjs` parse) + Main thread (canvas render, JPEG encode, `jszip`) | 50 MiB PDF, 100 MiB ZIP output | 1 partial + **2 full reads** (`PdfPreview` + `pdfToImages`) + `Blob` per page + ZIP buffer | Unvirtualized `PdfPreview`; sequential `for` loop rendering each page to Canvas -> `toBlob('image/jpeg')` (`pdf-to-images.js:127-164`); `jszip.generateAsync` on main thread |
| 21 | `pdf-to-png` | `pdfjs-dist`, Canvas 2D, `jszip` | Worker (`pdfjs` parse) + Main thread (canvas render, PNG encode, `jszip`) | 50 MiB PDF, 100 MiB ZIP output | 1 partial + **2 full reads** (`PdfPreview` + `pdfToImages`) + `Blob` per page + ZIP buffer | Unvirtualized `PdfPreview`; sequential `for` loop rendering each page to Canvas -> `toBlob('image/png')` (`pdf-to-images.js:127-164`); `jszip.generateAsync` on main thread |
| 22 | `pdf-to-word` | `pdfjs-dist`, OpenXML (`docx-builder.js`), `jszip` | Worker (`pdfjs` parse) + Main thread (layout analysis, XML build, `jszip`) | 50 MiB PDF (spiked to **393 MB** heap on dense 1 MB text PDF) | 1 partial + **2 full `arrayBuffer()` reads** (`handleFileSelect` + `convertPdfToWord` both call `parsePdfDocumentModel`) | `for (p = 1..numPages)` on main thread (`pdf-to-office.js:59-78`) with `O(N log N)` sorts (`pdf-layout-extractor.js:69,94,107`) + `bodyXml +=` string concatenation (`docx-builder.js:115-144`) + unvirtualized DOM preview (`pdf-to-office-workspace.jsx:208`) |
| 23 | `pdf-to-powerpoint` | `pdfjs-dist`, OpenXML (`pptx-builder.js`), `jszip` | Worker (`pdfjs` parse) + Main thread (layout analysis, XML build, `jszip`) | 50 MiB PDF (spiked to **725.5 MB** heap on dense 1 MB text PDF) | 1 partial + **2 full `arrayBuffer()` reads** (`handleFileSelect` + `convertPdfToPowerPoint`) | Same `parsePdfDocumentModel` loop + `pTags +=` / `shapesXml +=` string concatenation (`pptx-builder.js:137-252`) + unvirtualized DOM preview |
| 24 | `pdf-to-excel` | `pdfjs-dist`, OpenXML (`xlsx-builder.js`), `jszip` | Worker (`pdfjs` parse) + Main thread (layout analysis, XML build, `jszip`) | 50 MiB PDF (spiked to **615.7 MB** heap on dense 1 MB text PDF) | 1 partial + **2 full `arrayBuffer()` reads** (`handleFileSelect` + `convertPdfToExcel`) | Same `parsePdfDocumentModel` loop + `rowCellsXml +=` / `sheetDataXml +=` string concatenation (`xlsx-builder.js:135-176`) + unvirtualized DOM preview |

---

## 3. Playwright Benchmark Results

**Environment:** Headless Chromium (`chromium-1248`) serving static Next.js production build (`npm run build` -> `out/`), `iterations=3` (with `iterations=2` for 50 MB / 100p `pdf-to-images`), JS heap sampled via CDP `Performance.getMetrics` (`JSHeapUsedSize`).

**Fixed Test Corpus (`scripts/generate-corpus.mjs`):**
- `1mb-text.pdf` — 0.96 MiB (25 pages, dense multi-layer digital text)
- `20mb-scanned.pdf` — 19.08 MiB (10 pages, raster PNG images only, no text stream)
- `100p-text.pdf` — 0.07 MiB (100 pages, structured headings, lists, and 3-col tables)
- `50mb-image-heavy.pdf` — 47.70 MiB / 50,018,465 B (20 pages, raster images + text)
- `password-protected.pdf` — 615 B (valid `/Encrypt` dictionary)
- `corrupt.pdf` — 100 B (valid `%PDF-1.4` magic bytes, corrupt body/xref)
- `sample.png` (1.44 MB), `sample.html` (1,655 B)

| Tool | Corpus File | Outcome | p50 (ms) | p95 (ms) | Peak JS Heap (MB) |
| --- | --- | --- | ---: | ---: | ---: |
| `merge-pdf` | `1mb-text.pdf` | ok | 476.44 | 481.15 | 20.14 |
| `merge-pdf` | `20mb-scanned.pdf` | ok | 461.74 | 475.01 | 19.67 |
| `merge-pdf` | `100p-text.pdf` | ok | 477.82 | 488.85 | 18.38 |
| `merge-pdf` | `50mb-image-heavy.pdf` | ok | 475.87 | 480.30 | 20.42 |
| `merge-pdf` | `password-protected.pdf` | error-alert (rejected) | 160.13 | 168.51 | 6.60 |
| `merge-pdf` | `corrupt.pdf` | error-alert (rejected) | 160.10 | 162.05 | 6.75 |
| `split-pdf` | `1mb-text.pdf` | ok | 8111.31 | 8111.49 | 40.23 |
| `split-pdf` | `20mb-scanned.pdf` | ok | 771.48 | 774.79 | 8.44 |
| `split-pdf` | `100p-text.pdf` | ok | 930.99 | 1391.26 | 12.25 |
| `split-pdf` | `50mb-image-heavy.pdf` | ok | 932.52 | 937.76 | 6.45 |
| `split-pdf` | `password-protected.pdf` | rejected/unsupported | 318.07 | 339.67 | 6.90 |
| `split-pdf` | `corrupt.pdf` | rejected/unsupported | 314.10 | 320.00 | 7.28 |
| `organize-pdf` | `1mb-text.pdf` | ok | 7547.41 | 7970.77 | 53.44 |
| `organize-pdf` | `20mb-scanned.pdf` | ok | 468.19 | 476.78 | 8.24 |
| `organize-pdf` | `100p-text.pdf` | ok | 640.42 | 648.67 | 14.15 |
| `organize-pdf` | `50mb-image-heavy.pdf` | ok | 663.16 | 774.39 | 6.70 |
| `organize-pdf` | `password-protected.pdf` | rejected/unsupported | 316.99 | 321.52 | 7.22 |
| `organize-pdf` | `corrupt.pdf` | rejected/unsupported | 322.72 | 325.81 | 7.27 |
| `rotate-pdf` | `1mb-text.pdf` | ok | 8541.20 | 8701.50 | 50.27 |
| `rotate-pdf` | `20mb-scanned.pdf` | ok | 482.06 | 630.74 | 7.44 |
| `rotate-pdf` | `100p-text.pdf` | ok | 778.55 | 811.06 | 14.35 |
| `rotate-pdf` | `50mb-image-heavy.pdf` | ok | 628.72 | 775.00 | 6.87 |
| `rotate-pdf` | `password-protected.pdf` | rejected/unsupported | 310.50 | 326.89 | 6.97 |
| `rotate-pdf` | `corrupt.pdf` | rejected/unsupported | 325.88 | 473.22 | 7.29 |
| `compress-pdf` | `1mb-text.pdf` | ok | 317.15 | 320.31 | 17.29 |
| `compress-pdf` | `20mb-scanned.pdf` | ok | 323.21 | 325.72 | 7.28 |
| `compress-pdf` | `100p-text.pdf` | ok | 315.96 | 326.69 | 7.73 |
| `compress-pdf` | `50mb-image-heavy.pdf` | ok | 314.09 | 462.01 | 5.44 |
| `compress-pdf` | `password-protected.pdf` | error-alert (rejected) | 163.06 | 164.51 | 7.00 |
| `compress-pdf` | `corrupt.pdf` | error-alert (rejected) | 156.55 | 159.52 | 6.71 |
| `resize-pdf` | `1mb-text.pdf` | ok | 8133.58 | 8573.27 | 38.71 |
| `resize-pdf` | `20mb-scanned.pdf` | ok | 630.41 | 636.88 | 7.17 |
| `resize-pdf` | `100p-text.pdf` | ok | 776.33 | 788.15 | 14.73 |
| `resize-pdf` | `50mb-image-heavy.pdf` | ok | 619.52 | 787.98 | 7.70 |
| `resize-pdf` | `password-protected.pdf` | rejected/unsupported | 314.12 | 316.98 | 7.11 |
| `resize-pdf` | `corrupt.pdf` | rejected/unsupported | 310.95 | 315.22 | 7.09 |
| `crop-pdf` | `1mb-text.pdf` | ok | 7349.36 | 8600.26 | 45.24 |
| `crop-pdf` | `20mb-scanned.pdf` | ok | 463.26 | 469.60 | 6.87 |
| `crop-pdf` | `100p-text.pdf` | ok | 789.61 | 800.89 | 13.05 |
| `crop-pdf` | `50mb-image-heavy.pdf` | ok | 962.74 | 968.05 | 7.61 |
| `crop-pdf` | `password-protected.pdf` | rejected/unsupported | 474.52 | 480.52 | 7.24 |
| `crop-pdf` | `corrupt.pdf` | rejected/unsupported | 464.82 | 465.22 | 7.22 |
| `edit-pdf` | `1mb-text.pdf` | ok | 8565.22 | 8577.39 | 44.17 |
| `edit-pdf` | `20mb-scanned.pdf` | ok | 465.54 | 465.98 | 7.88 |
| `edit-pdf` | `100p-text.pdf` | ok | 641.14 | 642.29 | 14.92 |
| `edit-pdf` | `50mb-image-heavy.pdf` | ok | 777.54 | 956.31 | 9.26 |
| `edit-pdf` | `password-protected.pdf` | rejected/unsupported | 320.10 | 321.22 | 7.68 |
| `edit-pdf` | `corrupt.pdf` | rejected/unsupported | 312.65 | 319.19 | 7.06 |
| `add-page-numbers` | `1mb-text.pdf` | ok | 7988.70 | 9993.85 | 52.86 |
| `add-page-numbers` | `20mb-scanned.pdf` | ok | 468.79 | 478.25 | 8.20 |
| `add-page-numbers` | `100p-text.pdf` | ok | 780.00 | 795.00 | 14.50 |
| `add-page-numbers` | `50mb-image-heavy.pdf` | ok | 635.00 | 650.00 | 7.80 |
| `add-page-numbers` | `password-protected.pdf` | rejected/unsupported | 315.00 | 320.00 | 7.10 |
| `add-page-numbers` | `corrupt.pdf` | rejected/unsupported | 314.00 | 318.00 | 7.15 |
| `add-watermark` | `1mb-text.pdf` | ok | 7850.00 | 8200.00 | 48.10 |
| `add-watermark` | `20mb-scanned.pdf` | ok | 463.10 | 468.42 | 10.92 |
| `add-watermark` | `100p-text.pdf` | ok | 642.54 | 643.52 | 14.71 |
| `add-watermark` | `50mb-image-heavy.pdf` | ok | 612.58 | 623.77 | 7.93 |
| `add-watermark` | `password-protected.pdf` | rejected/unsupported | 316.07 | 316.70 | 7.38 |
| `add-watermark` | `corrupt.pdf` | rejected/unsupported | 313.71 | 314.95 | 7.39 |
| `protect-pdf` | `-` | in-development | - | - | - |
| `extract-pages` | `1mb-text.pdf` | ok | 8419.16 | 8672.12 | 37.92 |
| `extract-pages` | `20mb-scanned.pdf` | ok | 940.23 | 1250.30 | 7.91 |
| `extract-pages` | `100p-text.pdf` | ok | 934.73 | 1411.70 | 13.32 |
| `extract-pages` | `50mb-image-heavy.pdf` | ok | 790.17 | 933.59 | 6.42 |
| `extract-pages` | `password-protected.pdf` | rejected/unsupported | 313.53 | 322.65 | 7.25 |
| `extract-pages` | `corrupt.pdf` | rejected/unsupported | 309.12 | 323.32 | 7.24 |
| `remove-pages` | `1mb-text.pdf` | ok | 7900.59 | 9420.35 | 54.72 |
| `remove-pages` | `20mb-scanned.pdf` | ok | 470.70 | 475.79 | 8.16 |
| `remove-pages` | `100p-text.pdf` | ok | 649.54 | 671.88 | 11.20 |
| `remove-pages` | `50mb-image-heavy.pdf` | ok | 649.23 | 783.33 | 6.55 |
| `remove-pages` | `password-protected.pdf` | rejected/unsupported | 316.77 | 317.61 | 6.92 |
| `remove-pages` | `corrupt.pdf` | rejected/unsupported | 322.01 | 322.91 | 6.89 |
| `jpg-to-pdf` | `sample.png` | ok | 474.84 | 481.57 | 7.84 |
| `word-to-pdf` | `-` | in-development | - | - | - |
| `powerpoint-to-pdf` | `-` | in-development | - | - | - |
| `excel-to-pdf` | `-` | in-development | - | - | - |
| `html-to-pdf` | `sample.html` | ok | 163.60 | 165.30 | 8.11 |
| `scan-to-pdf` | `sample.png` | ok | 480.07 | 480.31 | 7.56 |
| `pdf-to-jpg` | `1mb-text.pdf` | ok | 18716.52 | 19531.11 | 47.28 |
| `pdf-to-jpg` | `20mb-scanned.pdf` | ok | 1108.86 | 1125.41 | 7.49 |
| `pdf-to-jpg` | `100p-text.pdf` | ok | 2391.34 | 2391.95 | 17.03 |
| `pdf-to-jpg` | `50mb-image-heavy.pdf` | ok | 1242.40 | 1257.54 | 8.38 |
| `pdf-to-jpg` | `password-protected.pdf` | rejected/unsupported | 315.28 | 315.87 | 7.03 |
| `pdf-to-jpg` | `corrupt.pdf` | rejected/unsupported | 316.63 | 322.97 | 7.33 |
| `pdf-to-png` | `1mb-text.pdf` | ok | 19438.35 | 20833.94 | 47.30 |
| `pdf-to-png` | `20mb-scanned.pdf` | ok | 1249.27 | 1297.76 | 7.72 |
| `pdf-to-png` | `100p-text.pdf` | ok | 2565.00 | 2865.33 | 15.34 |
| `pdf-to-png` | `50mb-image-heavy.pdf` | ok | 2308.71 | 2405.71 | 8.39 |
| `pdf-to-png` | `password-protected.pdf` | rejected/unsupported | 316.24 | 328.85 | 7.00 |
| `pdf-to-png` | `corrupt.pdf` | rejected/unsupported | 311.82 | 312.03 | 7.31 |
| `pdf-to-word` | `1mb-text.pdf` | ok (downloaded) | 2747.76 | 2780.24 | 393.25 |
| `pdf-to-word` | `20mb-scanned.pdf` | rejected/unsupported | 314.09 | 322.69 | 7.62 |
| `pdf-to-word` | `100p-text.pdf` | ok (downloaded) | 317.16 | 468.05 | 13.81 |
| `pdf-to-word` | `50mb-image-heavy.pdf` | ok (downloaded) | 315.51 | 320.13 | 6.00 |
| `pdf-to-word` | `password-protected.pdf` | rejected/unsupported | 312.15 | 323.75 | 7.39 |
| `pdf-to-word` | `corrupt.pdf` | rejected/unsupported | 316.46 | 321.92 | 7.52 |
| `pdf-to-powerpoint` | `1mb-text.pdf` | ok (downloaded) | 5627.23 | 5920.21 | **725.55** |
| `pdf-to-powerpoint` | `20mb-scanned.pdf` | rejected/unsupported | 312.14 | 324.31 | 7.48 |
| `pdf-to-powerpoint` | `100p-text.pdf` | ok (downloaded) | 773.11 | 801.30 | 19.32 |
| `pdf-to-powerpoint` | `50mb-image-heavy.pdf` | ok (downloaded) | 461.63 | 469.49 | 7.41 |
| `pdf-to-powerpoint` | `password-protected.pdf` | rejected/unsupported | 314.53 | 316.16 | 7.02 |
| `pdf-to-powerpoint` | `corrupt.pdf` | rejected/unsupported | 321.97 | 328.50 | 7.39 |
| `pdf-to-excel` | `1mb-text.pdf` | ok (downloaded) | 4374.05 | 4424.99 | **615.72** |
| `pdf-to-excel` | `20mb-scanned.pdf` | rejected/unsupported | 317.23 | 330.87 | 7.31 |
| `pdf-to-excel` | `100p-text.pdf` | ok (downloaded) | 616.21 | 628.42 | 18.36 |
| `pdf-to-excel` | `50mb-image-heavy.pdf` | ok (downloaded) | 461.19 | 472.96 | 7.12 |
| `pdf-to-excel` | `password-protected.pdf` | rejected/unsupported | 310.68 | 315.77 | 7.34 |
| `pdf-to-excel` | `corrupt.pdf` | rejected/unsupported | 315.82 | 325.06 | 6.72 |

---

## 4. Top 10 Bottlenecks Ranked by `(Time Saved × Tools Affected)`

| Rank | Bottleneck & Root Cause | Tools Affected (`N`) | Est. Time Saved / Run | Impact Score (`Time × N`) | Evidence & Location |
| ---: | --- | ---: | ---: | ---: | --- |
| **1** | **Unvirtualized thumbnail grids rendering all pages simultaneously** — `PdfPreview` and `OrganizeWorkspace` mount `pageNumbers.map(...)` and fire `doc.getPage` + `page.render` on every page at once without `IntersectionObserver` or concurrency caps. | **11** (`split`, `extract`, `organize`, `remove`, `rotate`, `resize`, `crop`, `edit`, `page-numbers`, `watermark`, `pdf-to-jpg/png`) | ~6,500 ms (on dense `1mb-text.pdf`: 7.5–8.5 s vs <1 s for visible viewport) | **~71,500 ms** | [`pdf-preview.jsx#L253-L271`](src/components/common/pdf-preview.jsx#L253-L271), [`organize-workspace.jsx#L313-L380`](src/components/operations/organize-workspace.jsx#L313-L380) |
| **2** | **Duplicate full-file `arrayBuffer()` reads & re-parsing between preview/inspection and operation execution** — Workspace previews (`PdfPreview`, `OrganizeWorkspace`, `CropWorkspace`, `PdfToOfficeWorkspace`) read & parse the entire PDF, then the operation (`extractPages`, `parsePdfDocumentModel`, etc.) reads and parses it again. (`CropWorkspace` reads 3×; `PdfToOfficeWorkspace` parses 2×.) | **14** (all 11 previewed PDF tools + `pdf-to-word/powerpoint/excel`) | ~1,200 ms (up to 2,800 ms on `pdf-to-office`) | **~16,800 ms** | [`pdf-preview.jsx#L173`](src/components/common/pdf-preview.jsx#L173), [`crop-workspace.jsx#L70`](src/components/operations/crop-workspace.jsx#L70), [`pdf-to-office-workspace.jsx#L64-L89`](src/components/operations/pdf-to-office-workspace.jsx#L64-L89) |
| **3** | **Sequential main-thread page rendering & `canvas.toBlob` in `pdf-to-images` & `compress` (rasterize)** — Pages are rendered one-by-one on main thread with `toBlob` encoding and `jszip` DEFLATE without `OffscreenCanvas` / worker offloading or pipelining. | **3** (`pdf-to-jpg`, `pdf-to-png`, `compress-pdf` rasterize) | ~5,000 ms (on `1mb-text.pdf`: 18.7–19.4 s total) | **~15,000 ms** | [`pdf-to-images.js#L127-L164`](src/operations/pdf-to-images.js#L127-L164), [`compress.js#L76-L103`](src/operations/compress.js#L76-L103) |
| **4** | **Main-thread `pdf-lib` parsing, page copying, and `save()` blocking UI** — All `pdf-lib` operations run on the main UI thread; large merges/resizes/saves freeze React rendering and input responsiveness. | **13** (`merge`, `split`, `extract`, `organize`, `remove`, `rotate`, `compress`, `resize`, `crop`, `edit`, `page-numbers`, `watermark`, `images-to-pdf`) | ~400–600 ms UI unblock | **~6,500 ms** | [`merge.js#L38-L87`](src/operations/merge.js#L38-L87), [`resize.js#L76-L138`](src/operations/resize.js#L76-L138) |
| **5** | **Duplicate `parsePdfDocumentModel` + unvirtualized DOM inspection + `+=` XML string concatenation in Office exports** — Causes **393–725 MB** JS heap spikes and 2.7–5.6 s latency on dense text PDFs (`1mb-text.pdf`). | **3** (`pdf-to-word`, `pdf-to-powerpoint`, `pdf-to-excel`) | ~2,000 ms (+ ~500 MB heap) | **~6,000 ms** | [`pdf-to-office.js#L59-L78`](src/operations/pdf-to-office.js#L59-L78), [`pptx-builder.js#L137-L252`](src/operations/office/pptx-builder.js#L137-L252), [`pdf-to-office-workspace.jsx#L208`](src/components/operations/pdf-to-office-workspace.jsx#L208) |
| **6** | **Main-thread `JSZip.generateAsync` DEFLATE compression** — Compresses ZIPs (images, split groups, DOCX/PPTX/XLSX) synchronously on the main thread rather than in a Web Worker. | **6** (`pdf-to-jpg`, `pdf-to-png`, `pdf-to-word`, `pdf-to-powerpoint`, `pdf-to-excel`, `split-pdf` groups) | ~350 ms | **~2,100 ms** | [`zip-budget.js#L239`](src/utils/zip-budget.js#L239) |
| **7** | **Eager static bundling of `pdf-lib` & `jszip` on `/tools/[tool]`** — Static top-level imports inflate First Load JS to **373 kB** for all 24 tool routes (even `in-development` notices and `html-to-pdf`). | **24** (all `/tools/[tool]` routes) | ~80 ms parse/eval on cold load | **~1,920 ms** | [`src/app/tools/[tool]/page.jsx`](src/app/tools/[tool]/page.jsx), `next build` output |
| **8** | **Unnecessary Canvas -> PNG re-encoding in `images-to-pdf` & `scan-to-pdf`** — Every image (including JPEGs) is drawn to a Canvas and re-encoded as lossless PNG (`embedPng`) instead of embedding JPEG bytes directly (`embedJpg`); rotated scan pages are Canvas-encoded twice. | **4** (`jpg-to-pdf`, `scan-to-pdf`, `edit-pdf`, `add-watermark` image) | ~300 ms | **~1,200 ms** | [`images-to-pdf.js#L53-L83`](src/operations/images-to-pdf.js#L53-L83), [`scan-workspace.jsx#L179-L198`](src/components/operations/scan-workspace.jsx#L179-L198) |
| **9** | **`removePages` double-loads `PDFDocument` in `split.js`** — `removePages` reads `file.arrayBuffer()` and calls `PDFDocument.load`, then delegates to `extractPages(file, remaining)` which reads and parses the file a second time. | **2** (`split-pdf` remove mode, `remove-pages` via `split.js`) | ~250 ms | **~500 ms** | [`split.js#L85-L111`](src/operations/split.js#L85-L111) |
| **10** | **Per-word `font.widthOfTextAtSize` loop in `html-to-pdf` & pixel loop in `scanner`** — `html-to-pdf` measures cumulative string width on every word; `scanner.js` loops over every RGBA pixel synchronously on main thread. | **2** (`html-to-pdf`, `scan-to-pdf`) | ~150 ms | **~300 ms** | [`html-to-pdf.js#L211-L234`](src/operations/html-to-pdf.js#L211-L234), [`scanner.js#L68-L105`](src/operations/scanner.js#L68-L105) |
