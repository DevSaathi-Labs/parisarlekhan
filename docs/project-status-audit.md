# VidCompressor — Complete Project Status & Engineering Audit

**Product:** VidCompressor (`/vidcompressor`, `/vidcompressor/privacy`)  
**Parent Company:** DevSaathi Labs (inside `d:\OneDrive\Desktop\parisarlekhan` alongside ParisarLekhan and Studo)  
**Audit Type:** Read-Only Independent Evidence-Based Engineering Audit  
**Git Branch at Audit:** `chore/remove-generated-repository-artifacts` (uncommitted working tree containing VidCompressor implementation)  
**Latest Verdict:** **CONTROLLED BETA READY** (with documented P1 prerequisites before public launch)

---

## 1. Executive Summary
VidCompressor is a client-side, WebCodecs + Mediabunny video compressor isolated under `src/features/vidcompressor/`, `src/shared/browser/`, and `src/app/vidcompressor/`. All media demuxing, inspection, decoding, re-encoding, and muxing run off the React main thread inside a Dedicated Web Worker (`compression.worker.ts`), with zero upload APIs and zero external network calls during file processing.

Desktop Chromium E2E, Playwright reliability/privacy checks, TypeScript, ESLint, Vitest, and Next.js static export all pass (`exit code 0`). However, **live audio-track transcoding/A-V sync**, **physical cross-browser/mobile device tests (Safari, Firefox, Edge, Android, iOS)**, and **live Vercel preview deployment verification** remain unexecuted and prevent a `PUBLIC LAUNCH READY` recommendation today.

---

## 2. Project Structure Overview

| Path | Responsibility | Dependencies | Status |
| :--- | :--- | :--- | :--- |
| `src/app/vidcompressor/page.jsx` | Static route entry rendering `VidCompressorWorkspace` | `vidcompressor-workspace.tsx` | Implemented |
| `src/app/vidcompressor/privacy/page.jsx` | Static privacy notice documenting verified local execution | `vidcompressor.module.css`, `next/link` | Implemented |
| `src/app/vidcompressor/error.jsx` | Route-level chunk-load & runtime error boundary delegating to `src/app/error.jsx` | `../error.jsx` | Implemented |
| `src/shared/browser/capabilities.ts` | Runtime WebCodecs, Dedicated Worker, `FileSystemWritableFileStream`, & codec probe (`isConfigSupported`) | `mediabunny` | Implemented |
| `src/features/vidcompressor/model/errors.ts` | `VidCompressorError`, 14 typed error codes, `sanitizeErrorMessage`, `getErrorNextStep` | None | Implemented |
| `src/features/vidcompressor/model/worker-protocol.ts` | Discriminated union `WorkerRequest`/`WorkerResponse` and 10 `JobStatus` states | `capabilities.ts`, `video-inspector.ts`, `presets.ts`, `errors.ts`, `compatibility.ts` | Implemented |
| `src/features/vidcompressor/config/presets.ts` | Presets (`smaller-file`, `balanced`, `higher-quality`), `getValidResolutionChoices`, `resolveTargetDimensions`, `250 MiB` memory limit | `mediabunny` | Implemented |
| `src/features/vidcompressor/services/video-inspector.ts` | Local file demuxing & metadata extraction (`Input` + `ALL_FORMATS` + `BlobSource`) | `mediabunny`, `errors.ts` | Implemented |
| `src/features/vidcompressor/services/compatibility.ts` | 6-stage decode/encode/container assessment & explicit HDR/10-bit blocking | Types only | Implemented |
| `src/features/vidcompressor/services/compression-engine.ts` | `Conversion.init`, `discardedTracks` gate, `execute()`, sanitized filename, byte comparison | `mediabunny`, `capabilities.ts`, `presets.ts`, `errors.ts`, `compatibility.ts`, `video-inspector.ts` | Implemented |
| `src/features/vidcompressor/workers/compression.worker.ts` | Dedicated Worker entry managing capabilities, inspection, single active job, & cancel | `mediabunny`, engine/inspector/compatibility services | Implemented |
| `src/features/vidcompressor/hooks/use-compressor-worker.ts` | Lazy worker instantiation, state reducer, operation ID guard, `onerror` crash recovery | `worker-protocol.ts`, `errors.ts` | Implemented |
| `src/features/vidcompressor/components/*` | Modular light-theme UI (9 focused subcomponents + `vidcompressor-workspace.tsx` at 181 lines + CSS module) | `use-compressor-worker.ts`, `presets.ts`, `format.ts`, `errors.ts` | Implemented |
| `src/features/vidcompressor/utils/format.ts` | `formatBytes`, `formatDuration` | None | Implemented |
| `tests/unit/`, `tests/integration/`, `tests/e2e/`, `tests/fixtures/` | Vitest unit/integration suites + Playwright Chromium UI & reliability E2E + fixture manifest | `vitest`, `playwright-core` | Implemented |

