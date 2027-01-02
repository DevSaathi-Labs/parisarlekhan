# Production Readiness Audit — `convertonlinething`

**Date:** 2026-12-31  
**Product:** `convertonlinething` (DevSaathi Labs — fifth independent product)  
**Environment disclosure:** Shell execution (`run_command`) is unavailable in this session because the active workspace cwd still references the renamed `d:\OneDrive\Desktop\converty` folder. **No item below is marked `verified` without live execution evidence.**

---

## 1. Release Readiness Matrix

| Area | Status | Evidence / Notes |
| --- | --- | --- |
| Split architecture (Vercel web + Docker processor) | Implemented but not verified | Large media uploads stream directly to Fastify (`apps/processor`), never through Next.js/Vercel functions. |
| Environment validation (`config/env.ts`) | Implemented but not verified | Zod validates port, origins, max size, concurrency, TTL, temp dir, binary paths, rate limit, and log level at startup. |
| Processor Dockerfile (non-root, policy, healthcheck) | Implemented but not verified | Runs as non-root `node` user with `/etc/ImageMagick-7/policy.xml`, FFmpeg, ImageMagick, and `HEALTHCHECK`. |
| Streaming uploads & signature checks | Implemented but not verified | `@fastify/multipart` streaming limiter (200 MiB), extension allowlist, magic-byte checks, FFprobe/ImageMagick inspection. |
| Scoped download & delete tokens | Implemented but not verified | Each job issues a 192-bit random `downloadToken` verified with `crypto.timingSafeEqual`. |
| Rate limiting & CORS allowlist | Implemented but not verified | Configurable `@fastify/rate-limit` and explicit `PROCESSOR_ALLOWED_ORIGINS` allowlist. |
| Cleanup & 60-minute TTL retention | Implemented but not verified | Inputs/intermediates deleted in `finally`; expired outputs + orphaned disk dirs swept periodically; strict temp-root boundary assertion. |
| Health, readiness & graceful shutdown | Implemented but not verified | `GET /v1/health` checks binaries, temp-dir writability, queue depth, active workers, and job status counts; `SIGINT`/`SIGTERM` aborts active jobs and closes server cleanly. |
| CI workflow (`.github/workflows/ci.yml`) | Implemented but not verified | Separates typecheck/unit/build, native FFmpeg/ImageMagick integration tests, and processor Docker build. |
| Live `typecheck`, `build`, `vitest`, `playwright`, `docker build` | **Blocked** | Blocked in this session until `d:\OneDrive\Desktop\convertonlinething` is reopened as the active workspace. |
| ParisarLekhan product boundary | Implemented but not verified | Zero PDF/document/ebook/unit categories in active release; unit test guards included. |
| Official DevSaathi Labs design system & dark mode | Implemented but not verified | Centralized CSS custom properties, no-flash `<Script strategy="beforeInteractive">`, responsive layout. |

---

## 2. Deployment Data Flow

```text
User Browser (Web / Mobile)
  │
  ├── 1. Static / SSR pages ──────────────► Vercel (apps/web — Next.js App Router)
  │
  ├── 2. GET /v1/capabilities ────────────► Processor (Dockerized Fastify)
  ├── 3. POST /v1/inspect (stream) ───────► Processor (FFprobe / ImageMagick)
  ├── 4. POST /v1/jobs/* (XHR stream) ────► Processor (temp job dir → bounded queue)
  │                                            └─► FFmpeg / ImageMagick (shell: false)
  ├── 5. GET /v1/jobs/:id/events (SSE) ───► Processor (real out_time_us progress)
  ├── 6. GET /v1/jobs/:id/download?token= ► Processor (timingSafeEqual check → stream)
  └── 7. DELETE /v1/jobs/:id?token= ──────► Processor (cancel subprocess + delete dir)
```

---

## 3. Data Retention & Privacy Policy (Honest Summary)
- **What is stored:** Uploaded source media, temporary normalized intermediate image (if applicable), and generated output file inside an isolated UUID directory under `TEMP_DIR/jobs/<jobId>`.
- **Why:** Required for native server-side FFmpeg, FFprobe, and ImageMagick processing.
- **How long:** Source uploads and intermediate files are deleted immediately after processing finishes or fails. Generated outputs expire automatically after **60 minutes** (`JOB_OUTPUT_TTL_SECONDS=3600`) or immediately when deleted by the user.
- **Crash recovery:** Orphaned directories older than the TTL are swept periodically by `sweepStaleDiskDirs`.

---

## 4. Recommendation
**NOT YET READY FOR CONTROLLED BETA** until the workspace `d:\OneDrive\Desktop\convertonlinething` is reopened and the following release gates pass with recorded output:
1. `pnpm install && pnpm typecheck && pnpm build`
2. `pnpm test:unit`
3. `pnpm test:integration` (with native FFmpeg, FFprobe, and ImageMagick 7)
4. `pnpm test:e2e`
5. `docker build -f apps/processor/Dockerfile -t convertonlinething-processor .`
6. Manual mobile (`360px`) and dark-mode check on both active and `under-development` routes.
