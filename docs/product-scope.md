# VidCompressor — Product Scope

**Parent Company:** DevSaathi Labs  
**Route:** `/vidcompressor` (Privacy details at `/vidcompressor/privacy`)  
**Product Goal:** Browser-first local video compression that reduces file sizes while preserving acceptable visual and audio quality, with zero server uploads.

## In-Scope (Controlled Beta)
- Single-video processing per job inside a Dedicated Web Worker (`compression.worker.ts`).
- Supported input containers (inspected via Mediabunny, never by extension alone): `.mp4`, `.mov`, `.webm`, `.mkv`.
- Supported output targets (gated by runtime `isConfigSupported()` checks inside the worker):
  - **MP4** (`avc` / H.264 video + `aac` audio, default when supported)
  - **WebM** (`vp9` video + `opus` audio, offered when supported)
- Three compression presets: **Smaller File**, **Balanced**, **Higher Quality**, plus valid resolution caps (`Original`, `1080p`, `720p`, `480p` with upscaling disabled).
- Aspect-ratio preservation, even-integer dimension clamping, rotation metadata preservation, and honest before/after byte-size reporting.
- Lazy loading of media processing (`mediabunny` + WebCodecs) inside the Dedicated Worker chunk, never bundled into unrelated routes.

## Explicitly Out of Scope (Beta)
- FFmpeg.wasm fallback (excluded due to large WASM payload, GPL/LGPL codec licensing, and COOP/COEP `SharedArrayBuffer` constraints).
- Server-side uploads, accounts, quotas, or watermarks.
- Multi-file batch queues, trimming, filters, subtitles/chapters preservation, or 10-bit/HDR tone-mapping.

## Deployment & Debugging Notes
- Static export (`output: 'export'`) hosted on Vercel with `cleanUrls: true`, strict CSP (`worker-src 'self' blob:; media-src 'self' blob:;`), and zero backend endpoints.
- See `docs/licenses.md` for dependency licensing (`mediabunny` MPL-2.0) and codec patent review items.
