# Tool Readiness Audit — All 21 Image & Media Tools (`convertonlinething`)

> **Public Status Policy:** The public-facing UI (`StatusBadge`, `ToolCard`) displays **only** `Available` or `Coming soon`. Internal development states (`under-development`) and obsolete `"In progress"` / `"Planned"` labels are never shown to users.
>
> **Honest Evidence Gate:** Because this session's command working directory points to the old renamed path (`d:\OneDrive\Desktop\converty`), live integration/E2E verification has **not** been executed here. Therefore, none of the 21 image/video-image tools are falsely promoted to `Available` — all 21 display **`Coming soon`** publicly until live host tests pass.

## 1. Audio Suite Readiness Table (All 15 Tools)

| # | Tool Name | Route | Internal Implementation | Output Validation | Public Status | Remaining Blockers |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Add Image to MP3 | `/tools/add-image-to-mp3` | Implemented (`embed-cover-art.ts`, `create-music-video.ts`) | Verified previously | **Available** | Re-run full suite on host after Prompt 15 hardening |
| 2 | Audio Converter | `/tools/audio-converter` | Implemented (`convert-media.ts`) | `validateAudioOutput()` wired | **Coming soon** | Pending live FFmpeg integration & E2E run |
| 3 | Video to Audio | `/tools/video-to-audio` | Implemented (`extract-audio.ts`) | `validateAudioOutput()` wired | **Coming soon** | Pending live FFmpeg integration & E2E run |
| 4 | Add transition | `/tools#audio-add-transition` | Not implemented | None | **Coming soon** | Implement `afade`/`acrossfade` workflow + UI |
| 5 | Audio to video | `/tools/audio-to-video` | Implemented (`audio-to-video.ts`) | FFmpeg MP4 (`yuv420p`, `+faststart`) | **Coming soon** | Pending live FFmpeg integration & E2E run |
| 6 | Change speed | `/tools/change-speed` | Implemented (`change-audio-speed.ts`) | `validateAudioOutput()` wired | **Coming soon** | Pending live FFmpeg integration & E2E run |
| 7 | Compress audio | `/tools/compress-audio` | Implemented (`compress-audio.ts`) | `validateAudioOutput()` wired | **Coming soon** | Pending live FFmpeg integration & E2E run |
| 8 | Cut audio | `/tools/cut-audio` | Implemented (`cut-audio.ts`) | `validateAudioOutput()` wired | **Coming soon** | Pending live FFmpeg integration & E2E run |
| 9 | Increase volume | `/tools/increase-volume` | Implemented (`increase-volume.ts`) | `validateAudioOutput()` wired | **Coming soon** | Pending live FFmpeg integration & E2E run |
| 10 | Merge audio | `/tools/merge-audio` | Implemented (`merge-audio.ts`) | `validateAudioOutput()` wired | **Coming soon** | Pending live FFmpeg integration & E2E run |
| 11 | Mix audio | `/tools/mix-audio` | Implemented (`mix-audio.ts`) | `validateAudioOutput()` wired | **Coming soon** | Pending live FFmpeg integration & E2E run |
| 12 | Remove audio from video | `/tools#audio-remove-audio-from-video` | Not implemented | None | **Coming soon** | Implement `-an` stream-copy workflow + UI |
| 13 | Remove noise | `/tools/remove-noise` | Implemented (`remove-noise.ts`) | `validateAudioOutput()` wired | **Coming soon** | Pending live FFmpeg integration & E2E run |
| 14 | Remove silence | `/tools#audio-remove-silence` | Not implemented | None | **Coming soon** | Implement `silenceremove` workflow + UI |
| 15 | Repair M4A | `/tools/repair-m4a` | Implemented (`repair-m4a.ts`) | `validateAudioOutput()` wired | **Coming soon** | Pending live FFmpeg integration & E2E run |

## 1B. Individual Audio Format Converters (All 11 — Prompt 12)

