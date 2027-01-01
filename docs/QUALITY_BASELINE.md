# Quality Baseline — 21 Image & Video-Image Tools (`convertonlinething`)

## 1. Baseline Test Run Status
- **`packages/shared` typecheck:** Passed (1.2 s) — confirmed in user terminal screenshot.
- **`packages/tool-catalog` typecheck:** Passed (758 ms) — confirmed in user terminal screenshot.
- **`packages/media-engine` typecheck:** Passed (1.5 s) after fixing `probe.streams` / `probe.format` nullability in `extract-from-video.ts`, `gif-to-video.ts`, and `image-to-video.ts`.
- **`apps/web` typecheck:** One literal-type error (`fps: number` → `24 | 30 | 60` in `ImageToVideoWorkbench.tsx`) **fixed on disk**, awaiting re-run.
- **`pnpm lint`, `pnpm build`, `pnpm test:unit`, `pnpm test:integration`, `pnpm test:e2e`:** Not yet executed on the latest 21-tool changes; run locally from `d:\OneDrive\Desktop\convertonlinething`.

## 2. Shared Cross-Tool Hardening Fixes Applied
1. **P1 — Intermediate segmentation mask leak (`changeBackground` / `removeBackground`):** Added `try { ... } finally { await fsp.rm(maskOutputPath, { force: true }); }` in `packages/media-engine/src/workflows/change-background.ts` so intermediate masks are always deleted on success, failure, or cancellation.
2. **P1 — Missing CLI `-limit area` (`inspectImage` / `runMagickAtomic`):** Added explicit `-limit area 128MP` inside `limitArgs()` in `packages/media-engine/src/imagemagick/image.ts` so decompression-bomb protection is enforced even when `imagemagick-policy.xml` is not mounted (e.g., local Windows dev).

## 3. Prioritized Shared Repair Backlog

### P0 — Data loss, invalid output, security, false success
- None remaining open in static audit after `downloadToken` verification, `runMagickAtomic()`, and explicit no-fake-mask guards. **Verify live** with `pnpm test:integration` and `pnpm test:e2e`.

### P1 — Wrong dimensions / colour / transparency / timing / unreliable conversion
- **Multi-frame / multi-page preservation:** `convertImage` currently exports a single selected frame (`frameIndex`) for GIF/TIFF/WebP. Add animated GIF→WebP preservation and multi-page TIFF/GIF ZIP export where supported.
- **WEBP lossless toggle:** `ImageConverterWorkbench` currently exposes a quality slider only; add explicit lossless WebP mode when installed encoder supports it.
- **Local ONNX segmentation:** Install `onnxruntime-node` + Apache 2.0 `u2netp.onnx` / `u2net.onnx` weights to unblock `Change background` and `Remove background` ([IMAGE_SEGMENTATION.md](./IMAGE_SEGMENTATION.md)).
- **DNG / RAW toolchain:** `DNG Converter` remains `coming-soon` pending verified RAW decoder and genuine DNG writer.

### P2 — Errors, UX friction, accessibility & coverage
- Add integration tests for `extract-from-video`, `image-to-video`, `gif-to-video`, and `change-gif-speed`.
- Add per-tool Playwright E2E flows across 360px, 390px, tablet, and desktop viewports in light and dark mode.
- Add animated GIF original duration estimation in `ChangeGifSpeedWorkbench` and `GifToVideoWorkbench` (requires returning per-frame delay sum from `/v1/inspect`).

### P3 — Visual polish & minor refinements
- Deduplicate repetitive XHR upload boilerplate in `apps/web/lib/api-client.ts` into a shared helper (safe refactor after baseline tests pass).
- Add keyboard-accessible before/after slider refinement and consistent `aria-live` progress announcements across all workbenches.
