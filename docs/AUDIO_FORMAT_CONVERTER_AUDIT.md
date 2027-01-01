# Audio Format Converter Audit (`convertonlinething`)

## Reusable Existing Infrastructure Preserved
- **Streaming upload & security:** `apps/processor/src/services/upload.ts` (200 MiB combined limit, extension check, magic-byte verification for MP3, WAV, FLAC, OGG/Opus, M4A/M4R/ALAC, AIFF, AMR, WMA/ASF).
- **Job lifecycle:** `apps/processor/src/services/job-manager.ts` (opaque UUIDs, bounded concurrency, SSE progress, timing-safe `downloadToken`, 60-minute TTL cleanup).
- **FFmpeg & FFprobe execution:** `packages/media-engine/src/ffmpeg/runner.ts` (`shell: false`, timeout, `SIGKILL` cancellation, `redactTempPaths`) and `packages/media-engine/src/audio/validation.ts` (`validateAudioOutput` FFprobe + null-decode pass).
- **Core conversion workflow:** `packages/media-engine/src/workflows/convert-media.ts` (`convertAudio`, `detectMediaConversionCapabilities`).
- **Existing working tool preserved untouched:** `Add Image to MP3` (`/tools/add-image-to-mp3`).

## Gaps Addressed in Prompt 00
1. **Rich container vs. codec metadata:** Added `AUDIO_FORMAT_PROFILES` in `packages/shared/src/constants/audio-format-registry.ts` separating containers (`mp4`, `ogg`, `wav`, `asf`) from codecs (`aac`, `alac`, `vorbis`, `opus`, `pcm_s16le`, `wmav2`).
2. **Candidate encoder/muxer probing & no-op guard:** Added `audioConversionService` in `packages/media-engine/src/audio/conversion-service.ts`.
3. **Reusable two-direction UI:** Added `AudioFormatConverterWorkbench.tsx` supporting both **Convert TO `<Format>`** and **Convert FROM `<Format>`** modes from one component.
4. **Honest browser playback handling:** Non-browser-playable formats (`AIFF`, `ALAC`, `AMR`, `M4R`, `WMA`) explicitly inform users to download for local playback rather than rendering broken `<audio>` players.