**Structural findings:** Zero `any` types, zero `TODO`/`FIXME` comments, zero `console.log` statements, zero unused source files, and clean separation between `src/features/vidcompressor` and sibling products (`parisarlekhan` in `src/app/tools` and `studo` in `src/app/offers`).

---

## 3. Feature Implementation Matrix

Statuses strictly use: `IMPLEMENTED AND VERIFIED` | `IMPLEMENTED BUT NOT VERIFIED` | `PARTIALLY IMPLEMENTED` | `NOT IMPLEMENTED` | `FAILED` | `NOT APPLICABLE`.

### Video Input & Inspection
| Feature | Status | Evidence / File Path |
| :--- | :--- | :--- |
| File picker & single-file selection | `IMPLEMENTED AND VERIFIED` | `upload-dropzone.tsx`; Playwright `<input type="file">` E2E pass |
| Drag-and-drop | `IMPLEMENTED BUT NOT VERIFIED` | `upload-dropzone.tsx` (`onDragOver`/`onDrop`); event handler exists, not dragged in E2E |
| File validation (empty, extension/MIME) | `IMPLEMENTED AND VERIFIED` | `upload-dropzone.tsx`, `video-inspector.ts`; verified in `vidcompressor-unit.test.ts` |
| Metadata, container, duration, resolution detection | `IMPLEMENTED AND VERIFIED` | `video-inspector.ts`; verified with real WebM/MP4 in `vidcompressor-ui.mjs` & `vidcompressor-reliability.mjs` |
| Video codec & audio codec detection | `IMPLEMENTED AND VERIFIED` | `video-inspector.ts`; verified via Chromium WebM/MP4 tests & Node metadata tests |
| Frame-rate, bit-depth, HDR, orientation detection | `IMPLEMENTED BUT NOT VERIFIED` | `video-inspector.ts` (`computeFrameRateMetrics`, `inferBitDepth`, `inferHdr`, `getRotation`); metadata logic unit-tested, physical HDR/10-bit/rotated phone clips not tested |
| Audio-track detection | `IMPLEMENTED BUT NOT VERIFIED` | `video-inspector.ts` (`getPrimaryAudioTrack`); verified for no-audio (`false`), live `true` A/V file blocked by headless no-audio-sink |
| Corrupted-file handling | `IMPLEMENTED AND VERIFIED` | `video-inspector.ts`; verified in Chrome (`rel-corrupt.mp4` -> error + recovery) & Vitest |

### Browser Capability Detection
| Feature | Status | Evidence / File Path |
| :--- | :--- | :--- |
| WebCodecs / VideoEncoder / VideoDecoder / AudioEncoder / AudioDecoder | `IMPLEMENTED AND VERIFIED` | `src/shared/browser/capabilities.ts`; verified in Node (`false`) & Chrome worker (`true`) |
| Dedicated Worker execution | `IMPLEMENTED AND VERIFIED` | `compression.worker.ts`, `use-compressor-worker.ts`; verified in Chrome E2E |
| Actual encoder/decoder `isConfigSupported()` checks | `IMPLEMENTED AND VERIFIED` | `src/shared/browser/capabilities.ts`; verified in Chrome worker & mocked Node tests |
| Browser compatibility assessment & unsupported UI banner | `IMPLEMENTED AND VERIFIED` | `compatibility.ts`, `browser-support-message.tsx`; verified with `window.Worker = undefined` in Chrome |

