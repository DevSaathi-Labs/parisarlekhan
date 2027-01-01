# Tool Regression Plan — 21 Image & Video-Image Tools

## 1. Automated Gate (Run After Every Shared or Tool Change)
```bash
pnpm typecheck && pnpm lint && pnpm build && pnpm test:unit && pnpm test:integration && pnpm test:e2e
```

## 2. Recommended Hardening Order
1. **Batch A — Shared Foundation & Core Image Ops (highest reuse):**
   - `blur-image`, `brighten-image`, `cut-image`, `resize-image`, `rotate-image`, `watermark-image`, `merge-images`, `compress-image`
   - Verify EXIF orientation (all 8 tags), RGBA alpha preservation, ICC retention, and atomic cleanup after success/failure/cancel.
2. **Batch B — Shared Image Format Converters:**
   - `jpg-converter`, `bmp-converter`, `png-converter`, `tiff-converter`, `webp-converter`, `gif-converter`
   - Verify real output signatures, matte-color alpha flattening for JPG/BMP, explicit `frameIndex` handling, and add animated WebP/GIF & multi-page TIFF ZIP enhancements where verified.
3. **Batch C — Video & Animation Workflows (FFmpeg + ImageMagick):**
   - `extract-from-video`, `image-to-video`, `gif-to-video`, `change-gif-speed`
   - Add deterministic synthetic MP4 & animated GIF integration fixtures (known timestamps, per-frame delays, transparency, loop count).
4. **Batch D — ML Segmentation & RAW (Blocked on External Dependencies):**
   - `change-background` & `remove-background` (once Apache 2.0 ONNX weights + `onnxruntime-node` are installed offline).
   - `dng-converter` (once verified RAW decoder + genuine DNG writer are available).

## 3. Per-Tool Regression Checklist
- [ ] Valid output file signature & independent decode (`inspectImage` / `probeMedia`)
- [ ] Dimensions, orientation (no double rotation), alpha channel, and ICC policy match UI selection
- [ ] Animated/multi-frame inputs never silently drop frames without explicit user choice/warning
- [ ] Malformed, zero-byte, oversized, and protocol-handler inputs rejected safely without stack traces or host paths
- [ ] Source uploads, temp outputs, and intermediate masks removed in `finally`
- [ ] Download/delete gated by 192-bit `downloadToken`
- [ ] Mobile (360px/390px), dark mode, keyboard focus, and zero horizontal overflow verified
