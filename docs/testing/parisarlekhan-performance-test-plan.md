# ParisarLekhan — Performance & Reliability Test Plan

## 1. Unit Tests (`vitest run`)

- Shared validation (`tests/unit/file-validator.test.js`, `tests/unit/hardening.test.js`): size, count, extension, MIME mismatch, `%PDF-` magic bytes, encrypted/corrupt detection.
- Concurrency & worker pool (`tests/unit/concurrency-guard.test.js`, `tests/unit/perf-architecture.test.js`): single-job tab lock, `terminateAll()` rejection of active/queued tasks, engine-kind routing, pure helper isolation (`COMPRESS_PRESETS`, `computeRedactRect`).
- Smart Assignment (`tests/unit/smart-assignment-*.test.js`): 250 MB per-file / 500 MB combined / 20-file limits, import validation, page ordering/rotation, health checks, regression flows.
- Output integrity (`tests/unit/output-leanness.test.js`, `tests/unit/six-tools-validation.test.js`, `tests/unit/final-qa-20-tools.test.js`): pdf.js reopening, exact page count & order, selectable text after Compress, 10-cycle repeated-use lock leak check.
- Studo & VidCompressor (`tests/unit/offers-*.test.js`, `tests/unit/vidcompressor-*.test.ts`, `tests/unit/home-landing.test.js`): UI contracts, theme defaults, trust rules, resolution bounds, streaming limits.

## 2. Build & Static Checks

- `npm run typecheck` (`tsc --noEmit`)
- `npm run lint` (`eslint .`)
- `npm run build` (`validate-env` + `next build --webpack` + `generate-sw`)
- `npm run seo:check` (`scripts/validate-seo.mjs`)

## 3. Runtime / E2E Checks (Playwright Chromium)

- Route smoke check across `/`, `/tools`, `/smart-assignment`, `/tools/merge-pdf`, `/tools/compress-pdf`, `/tools/edit-pdf`, `/tools/pdf-to-jpg`, `/tools/pdf-to-word`, `/offers`, and `/vidcompressor`:
  - Assert `0` uncaught `pageerror`s and `0` unexpected `console.error`s.
  - Assert `scrollWidth <= innerWidth` (no horizontal overflow).
  - Verify dark default (`data-theme="dark"`) and live Light/Dark switching.
- Existing E2E scripts in `tests/e2e/vidcompressor-*.mjs` cover audio/video playback, resolution bounds, reliability, and direct-to-disk streaming.

## 4. Regression Guarantees

- Extracting `COMPRESS_PRESETS` and `computeRedactRect` preserves identical runtime values and worker execution paths.
- Lazy-loading `pdf-lib` keeps identical output bytes, page counts, and error messages for both browser workers and Node fallbacks.
- Test fixtures remain strictly synthetic; zero private user files are committed.
