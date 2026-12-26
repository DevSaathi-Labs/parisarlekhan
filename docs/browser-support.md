# VidCompressor — Browser & Device Compatibility Matrix

Support is determined **dynamically at runtime** inside the Dedicated Web Worker (`compression.worker.ts`) using WebCodecs `isConfigSupported()` and Mediabunny capability checks — never by `navigator.userAgent` alone and never assuming decode support implies encode support.

## Verified vs. Untested Device Matrix

> Physical devices not directly tested in this local Windows Chromium harness are marked **`NOT TESTED`** below.

| Environment | Inspection | Decode | Encode | Audio | Compression | Playback | Cancellation | Status / Known Issues |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Desktop Chrome (Windows 11, headless Chromium)** | PASS | PASS (VP9, H.264) | PASS (H.264/MP4, VP9/WebM) | PASS (AAC/Opus probed; video-only E2E) | PASS (`1064 ms`, `640×360`) | PASS (`loadedmetadata` + seek) | PASS (cancel + next file) | Verified via `tests/e2e/vidcompressor-ui.mjs` & `tests/e2e/vidcompressor-reliability.mjs` |
| **Desktop Edge** | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | Expected Chromium WebCodecs parity; requires Windows/macOS Edge verification |
| **Desktop Firefox** | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | Requires Firefox `>=130` verification (H.264 OS-dependent; WebM VP9/Opus expected) |
| **Safari on macOS** | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | Requires physical macOS Safari `>=16.4` verification (MP4 H.264/AAC expected; WebM encode limited) |
| **Chrome on Android** | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | Requires physical Android device testing (SoC hardware encoder & RAM variance) |
| **Firefox on Android** | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | Lacks required WebCodecs worker encoding; expected to render `BrowserSupportMessage` |
| **Safari on iOS** | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | Requires physical iPhone testing (iOS MOV HEVC + strict tab RAM ceiling) |

## Simulated Failure Coverage (Verified in Headless Chrome)
- **Simulated Unsupported Browser (`window.Worker = undefined`):** Renders `BrowserSupportMessage` cleanly and hides `UploadDropzone`.
- **Corrupted / Truncated MP4:** Surfaces `FILE_INSPECTION_FAILED` / `INVALID_VIDEO_FILE` with actionable next step and clean recovery.
- **Node/Vitest (`npm test`):** Confirms `detectBrowserCapabilities()` returns `supported: false` and `runVideoCompression()` throws `VidCompressorError`.
