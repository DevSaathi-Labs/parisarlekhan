# convertonlinething — Tool Readiness Matrix

**Date:** 2027-01-02  
**Source of Truth:** `packages/tool-catalog/src/tools.ts` + live `https://parisarlekhan.onrender.com/v1/capabilities`

## Public Status Rule
- **AVAILABLE:** Live, indexed, in `sitemap.xml`, backed by verified backend handler & installed native codecs.
- **COMING SOON:** Marked `under-development` in UI, `noindex` in metadata, excluded from `sitemap.xml`.

## Available Tools (15)

| Tool ID | Name | Route | Backend Endpoint | Unit Tests | Production Codec Support | Final Public Status |
|---|---|---|---|---|---|---|
| `add-image-to-mp3` | Add Image to MP3 | `/tools/add-image-to-mp3` | `POST /v1/jobs` | PASS | `ffmpeg` + `imagemagick` (`libmp3lame`, `libx264`, `aac`) | AVAILABLE (user-verified on localhost; live wired) |
| `audio-converter` | Audio Converter | `/tools/audio-converter` | `POST /v1/jobs/convert-audio` | PASS | 10 formats (`amr` disabled: `libopencore_amrnb: false`) | AVAILABLE (10 formats disclosed) |
| `audio-extract-audio-from-video` | Video to Audio | `/tools/video-to-audio` | `POST /v1/jobs/video-to-audio` | PASS | `mp3`, `wav`, `m4a`, `flac`, `ogg` | AVAILABLE |
| `audio-add-transition` | Add transition | `/tools/add-transition` | `POST /v1/jobs/add-transition` | PASS | `ffmpeg` | AVAILABLE |
| `audio-audio-to-video` | Audio to video | `/tools/audio-to-video` | `POST /v1/jobs/audio-to-video` | PASS | `libx264`, `aac` | AVAILABLE |
| `audio-change-speed` | Change speed | `/tools/change-speed` | `POST /v1/jobs/change-audio-speed` | PASS | `ffmpeg` | AVAILABLE |
| `audio-compress-audio` | Compress audio | `/tools/compress-audio` | `POST /v1/jobs/compress-audio` | PASS | `ffmpeg` | AVAILABLE |
| `audio-cut-audio` | Cut audio | `/tools/cut-audio` | `POST /v1/jobs/cut-audio` | PASS | `ffmpeg` | AVAILABLE |
| `audio-increase-volume` | Increase volume | `/tools/increase-volume` | `POST /v1/jobs/increase-volume` | PASS | `ffmpeg` | AVAILABLE |
| `audio-merge-audio` | Merge audio | `/tools/merge-audio` | `POST /v1/jobs/merge-audio` | PASS | `ffmpeg` | AVAILABLE |
| `audio-mix-audio` | Mix audio | `/tools/mix-audio` | `POST /v1/jobs/mix-audio` | PASS | `ffmpeg` | AVAILABLE |
| `audio-remove-audio-from-video` | Remove audio from video | `/tools/remove-audio-from-video` | `POST /v1/jobs/remove-audio-from-video` | PASS | `ffmpeg` | AVAILABLE |
| `audio-remove-noise` | Remove noise | `/tools/remove-noise` | `POST /v1/jobs/remove-noise` | PASS | `ffmpeg` | AVAILABLE |
| `audio-remove-silence` | Remove silence | `/tools/remove-silence` | `POST /v1/jobs/remove-silence` | PASS | `ffmpeg` | AVAILABLE |
| `audio-repair-m4a` | Repair M4A | `/tools/repair-m4a` | `POST /v1/jobs/repair-m4a` | PASS | `ffmpeg` | AVAILABLE |

## Under-Development / Coming Soon Tools (32 Catalog + 27 Video Routes)

All below are set to `robots: { index: false, follow: true }` and excluded from `sitemap.xml`:
- **Audio format converters (11):** `mp3-converter`, `wav-converter`, `flac-converter`, `aiff-converter`, `alac-converter`, `m4a-converter`, `m4r-converter`, `ogg-converter`, `opus-converter`, `wma-converter`, **`amr-converter` (BLOCKED on Render: `libopencore_amrnb: false`)**.
- **Image editing & conversion (20):** `blur-image`, `brighten-image`, `change-gif-speed`, `compress-image`, `cut-image`, `extract-from-video`, `gif-to-video`, `image-to-video`, `merge-images`, `resize-image`, `rotate-image`, `watermark-image`, `gif-converter`, `webp-converter`, `tiff-converter`, `png-converter`, `bmp-converter`, `jpg-converter`, **`remove-background` & `change-background` (BLOCKED on Render: `segmentation.available: false`)**.
- **Video suite:** `video-converter`, 8 format pages (`3gp`, `avi`, `flv`, `mkv`, `mov`, `mp4`, `webm`, `wmv`), and 19 `/tools/video/[operation]` pages.

> **Note:** Full live-container binary integration runs (`vitest run tests/integration`) require local FFmpeg/ImageMagick or running inside the Docker container; they were **not** claimed as executed in this Windows host session.
