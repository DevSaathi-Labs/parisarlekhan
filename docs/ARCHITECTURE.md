# convertonlinething — Architecture

**Product:** `convertonlinething`  
**Company:** DevSaathi Labs (fifth independent product)  
**Tagline:** Make media move.  
**Supporting message:** Convert, customize and get your media ready to share.

---

## 1. Workspace Inspection & Baseline

The workspace is a clean pnpm monorepo at `d:\OneDrive\Desktop\convertonlinething` with no unrelated applications or existing DevSaathi Labs products inside it. Earlier scaffolding laid out `apps/web`, `apps/processor`, `packages/media-engine`, `packages/shared`, `packages/tool-catalog`, `tests/`, `infra/`, and `docs/`.

---

## 2. Technology Stack

| Layer | Technology | Rationale |
| --- | --- | --- |
| Frontend | Next.js App Router, React, TypeScript, Tailwind CSS, Lucide React | Independently deployable to Vercel; zero server-side heavy media processing |
| Backend | Node.js, TypeScript, Fastify, `@fastify/multipart`, `@fastify/cors`, `@fastify/rate-limit`, Zod | Streaming multipart uploads up to 200 MiB without buffering whole files in memory |
| Media Engine | Native FFmpeg, FFprobe, ImageMagick 7 | Authoritative, fast, full-fidelity processing (never FFmpeg.wasm as primary) |
| Metadata | `music-metadata` (read), FFmpeg MP3 muxer (write ID3v2.3 APIC + ID3v1) | Reliable parsing and standards-compliant front-cover embedding |
| Testing | Vitest (unit & integration), Playwright (E2E) | Real media integrity verification with synthetic FFmpeg/ImageMagick fixtures |
| Infrastructure | Docker Compose (local), persistent Node/Docker container (production processor), Vercel (web) | Clear separation between edge/frontend and CPU-bound media processing |

---

## 3. Directory Structure

```text
convertonlinething/
├── apps/
│   ├── web/                          # Next.js App Router frontend
│   │   ├── app/
│   │   │   ├── layout.tsx            # Root layout, metadata, no-flash theme script
│   │   │   ├── globals.css           # Brand palette tokens & light/dark themes
│   │   │   ├── page.tsx              # Homepage
│   │   │   └── tools/
│   │   │       ├── page.tsx          # Data-driven full tool catalogue
│   │   │       ├── add-image-to-mp3/
│   │   │       │   └── page.tsx      # Active conversion tool
│   │   │       └── video-to-audio/
│   │   │           └── page.tsx      # Honest Coming soon workflow page
│   │   ├── components/
│   │   │   ├── layout/               # Header, footer, mobile nav, theme toggle, brand logo
│   │   │   ├── home/                 # Hero, search, categories, workflows, FAQ
│   │   │   ├── converter/            # AddImageToMp3 workbench, mode selector, metadata editor
│   │   │   ├── upload/               # Drag-and-drop file cards with progress & previews
│   │   │   ├── preview/              # Browser-native canvas/audio live preview & result view
│   │   │   ├── effects/              # Visual effect picker & settings panel
│   │   │   └── shared/               # ToolCard, StatusBadge, Button, ProgressBar
│   │   ├── hooks/                    # useTheme, useConversionJob
│   │   ├── lib/                      # api-client (XHR upload + SSE), file-validation
│   │   └── public/
│   └── processor/                    # Fastify media-processing API
│       ├── src/
│       │   ├── server.ts             # Fastify app bootstrap, CORS, rate limit, multipart
│       │   ├── config/env.ts         # Zod-validated environment configuration
│       │   ├── routes/
│       │   │   ├── health.ts         # GET /v1/health
│       │   │   ├── inspect.ts        # POST /v1/inspect
│       │   │   └── jobs.ts           # POST/GET/DELETE /v1/jobs, events, download
│       │   ├── services/
│       │   │   ├── upload.ts         # Streaming multipart upload & signature check
│       │   │   ├── job-manager.ts    # Bounded in-memory queue (swappable for BullMQ/Redis)
│       │   │   ├── progress.ts       # SSE event emitter & progress tracking
│       │   │   ├── storage.ts        # StorageAdapter interface (local now, R2 later)
│       │   │   └── cleanup.ts        # Input deletion, TTL expiry (60 min), periodic sweep
│       │   └── workers/
│       │       └── job-runner.ts     # Executes media-engine workflows safely
│       ├── Dockerfile
│       └── imagemagick-policy.xml    # Restrictive ImageMagick 7 security policy
├── packages/
│   ├── shared/                       # Brand config, Zod schemas, constants, validation
│   ├── tool-catalog/                 # Full structured tool catalogue & search helpers
│   └── media-engine/                 # FFmpeg, FFprobe, ImageMagick, metadata, effects, workflows
├── tests/
│   ├── unit/                         # Validation, progress parsing, sanitization, state, cleanup
│   ├── integration/                  # Real FFmpeg/ImageMagick synthetic media tests
│   └── e2e/                          # Playwright critical-flow tests
├── infra/
│   └── docker-compose.yml
├── docs/
│   ├── ARCHITECTURE.md
│   └── TOOL_ROADMAP.md
├── .env.example
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── package.json
└── README.md
```

