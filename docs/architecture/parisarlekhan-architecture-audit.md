# ParisarLekhan — System Architecture Audit

**Branch:** `feat/parisarlekhan-performance-architecture`  
**Scope:** Full repository audit of Next.js App Router, workers, document processing, dependencies, memory management, and reliability.

## 1. Architecture Summary

- **Rendering model:** Static export (`output: 'export'`), `51` prerendered HTML pages, zero server-side PDF upload endpoints.
- **Processing model:** Browser-only across PDF tools, Smart Assignment, and VidCompressor; only Studo (`/offers*`, `/admin/offers`) calls Supabase over the network.
- **Worker pools (`src/workers/pool-registry.js`):**
  - `pdf-lib.worker.js` — `merge`, `split`, `organize`, `rotate`, `crop`, `resize`, `overlays`, `compress`, `images-to-pdf`, `html-to-pdf`
  - `pdfjs-office.worker.js` — `pdf-to-images`, `pdf-to-office` (Word/PPTX/Excel via `fflate` streaming ZIP)
  - `scanner.worker.js` — edge detection, contrast, greyscale transforms
  - `src/features/vidcompressor/workers/compression.worker.ts` — WebCodecs + Mediabunny
- **Tool lazy loading (`src/components/operations/tool-workspace-loader.jsx`):** Uses `next/dynamic` per slug wrapped in `retryImport` (`3` retries).

## 2. Prioritized Findings

### High Impact

1. **Eager `pdf-lib` leakage into `/tools/compress-pdf` (`+188.5 KB` gz) — FIXED**
   - `src/operations/compress.js` statically imported `analyzePdfResources` and `stripMetadataAndThumbnails` from `src/utils/pdf-image-recompressor.js`, which statically imports `pdf-lib`. Those functions are only used in the non-worker (Node/Vitest) fallback.
2. **Eager `pdf-lib` leakage into `/tools/edit-pdf` (`+189.4 KB` gz) — FIXED**
   - `src/operations/overlays.js` statically imported `stripPageTextUnderRects` from `src/utils/pdf-redaction-stripper.js`, which statically imports `pdf-lib`. Only `computeRedactRect` (pure math) is needed outside the non-worker fallback.
3. **Eager `pdf-lib` leakage into `/smart-assignment` (`+189.4 KB` gz) — FIXED**
   - Both `src/operations/smart-assignment.js` and `src/operations/smart-assignment-health.js` statically imported `pdf-lib` at module top level, downloading `390 KB` raw before the user picks any file.
4. **Worker pool `terminateAll()` could leave active Promises hanging — FIXED**
   - `src/workers/worker-pool.js` terminated busy workers in `terminateAll()` without calling `cleanupTask()` or rejecting `slot.currentTask`.

### Medium Impact

5. **File-interaction pre-warming always spawned `pdf-lib` worker — FIXED**
   - `src/utils/prefetch-engine.js` `prefetchOnFileInteraction()` always warmed `'pdf-lib'` even on `pdfjs-office` routes (`/tools/pdf-to-word`, `/tools/pdf-to-jpg`).
6. **Smart Assignment page assembly still runs on main thread — OPEN (documented)**
   - `compileAssignment()` in `src/operations/smart-assignment.js` delegates resize/header/page-number passes to worker-backed operations, and bounds `pdfDocCache` to `2` open PDFs, but runs the initial page-copy/image-embed loop on the main thread with `setTimeout(0)` yields. Moving full Smart Assignment compilation into `pdf-lib.worker.js` is recommended next for 100+ MB inputs.
7. **Unused font packages in `package.json` — OPEN (documented)**
   - `@fontsource-variable/inter`, `@fontsource/jetbrains-mono`, `@fontsource/noto-sans-devanagari`, and `@fontsource/schibsted-grotesk` have `0` imports across `src/`, `scripts/`, `tests/`, and `public/` (the app self-hosts `/fonts/inter-latin.v1.woff2` in `globals.css`). Safe removal candidates during next online dependency cleanup.
8. **Duplicate ZIP libraries (`jszip` + `fflate`) — OPEN (documented)**
   - Production code uses `fflate` exclusively (`docx-builder`, `pptx-builder`, `xlsx-builder`, `pdf-to-images`, `split`, `output-verifier`). `jszip` is only imported by `src/utils/zip-budget.js`, which has `0` production callers (covered only by `tests/unit/zip-budget.test.js`).

### Low Impact

9. **7 pre-existing ESLint warnings**
   - `react-hooks/exhaustive-deps` in `pdf-preview.jsx`, `organize-workspace.jsx`, `pdf-page-editor.jsx`, `admin-verification-panel.jsx`, and `@next/next/no-img-element` in `images-to-pdf-workspace.jsx` and `scan-workspace.jsx` (blob preview images where `next/image` is not applicable).
10. **Smart Assignment `buildAssignmentManifest` PDF page count fallback**
    - Missing `updateMetadata: false` on `PDFDocument.load` line 269 — **FIXED**.

## 3. Privacy & Network Boundary Confirmation

- **ParisarLekhan PDF tools & Smart Assignment:** Local browser processing only (`pdf-lib`, `pdfjs-dist`, `fflate`, `dompurify`, `tesseract.js` lazy OCR). Zero upload endpoints.
- **VidCompressor:** Local Web Worker (`mediabunny` + WebCodecs). Zero upload endpoints.
- **Studo (`/offers*`, `/admin/offers`):** Queries Supabase (`@supabase/supabase-js`) for published offer listings and admin verification workflows.