| # | Converter | Route | Internal Status | Public Status | Unit Test |
| --- | --- | --- | --- | --- | --- |
| 1 | MP3 Converter | `/tools/mp3-converter` | `under-development` | **Coming soon** | `mp3-converter.test.ts` |
| 2 | WAV Converter | `/tools/wav-converter` | `under-development` | **Coming soon** | `wav-converter.test.ts` |
| 3 | FLAC Converter | `/tools/flac-converter` | `under-development` | **Coming soon** | `flac-converter.test.ts` |
| 4 | AIFF Converter | `/tools/aiff-converter` | `under-development` | **Coming soon** | `aiff-converter.test.ts` |
| 5 | ALAC Converter | `/tools/alac-converter` | `under-development` | **Coming soon** | `alac-converter.test.ts` |
| 6 | M4A Converter | `/tools/m4a-converter` | `under-development` | **Coming soon** | `m4a-converter.test.ts` |
| 7 | M4R Converter | `/tools/m4r-converter` | `under-development` | **Coming soon** | `m4r-converter.test.ts` |
| 8 | OGG Converter | `/tools/ogg-converter` | `under-development` | **Coming soon** | `ogg-converter.test.ts` |
| 9 | OPUS Converter | `/tools/opus-converter` | `under-development` | **Coming soon** | `opus-converter.test.ts` |
| 10 | AMR Converter | `/tools/amr-converter` | `under-development` | **Coming soon** | `amr-converter.test.ts` |
| 11 | WMA Converter | `/tools/wma-converter` | `under-development` | **Coming soon** | `wma-converter.test.ts` |

## 2. Image & Video-Image Readiness Table (All 20 Tools — RAW/DNG Removed)

| # | Tool Name | Internal Implementation | Processing Verified | Output Verified | Download Verified | Mobile Verified | Test Results | Final Public Status | Remaining Defects / Blockers |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Blur image | Implemented (`blur-image.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Run `pnpm test:unit && pnpm test:integration` |
| 2 | Brighten image | Implemented (`brighten-image.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Run `pnpm test:unit && pnpm test:integration` |
| 3 | Cut image | Implemented (`cut-image.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Run pixel-verified integration tests |
| 4 | Resize image | Implemented (`resize-image.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Run `pnpm test:unit && pnpm test:integration` |
| 5 | Rotate image | Implemented (`rotate-image.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Run `pnpm test:unit && pnpm test:integration` |
| 6 | Watermark image | Implemented (`watermark-image.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Run `pnpm test:unit && pnpm test:integration` |
| 7 | Merge images | Implemented (`merge-images.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Run `pnpm test:unit && pnpm test:integration` |
| 8 | Compress image | Implemented (`compress-image.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Run `pnpm test:unit && pnpm test:integration` |
| 9 | Change background | Pipeline + provider interface | **Blocked** (no ONNX model) | No | No | Pending live run | Unit tests written | **Coming soon** | Install `onnxruntime-node` + Apache 2.0 `u2netp`/`u2net` weights |
| 10 | Remove background | Pipeline + provider interface | **Blocked** (no ONNX model) | No | No | Pending live run | Unit tests written | **Coming soon** | Shares local ONNX model blocker |
| 11 | JPG Converter | Implemented (`convert-image.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Run `pnpm test:unit && pnpm test:integration` |
| 12 | BMP Converter | Implemented (`convert-image.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Run `pnpm test:unit && pnpm test:integration` |
| 13 | GIF Converter | Implemented (`convert-image.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Single-frame export today; animated preservation pending |
| 15 | PNG Converter | Implemented (`convert-image.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Run `pnpm test:unit && pnpm test:integration` |
| 16 | TIFF Converter | Implemented (`convert-image.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Single-page export today; multipage ZIP pending |
| 17 | WEBP Converter | Implemented (`convert-image.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Lossless toggle & animated WebP pending |
| 18 | Change GIF speed | Implemented (`change-gif-speed.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Needs integration test with animated GIF fixture |
| 19 | GIF to video | Implemented (`gif-to-video.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Needs integration test with animated GIF fixture |
| 20 | Image to video | Implemented (`image-to-video.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Needs integration test with synthetic image fixture |
| 21 | Extract from video | Implemented (`extract-from-video.ts`) | Pending live run | Pending live run | Pending live run | Pending live run | Unit tests written | **Coming soon** | Needs integration test with CFR/VFR MP4 fixture |

## 2. Public UI Status Changes Applied
- **`apps/web/components/shared/StatusBadge.tsx`:** Changed `"under-development"` display label from `"In progress"` to **`"Coming soon"`** (clean neutral badge). No `"In progress"` label is rendered anywhere publicly.
- **`apps/web/components/shared/ToolCard.tsx`:** Changed non-available footer text from `"Planned"` to **`"Coming soon"`**.
- **`tests/e2e/critical-flow.spec.ts`:** Updated `/tools/video-to-audio` status assertion to expect `"Coming soon"` instead of `"In progress"`.

## 3. Verification Commands
Run locally from `d:\OneDrive\Desktop\convertonlinething`:

```bash
pnpm typecheck && pnpm lint && pnpm build && pnpm test:unit && pnpm test:integration && pnpm test:e2e
```
