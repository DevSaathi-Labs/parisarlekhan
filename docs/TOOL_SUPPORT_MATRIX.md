# Tool Support Matrix — Final Integrated Release Audit (`convertonlinething`)

> **Honest Release Gate:** No tool is promoted to `available` or claimed production-ready until `pnpm typecheck && pnpm lint && pnpm build && pnpm test:unit && pnpm test:integration && pnpm test:e2e` passes on the live host (`d:\OneDrive\Desktop\convertonlinething`). This session's command working directory points to the old renamed path (`d:\OneDrive\Desktop\converty`), so live runtime benchmarks, integration runs, and E2E runs are recorded as **pending local run** rather than passed.

## 1. Format Capability Caveats (Core + RAW)

| Format | Alpha | Animation | Multi-Page | Bit Depth | Lossy/Lossless | Metadata / Profile Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **JPEG** | No (must flatten) | No | No | 8-bit | Lossy | EXIF, IPTC, XMP, ICC. Progressive `4:2:0` emitted. |
| **BMP** | No (must flatten) | No | No | 8-bit TrueColor RGB | Lossless (uncompressed) | 100 MiB pre-flight guard; minimal metadata. |
| **PNG** | Yes | No | No | 8/16-bit RGBA | Lossless | ICC + text chunks; optional FloydSteinberg quantized compression. |
| **TIFF** | Yes | No | Yes (single-page export today) | 8/16/32-bit | Both (`LZW` lossless default) | EXIF, IPTC, XMP, ICC. |
| **WEBP** | Yes | Yes (single-frame in converter today) | No | 8-bit RGBA | Both (lossless for transparent cutouts) | Build-dependent delegate. |
| **GIF** | Yes (1-bit) | Yes (preserved in `Change GIF speed` & `GIF to video`) | No | 8-bit indexed | Lossless | 256-color palette; 2 cs (20 ms) min delay clamp. |

## 2. Security & Resource Limits
- **ImageMagick policy (`apps/processor/imagemagick-policy.xml`):** `memory=256MiB`, `map=512MiB`, `area=128MP`, `disk=512MiB`, `width=12KP`, `height=12KP`, `time=60s`; blocks `PDF`, `PS`, `EPS`, `XPS`, `SVG`, `MVG`, `MSL`, `URL`, `HTTP`, `HTTPS`, `FTP`, `EPHEMERAL`, `TEXT`, and all delegates (`pattern="*"`).
- **CLI defense-in-depth:** `limitArgs()` in `packages/media-engine/src/imagemagick/image.ts` explicitly passes `-limit memory/map/disk/area/width/height/time` even when the policy XML is not mounted (e.g., local Windows dev).
- **Authorization & cleanup:** 192-bit random `downloadToken` verified via `crypto.timingSafeEqual`; atomic `.tmp` write + decode verify + rename across image & video workflows; `finally` cleanup for uploads, frames directories, and segmentation masks.
- **ParisarLekhan boundary:** Verified zero PDF/document/ebook duplicates in the 21-tool inventory.

## 3. Final 20-Tool Release Matrix

*(RAW/DNG removed from scope.)*

