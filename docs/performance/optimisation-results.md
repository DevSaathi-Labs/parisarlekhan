# ParisarLekhan — Optimisation Results (Before vs After)

**Environment:** Windows `10.0.26300`, `11th Gen Intel(R) Core(TM) i5-11260H @ 2.60GHz` (12 CPUs), `15.7 GB` RAM, Node.js `v22.19.0`, Next.js `16.5.1` (Webpack, `output: 'export'`).

## 1. Initial Route JS Bundle Reduction (Measured from `out/`)

| Route | Before Raw | After Raw | Before Gzip | After Gzip | Delta (Gzip) |
|---|---:|---:|---:|---:|---:|
| `/smart-assignment` | `1,194.1 KB` | **`741.1 KB`** | `419.9 KB` | **`230.5 KB`** | **`-189.4 KB` (`-45.1%`)** |
| `/tools/compress-pdf` | `1,116.9 KB` | **`665.5 KB`** | `402.1 KB` | **`213.6 KB`** | **`-188.5 KB` (`-46.9%`)** |
| `/tools/edit-pdf` | `1,128.0 KB` | **`674.7 KB`** | `404.3 KB` | **`214.9 KB`** | **`-189.4 KB` (`-46.8%`)** |
| `/tools/merge-pdf` | `641.8 KB` | `642.0 KB` | `204.7 KB` | `204.8 KB` | `+0.1 KB` (noise) |
| `/tools/split-pdf` | `664.6 KB` | `666.9 KB` | `213.6 KB` | `214.7 KB` | `+1.1 KB` |
| `/tools/pdf-to-jpg` | `662.4 KB` | `664.7 KB` | `212.8 KB` | `213.9 KB` | `+1.1 KB` |
| `/tools/pdf-to-word` | `686.0 KB` | `688.2 KB` | `217.5 KB` | `218.5 KB` | `+1.0 KB` |
| `/` | `614.1 KB` | `614.1 KB` | `192.5 KB` | `192.5 KB` | `0.0 KB` |
| `/tools` | `636.4 KB` | `636.6 KB` | `200.6 KB` | `200.6 KB` | `0.0 KB` |
| `/vidcompressor` | `644.7 KB` | `644.7 KB` | `203.7 KB` | `203.8 KB` | `+0.1 KB` |

## 2. Build & Verification Timings

| Check | Before | After | Result |
|---|---:|---:|---|
| `npm run typecheck` | `3.12 s` | **`1.90 s`** | Passed (`0` errors) |
| `npm run lint` | `26.42 s` | `25.99 s` | Passed (`0` errors, `7` warnings) |
| `npm test` | `12.51 s` (`59` files, `429` tests) | `13.22 s` (`60` files, `432` tests) | Passed (`432/432`) |
| `npm run build` | `26.49 s` | **`24.66 s`** | Passed (`51/51` static pages) |

## 3. Changes Implemented

1. Extracted pure-data `src/utils/compress-presets.js` and dynamically imported `src/utils/pdf-image-recompressor.js` inside the non-worker fallback of `src/operations/compress.js`.
2. Extracted pure-math `src/utils/redact-geometry.js` and dynamically imported `src/utils/pdf-redaction-stripper.js` inside the non-worker fallback of `src/operations/overlays.js`.
3. Removed top-level static `pdf-lib` imports from `src/operations/smart-assignment.js` and `src/operations/smart-assignment-health.js`, lazy-loading `pdf-lib` only when PDF parsing/compiling runs (also added `updateMetadata: false` on manifest inspection).
4. Fixed `src/workers/worker-pool.js` `terminateAll()` so busy workers' Promises reject cleanly with `ERR_CANCELLED` and release timers/abort listeners.
5. Updated `src/utils/prefetch-engine.js` `prefetchOnFileInteraction(slug)` so `pdfjs-office` routes warm their matching worker pool instead of `pdf-lib`.
6. Added `tests/unit/perf-architecture.test.js` covering worker teardown, engine-kind routing, and pure helper boundaries.

## 4. Follow-Up Hardening Pass (Worker Offloading, Lifecycle & Zero Warnings)

