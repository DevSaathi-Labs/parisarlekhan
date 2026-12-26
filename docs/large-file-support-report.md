# VidCompressor — Large-File & `StreamTarget` Support Report

**Branch:** `chore/optimize-github-actions`  
**Final Recommendation:** **`LIMITED 1 GiB BETA`** (Desktop Chromium with File System Access API; retain `250 MiB` fallback elsewhere; real `300 MiB`–`1 GiB` physical-device endurance runs remain `NOT VERIFIED`)

---

## 1. Existing Architecture & Root Cause of the 250 MiB Limit
Previously, `runVideoCompression` (`src/features/vidcompressor/services/compression-engine.ts`) wrote all outputs into Mediabunny `BufferTarget`, retaining the entire compressed video as a single `ArrayBuffer` in RAM before transferring it to the UI thread and wrapping it in a `Blob`. To avoid out-of-memory tab crashes, `MAX_IN_MEMORY_OUTPUT_BYTES` capped inputs at `250 MiB` (`262,144,000` bytes).

## 2. New Streaming Architecture & Output-Writing Strategy
- **Centralized Limits (`src/features/vidcompressor/config/presets.ts`):**
  - `MAX_IN_MEMORY_OUTPUT_BYTES = 250 * 1024 * 1024` (`262,144,000` bytes) — safe fallback ceiling.
  - `MAX_VIDEO_INPUT_BYTES = 1_073_741_824` (`1 GiB`) — enabled only when direct-to-disk streaming (`supportsDirectDiskStreaming`) is supported.
  - `STREAM_TARGET_CHUNK_BYTES = 8 * 1024 * 1024` (`8 MiB`) — bounded chunk size for `StreamTarget` (`chunked: true`).
- **Direct-to-Disk Path (Chromium with `showSaveFilePicker` + `FileSystemFileHandle.createWritable`):**
  1. On **Compress video** click (preserving transient user activation), `VidCompressorWorkspace` calls `window.showSaveFilePicker()` for files `> 250 MiB` and `<= 1 GiB`, passing the structured-cloned `FileSystemFileHandle` into `compression.worker.ts`.
  2. Inside `compression.worker.ts` -> `runVideoCompression`, `outputFileHandle.createWritable()` opens a `FileSystemWritableFileStream`, passed to `new StreamTarget(writable, { chunked: true, chunkSize: STREAM_TARGET_CHUNK_BYTES })`.
  3. Mediabunny handles random-access byte offsets (e.g., patching MP4 `ftyp`/`mdat`/`moov` boxes) and writer backpressure (`this._streamWriter.ready`), closing the stream once on finalization.
  4. On completion, `await outputFileHandle.getFile()` reads exact on-disk metadata (`savedFile.size`) and supplies a disk-backed `File` for `<VideoPreview>` without loading the output into an `ArrayBuffer`.
  5. On cancellation or error before finalization, `await writableStream.abort()` discards Chromium's temporary swap file so partial/corrupt files are not committed.
- **Fallback Path (Firefox, Safari, Android Chrome without `showSaveFilePicker`):**
  - Preserves the `250 MiB` (`BufferTarget`) limit. OPFS export to Downloads still requires a `blob:` URL subject to origin/tab quota limits, so `250 MiB` is intentionally retained until a safe universal streaming download exists.

## 3. Files Changed
- `src/features/vidcompressor/config/presets.ts` (`MAX_VIDEO_INPUT_BYTES`, `STREAM_TARGET_CHUNK_BYTES`, `getMaxInputBytes`)
- `src/shared/browser/capabilities.ts` (`hasSaveFilePicker`, `supportsDirectDiskStreaming`, prototype check on `FileSystemFileHandle.prototype.createWritable`)
- `src/features/vidcompressor/model/errors.ts` (`FILE_TOO_LARGE`, `DISK_WRITE_FAILED`, `FILE_DESTINATION_UNAVAILABLE`)
- `src/features/vidcompressor/model/worker-protocol.ts` (`outputMode`, `savedFile`, `outputFileHandle`)
- `src/features/vidcompressor/services/compression-engine.ts` (`StreamTarget` + `BufferTarget` dual target, `writable.abort()` on cancel/fail, `buildOutputFilename` export)
- `src/features/vidcompressor/workers/compression.worker.ts` (forwards `outputFileHandle`, skips `Transferable` array when `buffer === null`)
- `src/features/vidcompressor/hooks/use-compressor-worker.ts` (combines Window `showSaveFilePicker` check with Worker `hasFileSystemWritable`)
- `src/features/vidcompressor/components/upload-dropzone.tsx`, `vidcompressor-workspace.tsx`, `compression-result.tsx`
- `tests/unit/vidcompressor-limits-and-streaming.test.ts`, `tests/e2e/vidcompressor-stream.mjs`
- Mock capability updates in `tests/unit/vidcompressor-*.ts` & `tests/integration/vidcompressor-*.ts`