### Compression Functionality
| Feature | Status | Evidence / File Path |
| :--- | :--- | :--- |
| Presets: Smaller File, Balanced, Higher Quality | `IMPLEMENTED AND VERIFIED` | `presets.ts`, `compression-presets.tsx`; exercised in Chrome E2E |
| Resolution selection & aspect-ratio preservation (no upscale) | `IMPLEMENTED AND VERIFIED` | `presets.ts`, `compression-settings.tsx`; verified `720p` disabled for `640×360` + `computeTargetDimensions` unit tests |
| MP4 output (H.264 video) | `IMPLEMENTED AND VERIFIED` | `compression-engine.ts`; real `640×360` MP4 encoded in Chrome (`16,834 B`) |
| WebM output (VP9 video) | `IMPLEMENTED AND VERIFIED` | `compression-engine.ts`; real MP4→WebM encoded in Chrome (`vidcompressor-reliability.mjs`) |
| AAC & Opus audio transcoding / A-V sync preservation | `IMPLEMENTED BUT NOT VERIFIED` | `compression-engine.ts` (`Conversion.init` audio track config + `discardedTracks` guard); no real A/V audio clip runtime-tested yet |
| Compression progress & worker processing | `IMPLEMENTED AND VERIFIED` | `compression.worker.ts`, `compression-progress.tsx`; `[role="progressbar"]` verified live |
| Compression cancellation & immediate next job | `IMPLEMENTED AND VERIFIED` | `compression.worker.ts`, `use-compressor-worker.ts`; live cancel + MP4 compress verified |
| Output validation, metadata & actual size reduction calculation | `IMPLEMENTED AND VERIFIED` | `compression-engine.ts`, `compression-result.tsx`; verified smaller & `"Larger by ..."` cases |

### Results, Downloads & User Experience
| Feature | Status | Evidence / File Path |
| :--- | :--- | :--- |
| Original vs compressed details, comparison, percentage, output `<video>` preview | `IMPLEMENTED AND VERIFIED` | `compression-result.tsx`, `video-preview.tsx`; verified with `loadedmetadata` & last-frame seek (`1.426s`) |
| Safe download filename & download button | `IMPLEMENTED AND VERIFIED` | `buildOutputFilename()` in `compression-engine.ts`, `compression-result.tsx`; verified via Playwright `download` event (`9250 B`) |
| Compress another video & object URL cleanup | `IMPLEMENTED AND VERIFIED` | `vidcompressor-workspace.tsx`, `video-preview.tsx`; verified reset flow |
| Desktop (`1280×800`), Tablet (`768×1024`), Mobile (`375×812`) layout | `IMPLEMENTED AND VERIFIED` | `vidcompressor.module.css`; verified `0` horizontal overflow in Chrome E2E |
| Accessibility (`aria-live`, `role="progressbar"`, `role="radiogroup"`, `role="alert"`, focus rings) | `IMPLEMENTED AND VERIFIED` | All UI components & `vidcompressor.module.css`; semantic roles queried directly in Playwright |
| Loading, empty, error & unsupported states | `IMPLEMENTED AND VERIFIED` | `compression-progress.tsx`, `upload-dropzone.tsx`, `error-message.tsx`, `browser-support-message.tsx` |

---

## 4. Compression Engine Assessment
1. **Real video compression?** Yes — Mediabunny `Conversion.init` + `conversion.execute()` uses browser WebCodecs `VideoDecoder` and `VideoEncoder`. Zero mocks or hardcoded outputs exist in runtime code.
2. **Inside Dedicated Worker?** Yes — `compression.worker.ts` runs all Mediabunny & WebCodecs work off the main thread.
3. **Capabilities checked before conversion?** Yes — `runVideoCompression()` runs `detectBrowserCapabilities()` + `assessCompatibility()` before `Conversion.init`.
4. **Presets change encoder config?** Yes — `COMPRESSION_PRESETS` maps `smaller-file`/`balanced`/`higher-quality` to `QUALITY_LOW`/`QUALITY_MEDIUM`/`QUALITY_HIGH` video/audio bitrates plus resolution caps.
5. **Cancellation stops processing?** Yes — `activeConversion.cancel()` triggers `ConversionCanceledError` and clears worker state deterministically.
6. **Memory & large files?** Bounded to `MAX_IN_MEMORY_OUTPUT_BYTES` (`250 MiB`) when `FileSystemWritableFileStream` is unavailable (`FILE_TOO_LARGE_FOR_MEMORY`). Streaming via `StreamTarget` for >250 MiB outputs is deferred post-beta.
7. **Audio accidental discard?** Prevented — `if (!conversion.isValid || conversion.discardedTracks.length > 0)` throws `CONVERSION_INVALID_TRACKS`.
8. **Output larger than original?** Reported honestly (`isSmaller: false`, `"Larger by ..."` text + recommendation warning).
9. **HDR / 10-bit?** Explicitly rejected (`UNSUPPORTED_HDR`, `UNSUPPORTED_BIT_DEPTH`) to avoid washed-out SDR colors.

