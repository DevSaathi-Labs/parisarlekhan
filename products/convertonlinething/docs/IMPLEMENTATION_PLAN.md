# Implementation Plan — `convertonlinething`

## Current Verified Status
- **1 tool `available`**: `add-image-to-mp3` (Mode A MP3 cover art + Mode B MP4 music video)
- **3 tools `under-development`** (end-to-end implemented, awaiting live FFmpeg/FFprobe integration test run):
  1. `audio-extract-audio-from-video` (`/tools/video-to-audio`)
  2. `audio-converter` (`/tools/audio-converter`)
  3. `video-converter` (`/tools/video-converter`)
- **71 tools `coming-soon`** (no fake buttons or placeholder routes).

## Sequential Implementation Order
1. **Verify P0/P1 locally** — reopen `d:\OneDrive\Desktop\convertonlinething`, run `pnpm typecheck`, `pnpm build`, `pnpm test:unit`, `pnpm test:integration`, `pnpm test:e2e`, and promote passing tools to `available`.
2. **Next tool — P2 Audio**: `audio-remove-audio-from-video` (`-c:v copy -an`), `audio-cut-audio` (`-ss`/`-t`), `audio-increase-volume` (`volume` / `loudnorm`), `audio-change-speed` (`atempo`), `audio-compress-audio`, `audio-add-transition` (`afade`).
3. **Next tool — P2 Video**: `video-cut-video`, `video-compress-video`, `video-resize-video`, `video-rotate-video`, `video-blur-video`, `video-brighten-video`, `video-change-speed`, `video-increase-volume`.
4. **Next tool — P2 Images (ImageMagick 7)**: `image-resize-image`, `image-rotate-image`, `image-compress-image`, `image-cut-image`, `image-extract-from-video`, plus standalone image format converters.
5. **P3 Multi-input & advanced**: `merge-audio`, `mix-audio`, `merge-video`, `split-screen`, `add-watermark`, `add-text`, `remove-noise`, `remove-silence`.
