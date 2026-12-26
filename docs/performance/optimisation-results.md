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

## 4. Known Limitations

- Initial JS includes shared Next/React runtime chunks (`~192 KB` gz on `/`); eliminating framework baseline bytes is not feasible without changing frameworks.
- `compileAssignment()` still assembles Smart Assignment pages on the main thread (bounded `pdfDocCache` max 2 open PDFs). Moving full assembly into `pdf-lib.worker.js` is the highest-value follow-up for 100+ MB files.