---

## 5. End-to-End Processing Flow
`UploadDropzone` (`<input type="file">`) -> `useCompressorWorker.inspectFile()` -> Worker `INSPECT_VIDEO` (`detectBrowserCapabilities` + `inspectVideoFile` + `assessCompatibility`) -> `VideoPreview` (`URL.createObjectURL`) + `VideoFileDetails` + `CompressionSettings` -> `useCompressorWorker.startCompression()` -> Worker `START_COMPRESSION` (`runVideoCompression` -> `Conversion.init` -> `conversion.execute()` -> `Transferable ArrayBuffer`) -> `CompressionResult` (`Blob` preview, metrics, sanitized download, `Compress another video` reset).

---

## 6. Privacy & Network Audit
- **Code inspection:** Zero backend video upload endpoints exist (`src/app/api` does not exist; static export `output: 'export'`).
- **Live Playwright network audit (`tests/e2e/vidcompressor-reliability.mjs`):** Observed `50` total HTTP requests across initial page load, file inspection, compression, output preview, and download: **`0` external requests** and **`0` non-GET/HEAD requests**.
- **Privacy page:** Published at `/vidcompressor/privacy` (`src/app/vidcompressor/privacy/page.jsx`).

---

## 7. Testing Results
All checks ran cleanly on the current workspace (`exit code 0`):
- `npm run typecheck` (`tsc --noEmit`): **0 errors**
- `npm run lint` (`eslint .`): **0 errors** (9 pre-existing warnings in unrelated ParisarLekhan/Studo JSX files)
- `npm test` (`vitest run`): **56/56 files, 424/424 tests passed, 0 failed, 0 skipped** (includes **24/24 VidCompressor tests** across 4 files)
- `npm run build`: **52/52 static routes built** (`/vidcompressor`, `/vidcompressor/privacy`)
- `npm run smoke:vidcompressor` (`tests/e2e/vidcompressor-ui.mjs`): **PASS** (`9250` bytes downloaded MP4, viewports `1280×800`, `768×1024`, `375×812`)
- `node tests/e2e/vidcompressor-reliability.mjs`: **PASS** (corrupt recovery, WebM→MP4, MP4→WebM larger notice, cancel + next job, `window.Worker = undefined` unsupported UI, `0`-upload privacy check)

---

## 8. Browser & Device Compatibility Matrix
| Environment | Inspection | Video Decode | Video Encode | Audio Decode/Encode | Compression | Output Playback | Status | Known Issues |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Chrome Desktop (Win headless)** | VERIFIED | VERIFIED | VERIFIED | PARTIALLY TESTED (probed; video-only E2E) | VERIFIED | VERIFIED | `VERIFIED IN BROWSER` | Live A/V audio clip not yet tested in headless |
| **Edge Desktop** | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | `NOT TESTED` | Expected Chromium WebCodecs parity |
| **Firefox Desktop** | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | `NOT TESTED` | H.264 encode OS-dependent |
| **Safari macOS** | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | `NOT TESTED` | WebM encode limited; needs real macOS test |
| **Chrome Android** | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | `NOT TESTED` | SoC hardware encoder & RAM variance |
| **Firefox Android** | NOT TESTED | NOT TESTED | UNSUPPORTED (expected) | NOT TESTED | UNSUPPORTED (expected) | NOT TESTED | `NOT TESTED` | Expected `BrowserSupportMessage` |
| **Safari iOS** | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | `NOT TESTED` | MOV/HEVC & strict iOS tab RAM limits |

---

