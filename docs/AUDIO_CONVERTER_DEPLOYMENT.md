# Audio Converter Suite — Deployment Guide

## Architecture Separation
- **Frontend (`apps/web`):** Next.js App Router, deployable to **Vercel**. Large media uploads never pass through Vercel serverless functions — they upload directly to the Fastify processor via `NEXT_PUBLIC_PROCESSOR_URL`.
- **Processing Service (`apps/processor`):** Persistent Node/Docker service requiring native **FFmpeg**, **FFprobe**, and writable temp storage (`TEMP_DIR`).

## Required Environment Variables (Processor)
| Variable | Default | Purpose |
| --- | --- | --- |
| `PROCESSOR_PORT` | `4000` | HTTP listen port |
| `PROCESSOR_ALLOWED_ORIGINS` | `http://localhost:3000,...` | Strict CORS allowlist |
| `MAX_JOB_SIZE_BYTES` | `209715200` (200 MiB) | Combined streaming upload cap |
| `MAX_CONCURRENT_JOBS` | `2` | Bounded FFmpeg concurrency |
| `JOB_OUTPUT_TTL_SECONDS` | `3600` (60 min) | Output expiry & temp cleanup |
| `TEMP_DIR` | OS temp `/convertonlinething` | Isolated per-job working dirs |
| `FFMPEG_PATH` / `FFPROBE_PATH` | `ffmpeg` / `ffprobe` | Native binary paths |

## Optional FFmpeg External Libraries
Availability is detected automatically at runtime via `GET /v1/capabilities` (`detectAudioFormatCapabilities()`):
- `libmp3lame` → MP3 encoding
- `libvorbis` → OGG Vorbis encoding
- `libopus` → OPUS encoding (strictly required; no silent native fallback)
- `libopencore_amrnb` → AMR-NB (`.amr`, 8 kHz mono) encoding
- `wmav2` / `aac` / `alac` / `flac` / `pcm_s16le` / `pcm_s16be` → Built-in FFmpeg encoders

## Health & Smoke Check
1. `GET /v1/health` → confirms `ffmpeg`, `ffprobe`, `imagemagick`, and `tempWritable`.
2. `GET /v1/capabilities` → confirms exact `audioConvertFormats` advertised by the deployed binary.
3. Run locally before promoting any tool to `Available`:
   ```bash
   pnpm typecheck && pnpm lint && pnpm build && pnpm test:unit && pnpm test:integration && pnpm test:e2e
   ```
