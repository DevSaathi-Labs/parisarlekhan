# Release Audit — 21 Image & Video-Image Tools (`convertonlinething`)

> **Honest Verification Notice:** This audit reflects **direct static & architectural inspection** of the repository at `d:\OneDrive\Desktop\convertonlinething`. Live shell execution (`pnpm typecheck`, `pnpm build`, `vitest`, `playwright`) and runtime benchmarks were **not** executed inside this session because the session's command working directory still points to the old renamed path (`d:\OneDrive\Desktop\converty`). No tool is promoted to `available` or claimed production-ready without actual passing test evidence.

## 1. Inventory Audit (All 21 Tools)

Zero duplicate IDs, zero duplicate routes, zero PDF/document overlaps in the 21-tool inventory.

| Tool | Route | Input / Output | Backend Implementation | Unit Tests | Integration Tests | E2E Test | Security / Cleanup | Status | Known Limitations |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Blur image | `/tools/blur-image` | Image → PNG/WEBP/JPG/TIFF/BMP/GIF | `blurImage` (`POST /v1/jobs/blur-image`) | Written (`blur-image.test.ts`), not re-run | Written (`blur-image.test.ts`), not re-run | Not added | `runMagickAtomic`, policy XML, `downloadToken`, `finally` cleanup | `under-development` | Awaiting live test run |
| Brighten image | `/tools/brighten-image` | Image → PNG/WEBP/JPG/TIFF/BMP/GIF | `brightenImage` (`POST /v1/jobs/brighten-image`) | Written, not re-run | Written, not re-run | Not added | Same | `under-development` | Awaiting live test run |
| Cut image | `/tools/cut-image` | Image → PNG/WEBP/JPG/TIFF/BMP/GIF | `cutImage` (`POST /v1/jobs/cut-image`) | Written, not re-run | Written, not re-run | Not added | Same | `under-development` | Awaiting live test run |
| Resize image | `/tools/resize-image` | Image → PNG/WEBP/JPG/TIFF/BMP/GIF | `resizeImage` (`POST /v1/jobs/resize-image`) | Written, not re-run | Written, not re-run | Not added | Same | `under-development` | Awaiting live test run |
| Rotate image | `/tools/rotate-image` | Image → PNG/WEBP/JPG/TIFF/BMP/GIF | `rotateImage` (`POST /v1/jobs/rotate-image`) | Written, not re-run | Written, not re-run | Not added | Same | `under-development` | Awaiting live test run |
| Watermark image | `/tools/watermark-image` | Image (+ logo) → PNG/WEBP/JPG/TIFF/BMP/GIF | `watermarkImage` (`POST /v1/jobs/watermark-image`) | Written, not re-run | Written, not re-run | Not added | Allowlisted fonts, text sanitization, `downloadToken` | `under-development` | Awaiting live test run |
| Merge images | `/tools/merge-images` | 2–20 images → PNG/WEBP/JPG/TIFF/BMP/GIF | `mergeImages` (`POST /v1/jobs/merge-images`) | Written, not re-run | Written, not re-run | Not added | Max 20 files, pre-flight pixel limits | `under-development` | Awaiting live test run |
| Compress image | `/tools/compress-image` | Image → JPG/WEBP/PNG/TIFF/BMP/GIF | `compressImage` (`POST /v1/jobs/compress-image`) | Written, not re-run | Written, not re-run | Not added | `runMagickAtomic`, policy XML | `under-development` | Awaiting live test run |
| JPG Converter | `/tools/jpg-converter` | Image ↔ JPG/PNG/WEBP/TIFF/BMP/GIF | `convertImage` (`POST /v1/jobs/convert-image`) | Written (`convert-image.test.ts`), not re-run | Written, not re-run | Not added | Alpha flattening matte required for JPG | `under-development` | Awaiting live test run |
| BMP Converter | `/tools/bmp-converter` | Image ↔ BMP/PNG/JPG/WEBP/TIFF/GIF | `convertImage` (`POST /v1/jobs/convert-image`) | Shared, not re-run | Shared, not re-run | Not added | Alpha flattening matte required for BMP | `under-development` | Awaiting live test run |
| PNG Converter | `/tools/png-converter` | Image ↔ PNG/JPG/WEBP/TIFF/BMP/GIF | `convertImage` (`POST /v1/jobs/convert-image`) | Shared, not re-run | Shared, not re-run | Not added | Lossless PNG, ICC preserved | `under-development` | Single-frame export for multi-frame inputs |
| TIFF Converter | `/tools/tiff-converter` | Image ↔ TIFF/PNG/JPG/WEBP/BMP/GIF | `convertImage` (`POST /v1/jobs/convert-image`) | Shared, not re-run | Shared, not re-run | Not added | LZW compression, ICC preserved | `under-development` | Single-page export; no ZIP multi-page export yet |
| WEBP Converter | `/tools/webp-converter` | Image ↔ WEBP/PNG/JPG/TIFF/BMP/GIF | `convertImage` (`POST /v1/jobs/convert-image`) | Shared, not re-run | Shared, not re-run | Not added | Quality slider | `under-development` | No lossless WebP toggle or animated WebP preservation yet |
| GIF Converter | `/tools/gif-converter` | Image ↔ GIF/PNG/JPG/WEBP/TIFF/BMP | `convertImage` (`POST /v1/jobs/convert-image`) | Shared, not re-run | Shared, not re-run | Not added | Explicit `frameIndex` selection | `under-development` | Single-frame export; no animated GIF→WebP or frame ZIP yet |
| Change background | `/tools/change-background` | Image (+ bg) → PNG/WEBP/JPG | `changeBackground` (`POST /v1/jobs/change-background`) | Written (`change-background.test.ts`), not re-run | Blocked (no ONNX model) | Not added | No third-party API; fails explicitly without provider | `under-development` | **Blocker:** `onnxruntime-node` + Apache 2.0 `u2net`/`u2netp` weights not installed ([IMAGE_SEGMENTATION.md](./IMAGE_SEGMENTATION.md)) |
| Remove background | `/tools/remove-background` | Image → PNG/WEBP (alpha) | `removeBackground` (`POST /v1/jobs/remove-background`) | Written (`remove-background.test.ts`), not re-run | Blocked (no ONNX model) | Not added | Enforces `hasAlpha`; fails explicitly without provider | `under-development` | Same shared ONNX blocker as Change background |
| **DNG Converter** | Coming soon | RAW/DNG (separate capability) | Not implemented | None | None | None | Policy blocks delegates | `coming-soon` | **Blocker:** Requires verified RAW decoder and genuine DNG writer |
| Extract from video | `/tools/extract-from-video` | Video → PNG/JPG/WEBP or ZIP | `extractFromVideo` (`POST /v1/jobs/extract-from-video`) | Written (`extract-from-video.test.ts`), not re-run | Not written | Not added | Two-stage seek, 60-frame cap, STORE ZIP | `under-development` | Needs integration test with synthetic MP4 fixture |
| Image to video | `/tools/image-to-video` | Image → MP4 (H.264, no audio) | `imageToVideo` (`POST /v1/jobs/image-to-video`) | Written (`image-to-video.test.ts`), not re-run | Not written | Not added | `yuv420p`, `+faststart`, `-an`, duration 1–60s | `under-development` | Single image only (no slideshow); needs integration test |
| GIF to video | `/tools/gif-to-video` | GIF → MP4 (H.264, no audio) | `gifToVideo` (`POST /v1/jobs/gif-to-video`) | Written (`gif-to-video.test.ts`), not re-run | Not written | Not added | Transparency flattening, loop cap 1–10 | `under-development` | Needs integration test with animated GIF fixture |
| Change GIF speed | `/tools/change-gif-speed` | Animated GIF → GIF | `changeGifSpeed` (`POST /v1/jobs/change-gif-speed`) | Written (`change-gif-speed.test.ts`), not re-run | Not written | Not added | 2 cs min / 6000 cs max delay clamp | `under-development` | Rejects static 1-frame GIF; needs integration test |