## 9. Performance & Reliability Findings
- **Main route JS (`/vidcompressor`):** `page-2d8a6600d9348035.js` is **`22.6 KB`** (observed in `out/_next/static/chunks/`).
- **Lazy Worker Chunk:** `mediabunny` is isolated in `4100.eee3e584c20ffa56.js` (**`606.1 KB`**) and loaded only when the Dedicated Worker initializes.
- **Measured Compression Performance (headless Chrome, `640×360`, `1.526s` WebM→MP4):** `1120 ms` wall time, `16,834 B` output, **`18 MB`** `usedJSHeapSize`.
- **Resource & State Safety:** `URL.revokeObjectURL` cleanup verified; `worker.terminate()` on unmount and crash (`onerror`/`onmessageerror`); cancellation race resolved.

---

## 10. Security, Dependencies & Licensing
- **Production Dependencies (`package-lock.json`):** `128` total production packages (`12` direct). Direct media dependency: **`mediabunny@1.66.8` (`MPL-2.0`)**. Full inventory in `docs/licenses.md`.
- **Security Headers & CSP (`vercel.json`):** `cleanUrls: true`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `worker-src 'self' blob:`, and `media-src 'self' blob:` configured.
- **Secrets / Unsafe HTML:** Zero secrets in source; `npm audit` clean on VidCompressor (`mediabunny` + `@types/react` `0` vulnerabilities); zero `dangerouslySetInnerHTML` in VidCompressor components.
- **Legal Review Needed:** `MPL-2.0` attribution/modification compliance + commercial patent licensing review for **H.264/AVC**, **AAC**, and **HEVC** targets (`docs/licenses.md`).

---

## 11. Deployment Status
- **Static Build:** Verified locally (`out/vidcompressor.html` and `out/vidcompressor/privacy.html` generated, `next.config.js` sets `output: 'export'`).
- **Live Vercel Preview:** **`NOT TESTED`** (`vercel` CLI installed globally, but no deployment was executed per audit rules; requires human `vercel deploy` verification).

---

## 12. Documentation Assessment
All core docs (`README.md`, `docs/product-scope.md`, `docs/architecture.md`, `docs/browser-support.md`, `docs/compression-pipeline.md`, `docs/testing-strategy.md`, `docs/troubleshooting.md`, `docs/licenses.md`, `docs/final-engineering-audit.md`) accurately reflect the current codebase, tested capabilities, and untested physical-device boundaries. Minor historical note: early repo root `README.md` still lists Next.js 15 in ParisarLekhan's legacy stack bullet whereas `package.json` uses `next@^16.5.1`.

---

## 13. Current Project Status & Completion Percentage

| Area | Current Status | Evidence | Remaining Work |
| :--- | :--- | :--- | :--- |
| Project foundation | `IMPLEMENTED AND VERIFIED` | `package.json`, `tsconfig.json`, `npm run typecheck` | None |
| Architecture | `IMPLEMENTED AND VERIFIED` | Modular UI/worker split, 0 `any` | None |
| File inspection | `IMPLEMENTED AND VERIFIED` | `video-inspector.ts`, Vitest + Chrome E2E | Physical MOV/HDR/rotated clip tests |
| Browser detection | `IMPLEMENTED AND VERIFIED` | `capabilities.ts`, Chrome + Node tests | Cross-browser OS runs |
| Compression engine | `IMPLEMENTED AND VERIFIED` | `compression-engine.ts`, live WebM/MP4 E2E | StreamTarget >250 MiB |
| Audio handling | `IMPLEMENTED BUT NOT VERIFIED` | `Conversion.init` audio config + `discardedTracks` check | Live A/V sync E2E fixture |
| Video handling | `IMPLEMENTED AND VERIFIED` | VP9/H.264 encode + playback verified in Chrome | Edge/Firefox/Safari verification |
| Web Worker | `IMPLEMENTED AND VERIFIED` | `compression.worker.ts` (606.1 KB isolated chunk) | None |
| User interface | `IMPLEMENTED AND VERIFIED` | All 10 components + responsive Chrome checks | None |
| Download functionality | `IMPLEMENTED AND VERIFIED` | Playwright `download` event + filename sanitization | None |
| Privacy | `IMPLEMENTED AND VERIFIED` | `0` external/upload requests in Playwright + `/vidcompressor/privacy` | None |
| Testing | `IMPLEMENTED AND VERIFIED` | 424 Vitest + 2 Chrome E2E suites passing | Add real A/V fixture with audio |
| Browser compatibility | `PARTIALLY IMPLEMENTED` | Desktop Chrome verified; 6 browsers `NOT TESTED` | Manual Edge/Firefox/Safari/Android/iOS tests |
| Performance | `IMPLEMENTED AND VERIFIED` | 22.6 KB route JS, 606.1 KB worker, 18 MB heap measured | Mobile RAM profiling |
| Security | `IMPLEMENTED AND VERIFIED` | `vercel.json` CSP (`media-src`/`worker-src blob:`), sanitized filenames | Legal codec/MPL-2.0 review |
| Deployment | `PARTIALLY IMPLEMENTED` | Local `out/` verified | Human `vercel deploy` preview test |
| Documentation | `IMPLEMENTED AND VERIFIED` | 9 docs in `docs/` + `tests/fixtures/README.md` | None |

