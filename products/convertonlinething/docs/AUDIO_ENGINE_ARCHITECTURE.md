# Audio Engine Architecture (`convertonlinething`)

Rather than creating redundant workspace packages, `convertonlinething` keeps all FFmpeg/FFprobe audio logic centralized in **`packages/media-engine`** alongside the existing image/video workflows:

```text
packages/
  shared/        -> Zod schemas, limits (200 MiB), ToolId, JobPublicRecord
  tool-catalog/  -> Single source of truth for Audio, Video, Images tools
  media-engine/
    src/ffmpeg/runner.ts       -> Safe FFmpeg spawn (shell: false), progress, path redaction, muxer/encoder/filter discovery
    src/ffprobe/probe.ts       -> Typed JSON media inspection & DRM tag check
    src/audio/validation.ts    -> FFprobe + FFmpeg null-decode output validation
    src/metadata/              -> music-metadata inspection
    src/workflows/             -> One testable module per tool workflow
apps/
  processor/     -> Fastify streaming uploads, magic-byte checks, bounded queue, SSE, cleanup
  web/           -> Next.js App Router UI using DevSaathi Labs tokens
```

## Implemented Audio Workflows (12 of 15)
1. `embed-cover-art.ts` / `create-music-video.ts` (`Add Image to MP3`, `/tools/add-image-to-mp3`)
2. `convert-media.ts` (`Audio Converter`, `/tools/audio-converter`)
3. `extract-audio.ts` (`Video to Audio`, `/tools/video-to-audio`)
4. `audio-to-video.ts` (`Audio to video`, `/tools/audio-to-video`)
5. `change-audio-speed.ts` (`Change speed`, `/tools/change-speed`)
6. `compress-audio.ts` (`Compress audio`, `/tools/compress-audio`)
7. `cut-audio.ts` (`Cut audio`, `/tools/cut-audio`)
8. `increase-volume.ts` (`Increase volume`, `/tools/increase-volume`)
9. `merge-audio.ts` (`Merge audio`, `/tools/merge-audio`)
10. `mix-audio.ts` (`Mix audio`, `/tools/mix-audio`)
11. `remove-noise.ts` (`Remove noise`, `/tools/remove-noise`)
12. `repair-m4a.ts` (`Repair M4A`, `/tools/repair-m4a`)

## Remaining Coming-Soon Audio Workflows (3 of 15)
- `Add transition` (`afade` / `acrossfade`)
- `Remove audio from video` (`-an` stream copy)
- `Remove silence` (`silenceremove`)

## Security & Reliability Controls
- **Magic-byte verification (`apps/processor/src/services/upload.ts`):** Enforced for `audio`, `any-audio` (MP3/ID3/MPEG sync, WAV, FLAC, OGG/Opus, M4A/M4R/ALAC, AIFF, AMR, WMA/ASF), `image`, and `video`.
- **Safe spawning:** `shell: false` argument arrays everywhere; no user strings interpolated into shell commands.
- **Error redaction (`redactTempPaths`):** Absolute temp directories stripped from FFmpeg stderr errors before returning to clients.
- **Download protection:** Opaque UUID job IDs + timing-safe `downloadToken` verification (`crypto.timingSafeEqual`), `X-Content-Type-Options: nosniff`, and sanitized RFC 5987 `Content-Disposition` headers.
- **Resource bounds & cleanup:** 200 MiB job cap, bounded `MAX_CONCURRENT_JOBS` (default 2), per-command timeouts, abort signal termination (`SIGKILL`), and 60-minute TTL expiry sweep.