## 2. ParisarLekhan Boundary & Security Audit
- **ParisarLekhan separation:** Verified zero PDF/document/ebook tools in the 21-tool inventory (`packages/tool-catalog/src/tools.ts`).
- **ImageMagick policy (`apps/processor/imagemagick-policy.xml`):** Enforces `memory=256MiB`, `map=512MiB`, `area=128MP`, `disk=512MiB`, `width=12KP`, `height=12KP`, `time=60s`; blocks `URL`, `HTTP`, `HTTPS`, `FTP`, `EPHEMERAL`, `MSL`, `MVG`, `SVG`, `PS`, `EPS`, `PDF`, `XPS`, `TEXT`, and all delegates (`pattern="*"`).
- **Authorization & process safety:** Downloads and deletes require 192-bit random `downloadToken` verified with `crypto.timingSafeEqual`. All FFmpeg/FFprobe/ImageMagick calls spawn with argument arrays (no shell interpolation).

## 3. Design System Token Audit (`apps/web/app/globals.css`)
All 11 mandatory DevSaathi Labs light-theme tokens verified exact:
`#0042ff`, `#0036d6`, `#002db8`, `#fa500f`, `#de7356`, `#f5f7fa`, `#ffffff`, `#eef3ff`, `#000000`, `#667085`, `#d0d5dd` (with paired dark-theme semantic tokens and `prefers-reduced-motion`).

