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
  │     └── Output BufferTarget transferred back (Transferable ArrayBuffer)
  └── CANCEL_COMPRESSION -> conversion.cancel() -> JOB_CANCELED
```

## Presets & Dimensions
Defined in `src/features/vidcompressor/config/presets.ts`:
- `smaller-file`: `QUALITY_LOW` video/audio, caps larger inputs at `1280×720`.
- `balanced`: `QUALITY_MEDIUM` video/audio, caps larger inputs at `1920×1080`.
- `higher-quality`: `QUALITY_HIGH` video/audio, keeps original dimensions.
- Odd source dimensions are rounded down to even integers (`Math.floor(n / 2) * 2`) for YUV 4:2:0 WebCodecs encoder compatibility, and upscaling is prevented (`getValidResolutionChoices`).

## Resource & Memory Management
- **Object URLs:** `VideoPreview` creates object URLs in `useEffect` and revokes them on `source` change/unmount. `CompressionResult` revokes download object URLs 1000 ms after triggering `<a download>`.
- **Mediabunny Cleanup:** `input.dispose()` runs in `finally` in both `inspectVideoFile` and `runVideoCompression`.
- **Worker Recovery:** `useCompressorWorker` terminates workers on unmount and immediately terminates/nulls `workerRef.current` on `onerror` or `onmessageerror` so subsequent actions spawn a clean worker.
- **Privacy Guarantee:** Zero upload endpoints exist; Playwright network inspection (`tests/e2e/vidcompressor-reliability.mjs`) verified `0` non-origin requests and `0` non-GET/HEAD requests across load, inspection, compression, preview, and download.