Verified on the same machine after commit `025c18d`:

| Check | Pre-Pass (`025c18d`) | Post-Pass | Result |
|---|---:|---:|---|
| `npm run typecheck` | `1.5 s` | **`1.77 s`** | Passed (`0` errors) |
| `npm run lint` | `0` errors, `6` warnings | **`24.84 s`** | Passed (**`0` errors, `0` warnings**) |
| `npm test` | `59/60` files (`445/446` — pre-existing `home-landing.test.js` mismatch) | **`11.05 s`** | Passed (**`60/60` files, `446/446` tests**) |
| `npm run build` | `20.63 s` (`51/51`) | **`22.50 s`** | Passed (`51/51` static pages + SW kill-switch) |
| `npm run seo:check` | — | **`0.70 s`** | Passed (`39` indexable + `4` noindex) |

Route JS sizes measured from `out/` (all initial HTML scripts clean of `pdf-lib`, `pdfjs`, `tesseract`, and `jszip`):

| Route | Pre-Pass Raw / Gzip | Post-Pass Raw / Gzip | Scripts |
|---|---:|---:|---:|
| `/` | `616.4 KB` / `193.5 KB` | `616.4 KB` / `193.5 KB` | `11` |
| `/tools` | `637.0 KB` / `201.0 KB` | `637.7 KB` / `201.2 KB` | `13` |
| `/smart-assignment` | `741.8 KB` / `231.0 KB` | `744.1 KB` / `231.6 KB` | `15` |
| `/tools/*` (9 sampled tools) | `613.9 KB` / `193.8 KB` | `614.4 KB` / `193.9 KB` | `13` |
| `/vidcompressor` | `645.1 KB` / `204.1 KB` | `645.1 KB` / `204.1 KB` | `14` |
| `/offers` | `939.0 KB` / `281.9 KB` | `939.0 KB` / `281.9 KB` | `17` |

Additional fixes completed in this pass:
1. `src/workers/worker-pool.js`: detached all event handlers on teardown, cleared active timeout timers on abort, detached queued abort listeners upon slot promotion, handled `onmessageerror` (`ERR_WORKER_MESSAGE_ERROR`), and snapshotted `slots.slice()` in `terminateAll()`.
2. `src/hooks/use-operation-runner.js`: added synchronous `runningRef` lock guard, `lowMemoryModeRef` sync across `checkMemory()`/`reset()`, and cleared `abortControllerRef` before invoking `abort()`.
3. `src/utils/prefetch-engine.js` & `src/components/common/file-dropzone.jsx`: added `resolveToolSlug()`, idempotent `warmedKinds` tracking, and passed resolved route slug into both `prefetchOnFileInteraction()` and `evaluateMemoryGuard()`.
4. `src/workers/pdf-lib.worker.js` & `src/operations/smart-assignment.js`: added `'assemble-assignment'` worker handler with bounded 2-doc cache and zero-copy buffer transfers, propagated `signal` through downstream passes without swallowing cancellation errors, validated `finalBlob.size > 0`, guarded `processAdjustedImageForPdf`, and cut redundant intermediate `File`/`arrayBuffer()` copies.
5. Cleared all `6` remaining ESLint warnings across `pdf-preview.jsx`, `organize-workspace.jsx`, `pdf-page-editor.jsx`, `admin-verification-panel.jsx`, and `scan-workspace.jsx` (including real unmount canvas-clearing leaks).
6. Expanded `tests/unit/perf-architecture.test.js` and `tests/unit/smart-assignment-export.test.js`, and aligned `tests/unit/home-landing.test.js` with committed `DirectEmailActions`.

## 5. Known Limitations

- Initial JS includes shared Next/React runtime chunks (`~193.5 KB` gz on `/`); eliminating framework baseline bytes is not feasible without changing frameworks.
- Unused `@fontsource*` packages and `jszip` remain in `package.json` pending an online dependency-cleanup PR.
- Real-device mobile stress testing (e.g., 3 GB RAM phones) and the 4 in-development tools remain separate validation/product milestones.