## 4. Shared Architecture, Deployment & Environment Variables
- **Split deployment:** Next.js frontend (`apps/web`) + persistent Dockerized Node 22 / Fastify processor (`apps/processor/Dockerfile` running as non-root `node` with `ffmpeg` and `imagemagick`).
- **Validated env vars (`apps/processor/src/config/env.ts`):** `NODE_ENV`, `LOG_LEVEL`, `PROCESSOR_PORT`, `PROCESSOR_ALLOWED_ORIGINS` (fail-fast in production), `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW`, `MAX_JOB_SIZE_BYTES`, `MAX_CONCURRENT_JOBS`, `JOB_OUTPUT_TTL_SECONDS`, `TEMP_DIR`, `FFMPEG_PATH`, `FFPROBE_PATH`, `MAGICK_PATH`.
- **Native binary/model versions:** Must be captured from the live host (`ffmpeg -version`, `magick -version`). No ONNX segmentation model is currently installed.

## 5. Exact Local Verification Commands
Run from `d:\OneDrive\Desktop\convertonlinething`:

```bash
pnpm typecheck && pnpm lint && pnpm build && pnpm test:unit && pnpm test:integration && pnpm test:e2e
```

## 6. Remaining Defects & Next Release Milestone
1. **Run the full verification suite locally** from `d:\OneDrive\Desktop\convertonlinething` and fix any TypeScript/test failures before promoting any `under-development` tool to `available`.
2. **Add integration tests** for `extract-from-video`, `image-to-video`, `gif-to-video`, and `change-gif-speed`, plus per-tool Playwright E2E flows.
3. **Install local Apache 2.0 ONNX segmentation** (`onnxruntime-node` + `u2netp.onnx` / `u2net.onnx`) and register it via `registerSegmentationProvider()` to unlock `Change background` and `Remove background`.
4. **Converter enhancements:** optional animated GIF/WebP preservation, ZIP frame/page export for multi-page TIFF & animated GIF, and a verified RAW/DNG toolchain if `DNG Converter` is prioritized.
5. **Recommended next milestone:** Close verification on the 18 non-ML image/video tools first, promote verified ones to `available`, then tackle ONNX segmentation and `DNG Converter` as separate tracked releases.
