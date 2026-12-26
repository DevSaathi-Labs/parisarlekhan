# VidCompressor — Dynamic Output Resolution Implementation Report

**Branch:** `chore/optimize-github-actions` *(kept instead of switching to `feat/output-resolution-selection` because uncommitted working-tree changes were already present; no uncommitted work was discarded or overwritten)*

---

## 1. Initial Implementation Assessment
Before this change:
- `RESOLUTION_BOUNDS` in `presets.ts` used fixed landscape bounds (`1920×1080`, `1280×720`, `854×480`), causing portrait `1080×1920` inputs to downscale to `608×1080` under `1080p`.
- `VidCompressorWorkspace` reset `resolution` whenever `presetId` changed, breaking quality/resolution independence.
- `compression-engine.ts` returned requested `targetDims` rather than re-inspecting finalized output metadata, and did not probe `VideoEncoder.isConfigSupported` at target dimensions.

## 2. Files Created or Changed
- **Modified:**
  - `src/features/vidcompressor/config/presets.ts` — Orientation-aware bounding dimensions (Landscape, Portrait, Square), `isValidResolutionChoice`, `getResolutionBounds`, uniform no-upscale `getValidResolutionChoices`, even-integer rounding (`Math.floor(n / 2) * 2`).
  - `src/features/vidcompressor/model/errors.ts` — Added `INVALID_RESOLUTION` + next-step guidance.
  - `src/features/vidcompressor/model/worker-protocol.ts` — Added `originalWidth` and `originalHeight` to `CompressionOutputSummary`.
  - `src/features/vidcompressor/services/compression-engine.ts` — Worker-side resolution validation, `VideoEncoder.isConfigSupported` probe at target encoded dimensions, and post-finalization `inspectVideoFile()` output metadata extraction.
  - `src/features/vidcompressor/components/vidcompressor-workspace.tsx` — Decoupled quality presets from `resolution`; resets invalid resolution to `Original` with user notice when switching to a smaller video.
  - `src/features/vidcompressor/components/compression-settings.tsx` — Displays `"This video is already below the available resolution presets. Original resolution is recommended."` when all non-original presets are disabled, plus reset notice.
  - `src/features/vidcompressor/components/compression-result.tsx` — Displays verified `Original dimensions` and `Output dimensions`.
  - `docs/compression-pipeline.md`, `docs/troubleshooting.md`
- **Created:**
  - `tests/unit/vidcompressor-resolution.test.ts` (5 unit tests)
  - `tests/e2e/vidcompressor-resolution.mjs` (4 real-media Chromium E2E scenarios)
  - `docs/output-resolution-implementation-report.md`

## 3. Rotation, Orientation & Quality Preset Interaction
- `video-inspector.ts` extracts normalized display dimensions (`getDisplayWidth`/`getDisplayHeight`).
- Mediabunny `Conversion.init` accepts post-rotation display dimensions and normalizes pixel orientation on resize without double-applying rotation metadata (verified on a `1280×720` `90°`-rotated fixture -> `480×852`, `rotation: 0`).
- Changing `Smaller File` / `Balanced` / `Higher Quality` never alters the chosen `Output resolution`.

## 4. Test & Verification Results
- **Unit & Integration (`npm test`):** `58/58` files, `434/434` tests passed (`vidcompressor-resolution.test.ts`: 5/5 passed).
- **Real-Media Resolution E2E (`node tests/e2e/vidcompressor-resolution.mjs`):**
  - Landscape `1920×1080` (`aac`) → `480p` + `Smaller File` preset independent: verified output **`852×480`**, `avc` + `aac`, `1.216s`.
  - Portrait `720×1280` (`aac`) → `1080p` disabled, `480p`: verified output **`480×852`**, `avc` + `aac`, `1.216s`.
  - Small `360×640` → `1080p`/`720p`/`480p` disabled + recommendation message visible.
  - Rotated `90°` (`1280×720` encoded → `720×1280` display) → UI showed `Original (720 × 1280)`, `480p` output verified portrait **`480×852`**, `rotation: 0`.
- **Known Limitations:** Physical-device tests (`Safari macOS/iOS`, `Firefox`, `Edge`, `Android Chrome`) remain unverified on hardware.