## 4. Browser-Specific Support Status
| Browser / Platform | Status | Active Limit | Notes |
| :--- | :--- | :--- | :--- |
| **Desktop Chromium (Chrome)** | **`PARTIALLY VERIFIED`** | `1 GiB` (`StreamTarget`) | `Supports videos up to 1 GiB` banner, `FileSystemFileHandle.createWritable()`, and `StreamTarget` MP4 A/V verified in headless Chrome (`tests/e2e/vidcompressor-stream.mjs`); real `300 MiB`–`1 GiB` file not yet run locally |
| **Desktop Edge** | **`NOT VERIFIED`** | `1 GiB` (if `showSaveFilePicker` + `createWritable` present) | Expected Chromium parity; not tested on Edge |
| **Chrome on Android** | **`NOT VERIFIED`** | `250 MiB` (expected fallback if `showSaveFilePicker` absent) | Physical Android hardware unavailable |
| **Desktop Firefox** | **`NOT VERIFIED`** | `250 MiB` fallback | Lacks `showSaveFilePicker` |
| **Firefox Android** | **`UNSUPPORTED`** | Unsupported | Missing WebCodecs encoding |
| **Safari macOS** | **`NOT VERIFIED`** | `250 MiB` fallback | Lacks `showSaveFilePicker` |
| **Safari iOS** | **`NOT VERIFIED`** | `250 MiB` fallback | Lacks `showSaveFilePicker` & strict RAM limits |

## 5. Test Results
- **Unit & Integration (`npm test`):** `57/57` files, `429/429` tests passed (includes `5` exact boundary tests for `250 MiB -/+ 1`, `500 MiB`, `1 GiB -/+ 1` in `tests/unit/vidcompressor-limits-and-streaming.test.ts`).
- **StreamTarget Chrome E2E (`node tests/e2e/vidcompressor-stream.mjs`):**
  - Verified `"Supports videos up to 1 GiB"` UI messaging on Desktop Chromium.
  - Streamed real `52,581 B` H.264+AAC MP4 via `FileSystemFileHandle.createWritable()` + Mediabunny `StreamTarget` (`chunkSize: 8 MiB`) to `36,556 B` in `223 ms`, verified in Node `Input` (`avc` + `aac`, `2.005s`, `avDeltaSeconds: 0.005s`).
- **Real `300 MiB` / `500 MiB` / `1 GiB` video files & Physical Devices:** **`NOT TESTED`** (synthetic multi-hundred-MB videos and physical Android/Edge/Safari/Firefox hardware were unavailable in this environment).

## 6. Privacy & Known Limitations
- `FileSystemWritableFileStream` and `StreamTarget` write strictly to the user's chosen local file; zero uploads or external requests.
- **Known Limitations:** `300 MiB`–`1 GiB` physical endurance tests remain unexecuted; browsers without `showSaveFilePicker` stay capped at `250 MiB`; HDR/10-bit inputs remain blocked.

## 7. Final Recommendation
**`LIMITED 1 GiB BETA`** — Ready for invited Desktop Chromium beta testing with `1 GiB` direct-to-disk streaming enabled only where `showSaveFilePicker` + `FileSystemFileHandle.createWritable` are verified at runtime, while all other browsers safely remain on the `250 MiB` fallback. Broad `1 GiB` support requires testing real `300 MiB`–`1 GiB` clips and physical hardware first.