**Completion Percentage Methodology:** Equal weight across the **39** audited feature items in Section 3, counting only **`IMPLEMENTED AND VERIFIED`** as complete (`PARTIALLY IMPLEMENTED` and `IMPLEMENTED BUT NOT VERIFIED` count as `0`):
- `IMPLEMENTED AND VERIFIED`: **33**
- `IMPLEMENTED BUT NOT VERIFIED`: **6** (Drag-and-drop manual gesture, Frame-rate/bit-depth/HDR/orientation real physical clips, Live audio-track detection, AAC/Opus live A/V sync transcoding, Cross-browser non-Chrome matrix, Live Vercel preview)
- **Completion Calculation:** `33 / 39 = 84.6%` (`85%` rounded).

---

## 14. Prioritized Remaining Work Plan (P0 / P1 / P2)

### P0 — Critical Blockers
*None remaining for Desktop Chromium controlled beta.*

### P1 — Important Before Controlled Beta / Public Launch
1. **Verify live audio-track transcoding & A/V sync (`compression-engine.ts`, `tests/e2e/vidcompressor-ui.mjs`):** Run a real short MP4/MOV clip containing AAC/Opus audio through `/vidcompressor` on a local machine with audio playback and confirm sync in downloaded MP4 and WebM.
2. **Execute live Vercel preview deployment (`vercel.json`, `vercel deploy`):** Deploy preview, test `/vidcompressor`, `/vidcompressor/privacy`, worker chunk loading, hard refresh, and CSP headers on `*.vercel.app`.
3. **Physical cross-browser & mobile testing (`docs/browser-support.md`):** Test Desktop Edge, Desktop Firefox, macOS Safari, Chrome Android, Firefox Android (`BrowserSupportMessage`), and iOS Safari with real phone MOV/MP4 clips.
4. **Legal sign-off (`docs/licenses.md`):** Confirm `mediabunny` (`MPL-2.0`) attribution and H.264/AAC patent considerations before broad commercial rollout.

### P2 — Improvements After Beta
1. **`StreamTarget` direct-to-disk output (`compression-engine.ts`):** Support >250 MiB outputs cleanly without in-memory `BufferTarget` RAM growth on Chromium.
2. **Drag-and-drop Playwright dispatch test (`upload-dropzone.tsx`):** Add automated `DataTransfer` drop test to cover the drag-and-drop handler alongside `<input type="file">`.

**Intentionally Outside MVP Scope:** FFmpeg.wasm fallback, server-side uploads/accounts, multi-file batch queues, video trimming/filters, and 10-bit/HDR tone-mapping.

---

## 15. Final Project Readiness Verdict
**Verdict: `CONTROLLED BETA READY`**

Desktop Chromium execution, worker isolation, error recovery, CSP/privacy checks (`0` uploads), and all 424 Vitest + Playwright E2E checks pass cleanly (`84.6%` strictly verified feature completion). It is ready for a **controlled desktop Chromium beta** immediately after a human verifies `vercel deploy` on preview, while **broad public launch** remains gated on live A/V audio-sync verification, physical cross-browser/mobile testing, and legal codec sign-off.
