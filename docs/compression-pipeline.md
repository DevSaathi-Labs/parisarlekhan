# VidCompressor — Compression Pipeline

## End-to-End Architecture

```
UI (VidCompressorWorkspace)
  │  File + settings via postMessage
  ▼
Dedicated Web Worker (compression.worker.ts)
  ├── CHECK_CAPABILITIES -> detectBrowserCapabilities() [WebCodecs + Mediabunny]
  ├── INSPECT_VIDEO      -> inspectVideoFile() + assessCompatibility()
  ├── START_COMPRESSION  -> runVideoCompression()
  │     ├── Input (ALL_FORMATS + BlobSource)
  │     ├── Dimension resolution (even-integer clamp, no upscaling)
  │     ├── Conversion.init (video + audio codecs, quality presets)
  │     ├── Track safety gate (conversion.isValid && discardedTracks.length === 0)
  │     ├── conversion.execute() -> throttled progress callbacks
  │     └── Output Target:
│           ├── StreamTarget (8 MiB chunked FileSystemWritableFileStream for > 250 MiB up to 1 GiB)
│           └── BufferTarget (<= 250 MiB fallback transferred back as ArrayBuffer)
  └── CANCEL_COMPRESSION -> conversion.cancel() -> JOB_CANCELED
```

## Presets, Resolution Bounds & Dimensions
Defined in `src/features/vidcompressor/config/presets.ts`:
- **Quality Presets (independent of resolution):** `smaller-file` (`QUALITY_LOW`), `balanced` (`QUALITY_MEDIUM`), `higher-quality` (`QUALITY_HIGH`).
- **Output Resolution Options:** `original`, `1080p`, `720p`, `480p` using orientation-aware bounding dimensions:
  - Landscape: `1080p` (`1920×1080`), `720p` (`1280×720`), `480p` (`854×480`)
  - Portrait: `1080p` (`1080×1920`), `720p` (`720×1280`), `480p` (`480×854`)
  - Square: `1080p` (`1080×1080`), `720p` (`720×720`), `480p` (`480×480`)
- Uniform scaling (`scale = min(maxW / srcW, maxH / srcH)`), never upscaling (`scale > 1` disables the option), and rounding down to even integers (`Math.floor(n / 2) * 2`) for YUV 4:2:0 WebCodecs encoder alignment.
- Rotated videos (`90°`/`270°`) use normalized display dimensions (`getDisplayWidth`/`getDisplayHeight`); Mediabunny normalizes resized frames without double-rotating.
- Finalized outputs are re-inspected via `inspectVideoFile` so result screens display verified output dimensions rather than requested settings.

## Resource & Memory Management
- **Object URLs:** `VideoPreview` creates object URLs in `useEffect` and revokes them on `source` change/unmount. `CompressionResult` revokes download object URLs 1000 ms after triggering `<a download>`.
- **Mediabunny Cleanup:** `input.dispose()` runs in `finally` in both `inspectVideoFile` and `runVideoCompression`.
- **Worker Recovery:** `useCompressorWorker` terminates workers on unmount and immediately terminates/nulls `workerRef.current` on `onerror` or `onmessageerror` so subsequent actions spawn a clean worker.
- **Privacy Guarantee:** Zero upload endpoints exist; Playwright network inspection (`tests/e2e/vidcompressor-reliability.mjs`) verified `0` non-origin requests and `0` non-GET/HEAD requests across load, inspection, compression, preview, and download.