| Tool (`ID`) | Route | Status | Inputs | Outputs | Hardening Applied / Tested Options | Known Limitations | Evidence / Command |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Blur image (`image-blur-image`) | `/tools/blur-image` | `under-development` | Core images | PNG/WEBP/JPG/TIFF/BMP/GIF | `-channel RGBA ... +channel` halo fix; `BLUR_STRENGTH_PRESETS` (`subtle:2, medium:6, strong:14`) | Unit tests written; live integration pending | `pnpm test:unit` (pending) |
| Brighten image (`image-brighten-image`) | `/tools/brighten-image` | `under-development` | Core images | PNG/WEBP/JPG/TIFF/BMP/GIF | `-channel RGB ... +channel` protects alpha; neutral `(0,0)` no-op | Unit tests written; live integration pending | `pnpm test:unit` (pending) |
| Cut image (`image-cut-image`) | `/tools/cut-image` | `under-development` | Core images | PNG/WEBP/JPG/TIFF/BMP/GIF | `-auto-orient` before `-crop` + `+repage`; 1×1 boundary & 4-orientation EXIF checks | Unit tests written; live pixel-verified run pending | `pnpm test:unit` (pending) |
| Resize image (`image-resize-image`) | `/tools/resize-image` | `under-development` | Core images | PNG/WEBP/JPG/TIFF/BMP/GIF | `Lanczos`, `-background none` on alpha-safe `cover` extent; `maxPixels` guard | Unit tests written; live integration pending | `pnpm test:unit` (pending) |
| Rotate image (`image-rotate-image`) | `/tools/rotate-image` | `under-development` | Core images | PNG/WEBP/JPG/TIFF/BMP/GIF | `360°`/`-360°` true no-op; `-orient TopLeft` prevents double rotation | Unit tests written; live integration pending | `pnpm test:unit` (pending) |
| Watermark image (`image-watermark-image`) | `/tools/watermark-image` | `under-development` | Core images (+ logo) | PNG/WEBP/JPG/TIFF/BMP/GIF | Wired allowlisted `-font`; logo `-colorspace sRGB`; `%`/`@`/`'` text sanitization | Unit tests written; live integration pending | `pnpm test:unit` (pending) |
| Merge images (`image-merge-images`) | `/tools/merge-images` | `under-development` | 2–20 core images | PNG/WEBP/JPG/TIFF/BMP/GIF | Per-tile `-colorspace sRGB`; explicit `-alpha remove -alpha off` for JPG/BMP | Unit tests written; live integration pending | `pnpm test:unit` (pending) |
| Compress image (`image-compress-image`) | `/tools/compress-image` | `under-development` | Core images | JPG/WEBP/PNG/TIFF/BMP/GIF | Defensive `safeQuality` clamp; `-dither FloydSteinberg` on opt-in PNG quantize; truthful byte diff | Unit tests written; live integration pending | `pnpm test:unit` (pending) |
| JPG Converter (`image-convert-jpg`) | `/tools/jpg-converter` | `under-development` | Core images | JPG/PNG/WEBP/TIFF/BMP/GIF | Progressive `-interlace Plane`, `-sampling-factor 4:2:0`, clamped quality, matte flatten | Unit tests written; live integration pending | `pnpm test:unit` (pending) |
| BMP Converter (`image-convert-bmp`) | `/tools/bmp-converter` | `under-development` | Core images | BMP/PNG/JPG/WEBP/TIFF/GIF | `-type TrueColor` (24-bit RGB); 100 MiB uncompressed pre-flight guard | Unit tests written; live integration pending | `pnpm test:unit` (pending) |
| PNG Converter (`image-convert-png`) | `/tools/png-converter` | `under-development` | Core images | PNG/JPG/WEBP/TIFF/BMP/GIF | Lossless warnings (JPEG→PNG, PNG→PNG); ICC preserved | Single-frame export for multi-frame inputs | `pnpm test:unit` (pending) |
| TIFF Converter (`image-convert-tiff`) | `/tools/tiff-converter` | `under-development` | Core images | TIFF/PNG/JPG/WEBP/BMP/GIF | Lossless `LZW`; explicit bit-depth & page warning | Single-page export; no multipage ZIP yet | `pnpm test:unit` (pending) |
| WEBP Converter (`image-convert-webp`) | `/tools/webp-converter` | `under-development` | Core images | WEBP/PNG/JPG/TIFF/BMP/GIF | Clamped quality & explicit lossy/animation disclosure | No lossless toggle or animated WebP preserve yet | `pnpm test:unit` (pending) |
| GIF Converter (`image-convert-gif`) | `/tools/gif-converter` | `under-development` | Core images | GIF/PNG/JPG/WEBP/TIFF/BMP | Explicit 256-color/1-bit alpha & frame-export warning | Single-frame export; no animated GIF→WebP/ZIP yet | `pnpm test:unit` (pending) |
| Change background (`image-change-background`) | `/tools/change-background` | `under-development` | Core images (+ bg) | PNG/WEBP/JPG | `finally` mask cleanup; `/v1/health` `segmentation` status; zero fake masks | **Blocked:** requires local Apache 2.0 ONNX model ([IMAGE_SEGMENTATION.md](./IMAGE_SEGMENTATION.md)) | `pnpm test:unit` (pending) |
| Remove background (`image-remove-background`) | `/tools/remove-background` | `under-development` | Core images | PNG/WEBP (alpha) | Lossless WebP alpha for transparent cutouts; enforces `hasAlpha` | **Blocked:** same shared ONNX model blocker | `pnpm test:unit` (pending) |
| Extract from video (`image-extract-from-video`) | `/tools/extract-from-video` | `under-development` | Video | PNG/JPG/WEBP or ZIP | `finally` temp-frames cleanup; two-stage seek; 60-frame cap; STORE PKZIP | Needs integration test with CFR/VFR MP4 fixtures | `pnpm test:unit` (pending) |
| Image to video (`image-image-to-video`) | `/tools/image-to-video` | `under-development` | Core images | MP4 (H.264, no audio) | Atomic `.tmp.mp4` write/probe/rename; `yuv420p`, `+faststart`, `-an` | Single image only; needs integration test | `pnpm test:unit` (pending) |
| GIF to video (`image-gif-to-video`) | `/tools/gif-to-video` | `under-development` | GIF | MP4 (H.264, no audio) | Atomic `.tmp.mp4` write/probe/rename; transparency flatten; bounded loop 1–10 | Needs integration test with animated GIF fixture | `pnpm test:unit` (pending) |
| Change GIF speed (`image-change-gif-speed`) | `/tools/change-gif-speed` | `under-development` | Animated GIF | GIF | Resource `-limit` flags on delay read; post-optimize frame-count check | Rejects static 1-frame GIF; needs integration test | `pnpm test:unit` (pending) |

## 4. Next Actions
1. Run `pnpm typecheck && pnpm lint && pnpm build && pnpm test:unit && pnpm test:integration && pnpm test:e2e` from `d:\OneDrive\Desktop\convertonlinething`.
2. Promote non-ML tools from `under-development` → `available` only once their integration + E2E runs pass with real fixtures.
3. Install `onnxruntime-node` + Apache 2.0 `u2netp.onnx` / `u2net.onnx` weights offline and register via `registerSegmentationProvider()` to unlock `Change background` and `Remove background`.
4. Add a verified RAW decoder and genuine DNG writer only if `DNG Converter` is prioritized for the next milestone.
