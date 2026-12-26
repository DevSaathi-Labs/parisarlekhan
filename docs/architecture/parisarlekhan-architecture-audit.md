# ParisarLekhan — System Architecture Audit

**Branch:** `feat/parisarlekhan-performance-architecture`  
**Scope:** Full repository audit of Next.js App Router, workers, document processing, dependencies, memory management, and reliability.

## 1. Architecture Summary

- **Rendering model:** Static export (`output: 'export'`), `51` prerendered HTML pages, zero server-side PDF upload endpoints.
- **Processing model:** Browser-only across PDF tools, Smart Assignment, and VidCompressor; only Studo (`/offers*`, `/admin/offers`) calls Supabase over the network.
- **Worker pools (`src/workers/pool-registry.js`):**
  - `pdf-lib.worker.js` — `merge`, `split`, `organize`, `rotate`, `crop`, `resize`, `overlays`, `compress`, `images-to-pdf`, `html-to-pdf`, `assemble-assignment`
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
4. **Worker pool lifecycle bugs (`terminateAll()`, abort timers, queued listeners, `onmessageerror`) — FIXED**
   - `src/workers/worker-pool.js` previously terminated busy workers without rejecting active Promises or clearing listeners; now `detachAndTerminateWorker()` clears `onmessage`/`onerror`/`onmessageerror`, `cleanupTask()` cancels active `timeoutHandle` timers on abort, `dispatchToSlot()` removes queued abort listeners before attaching the active abort handler, `onmessageerror` rejects cleanly with `ERR_WORKER_MESSAGE_ERROR`, and `terminateAll()` snapshots `slots.slice()` before terminating/rejecting both active and queued tasks.
5. **Synchronous double-click & stale closure risks in `useOperationRunner` — FIXED**
   - `src/hooks/use-operation-runner.js` now guards `run()` with `runningRef.current`, keeps `lowMemoryModeRef.current` in sync across `checkMemory()`/`reset()` calls in the same handler, and clears `abortControllerRef.current` before calling `controller.abort()`.

### Medium Impact

6. **File-interaction pre-warming & memory guard ignored route slug — FIXED**
   - `src/utils/prefetch-engine.js` exports `resolveToolSlug(explicitSlug)` and deduplicates warm requests with a `warmedKinds` `Set`.
   - `src/components/common/file-dropzone.jsx` accepts optional `toolSlug` and resolves the active `/tools/<slug>` route so both `prefetchOnFileInteraction()` and `evaluateMemoryGuard()` use the tool's real engine and memory factor instead of defaulting to `'pdf-lib'` / `'compress-pdf'`.
7. **Smart Assignment page assembly ran on main thread & swallowed cancellation — FIXED**
   - Added `'assemble-assignment'` handler to `src/workers/pdf-lib.worker.js` with bounded 2-doc `sourceDocCache`, chunked `yieldToEventLoop()`, progress updates, and `SAVE_OPTIONS` (`{ useObjectStreams: true, addDefaultPage: false }`).
   - Updated `src/operations/smart-assignment.js` to transfer unique source PDF buffers and pre-processed image buffers zero-copy to the worker pool when available (preserving Node/Vitest fallback for injected `imageProcessor`), propagate `signal` to `resizePdfPages`/`addTextOverlay`/`addPageNumbers`, never swallow cancellation errors in downstream `catch` blocks, validate non-empty output (`finalBlob.size > 0`), guard `processAdjustedImageForPdf` against missing 2D context / thrown draw errors, and avoid redundant `intermediateBytes` -> `File` -> `arrayBuffer()` copies.
8. **Unused font packages in `package.json` — OPEN (documented)**
   - `@fontsource-variable/inter`, `@fontsource/jetbrains-mono`, `@fontsource/noto-sans-devanagari`, and `@fontsource/schibsted-grotesk` have `0` imports across `src/`, `scripts/`, `tests/`, and `public/` (the app self-hosts `/fonts/inter-latin.v1.woff2` in `globals.css`). Safe removal candidates during next online dependency cleanup.
9. **Duplicate ZIP libraries (`jszip` + `fflate`) — OPEN (documented)**
   - Production code uses `fflate` exclusively (`docx-builder`, `pptx-builder`, `xlsx-builder`, `pdf-to-images`, `split`, `output-verifier`). `jszip` is only imported by `src/utils/zip-budget.js`, which has `0` production callers (covered only by `tests/unit/zip-budget.test.js`).

### Low Impact

10. **Pre-existing ESLint warnings (`6 -> 0`) — FIXED**
    - Captured `canvasRef.current` inside effect scope before cleanup in `pdf-preview.jsx` and `organize-workspace.jsx` (fixes real unmount canvas-clearing leak).
    - Stabilized `onLoadSuccess` / `onDocumentReady` via refs in `pdf-preview.jsx` and `pdf-page-editor.jsx`.
    - Memoized `allowedNextStatuses` in `admin-verification-panel.jsx`.
    - Added targeted `eslint-disable-next-line @next/next/no-img-element` with local blob-URL rationale in `scan-workspace.jsx`.
11. **Smart Assignment `buildAssignmentManifest` PDF page count fallback**
    - Missing `updateMetadata: false` on `PDFDocument.load` line 269 — **FIXED**.

## 3. Privacy & Network Boundary Confirmation

- **ParisarLekhan PDF tools & Smart Assignment:** Local browser processing only (`pdf-lib`, `pdfjs-dist`, `fflate`, `dompurify`, `tesseract.js` lazy OCR). Zero upload endpoints.
- **VidCompressor:** Local Web Worker (`mediabunny` + WebCodecs). Zero upload endpoints.
- **Studo (`/offers*`, `/admin/offers`):** Queries Supabase (`@supabase/supabase-js`) for published offer listings and admin verification workflows.