---

## 4. API Design (`/v1`)

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/v1/health` | Service status, binary availability (FFmpeg, FFprobe, ImageMagick), queue depth |
| `POST` | `/v1/inspect` | Stream upload of an MP3 or image; returns parsed metadata, duration, dimensions, format |
| `POST` | `/v1/jobs` | Streaming multipart upload + JSON options validated by Zod; queues conversion job |
| `GET` | `/v1/jobs/:jobId` | Poll job status, progress stage/percent, output metadata, or safe error message |
| `GET` | `/v1/jobs/:jobId/events` | Server-Sent Events (SSE) stream of real upload/preparation/FFmpeg progress updates |
| `GET` | `/v1/jobs/:jobId/download` | Streams processed output file with safe `Content-Disposition` filename |
| `DELETE` | `/v1/jobs/:jobId` | Cancels an active job (kills child process) and deletes all temp/output files |

The processor never exposes local filesystem paths to clients.

---

## 5. Processing Pipelines

### Mode 1: Embed Cover Art into MP3
1. Validate MP3 signature & inspect via FFprobe + `music-metadata`.
2. Validate image signature & inspect via ImageMagick `identify` (with restrictive policy).
3. Normalize image with ImageMagick (auto-orient, strip dangerous metadata, flatten alpha onto selected background color, resize to max 2000×2000 JPEG for broad player compatibility).
4. Mux with FFmpeg (`-c:a copy -id3v2_version 3 -write_id3v1 1 -disposition:v attached_pic`), setting front-cover `APIC` metadata and user-edited ID3 text tags (Title, Artist, Album, Year, Genre, Track).
5. Verify output readability with FFprobe / `music-metadata`.
6. Delete source inputs and intermediate normalized image immediately; keep output until download expiry (60 minutes).

### Mode 2: Create MP4 Music Video
1. Validate & inspect MP3 and image.
2. Calculate target duration (`full` audio duration or user-selected fixed duration <= audio duration).
3. Normalize image with ImageMagick to avoid malformed inputs, unsupported RAW/HEIC/PSD decoding quirks, and alpha issues.
4. Build FFmpeg filter graph for selected canvas (`16:9` 1920×1080, `9:16` 1080×1920, `1:1` 1080×1080), aspect-preserving fit + background fill, and selected visual effect (zoom, pan, rotate, blur, pixelate, fade in/out).
5. Encode H.264 (`libx264`), `yuv420p`, AAC audio (`192k`), `-movflags +faststart`, `-progress pipe:1 -nostats`, with `-t` matching exact trimmed duration.
6. Parse FFmpeg `out_time_us` against target duration for real percentage progress.
7. Delete source inputs and intermediate files; retain output for 60 minutes.

---

## 6. Security & Retention

- Strict extension allowlists + magic-byte signature inspection + actual decoder validation.
- 200 MiB (209,715,200 bytes) combined input size limit per job.
- Child processes spawned strictly via argument arrays (`spawn(..., args, { shell: false })`) with timeouts and `AbortSignal` cancellation.
- Restrictive ImageMagick policy disabling network delegates, PDF/PS coders, and capping memory/disk/dimensions.
- Randomized opaque job IDs and UUID-based temp directories.
- Safe sanitized download filenames.
- Automatic deletion of source inputs after processing, 60-minute TTL expiry for outputs, immediate `DELETE /v1/jobs/:jobId` cleanup, and periodic sweep for both completed and failed jobs.
- Honest privacy messaging: files are uploaded to the processing service for conversion and automatically deleted after expiry.

---

## 7. Future Currency Converter Data Source

Unit converters are deferred from the initial release. When implemented, the currency converter will use **Frankfurter API v2** (`https://api.frankfurter.dev/v2/`) as its live reference-rate source. Rates will never be hardcoded, and the UI will always display the provider's rate date clearly labeled as updated reference rates (not tick-by-tick trading prices).

---

## 8. Future Scaling Path

- Replace in-memory `JobQueue` with Redis/BullMQ implementing the same interface.
- Replace `LocalStorageAdapter` with a Cloudflare R2 adapter using direct signed multipart uploads for large production files.
- Keep `apps/web` independently deployable on Vercel with `NEXT_PUBLIC_PROCESSOR_URL` pointing to the persistent Dockerized processor service.
