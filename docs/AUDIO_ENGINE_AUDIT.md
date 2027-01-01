# Audio Engine Audit (`convertonlinething`)

## 1. Existing Reusable Infrastructure (Verified in Source)
- **Runner (`packages/media-engine/src/ffmpeg/runner.ts`):** `runBinary`, `runFfmpeg` (`shell: false`, `-hide_banner -nostats -progress pipe:1`, 512 KB bounded stdout/stderr, timeout, `AbortSignal` `SIGKILL`), `parseFfmpegProgressLine`, `getAvailableMuxers`, `getAvailableEncoders`, and newly added **`getAvailableFilters`**.
- **Probe (`packages/media-engine/src/ffprobe/probe.ts`):** JSON stream/format inspection with basic DRM/encryption tag rejection.
- **Output validation (`packages/media-engine/src/audio/validation.ts`):** Newly added `validateAudioOutput()` (non-empty stat check, FFprobe audio stream check, optional FFmpeg null-decode verification).
- **Existing audio workflows:**
  - `embed-cover-art.ts` (`add-image-to-mp3`, Mode A — **Available** regression baseline)
  - `create-music-video.ts` (`add-image-to-mp3`, Mode B — **Available** regression baseline)
  - `extract-audio.ts` (`video-to-audio` — `under-development` / public `Coming soon`)
  - `convert-media.ts` (`audio-converter` / `video-converter` — `under-development` / public `Coming soon`)
- **Processor (`apps/processor`):** Fastify + streaming multipart upload, Zod validation, `JobManager` bounded concurrency, terminal-state & monotonic progress guards, SSE progress + polling fallback, 192-bit `downloadToken` auth (`crypto.timingSafeEqual`), 60-minute expiry & `finally` cleanup.

## 2. Not Yet Implemented (Upcoming Audio Tool Prompts)
`add-transition`, `audio-to-video`, `change-speed`, `compress-audio`, `cut-audio`, `increase-volume`, `merge-audio`, `mix-audio`, `remove-audio-from-video`, `remove-noise`, `remove-silence`, `repair-m4a`.
All remain **`Coming soon`** publicly until individually implemented and live-verified.
