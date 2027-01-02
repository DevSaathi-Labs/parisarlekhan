# convertonlinething — Final Production Readiness Audit

**Date:** 2027-01-02  
**Repository:** `DevSaathi-Labs/parisarlekhan` (`products/convertonlinething/`)  
**Commit Audited:** `c4320e5` (+ local backend hardening edits in `server.ts` & `inspect.ts`, not yet pushed)  
**Live Frontend:** `https://www.devsaathilabs.com/convertonlinething` (`convertonlinething.vercel.app`, `HTTP 200`)  
**Live Processor:** `https://parisarlekhan.onrender.com` (`HTTP 200`)

## Executive Summary

- **47 tools** registered in `packages/tool-catalog/src/tools.ts` (**15 `available`**, **32 `under-development`**), plus **8** video-format converter pages and **19** dynamic `/tools/video/[operation]` pages (`56` static + `19` dynamic tool routes on disk, `0` missing routes).
- **32** `POST` processing endpoints in `apps/processor/src/routes/jobs.ts`.
- **Unit suite:** `47/47` test files, `172/172` tests **PASS** (`vitest run tests/unit`).
- **Typecheck:** `5/5` workspace packages **PASS** (`pnpm -r typecheck`).
- **Live Render capabilities verified via `GET /v1/health` and `GET /v1/capabilities`:**
  - `ffmpeg: true`, `ffprobe: true`, `imagemagick: true`, `tempWritable: true`
  - `audioConvertFormats`: `mp3`, `wav`, `flac`, `m4a`, `m4r`, `alac`, `aiff`, `ogg`, `opus`, `wma` (`libopencore_amrnb: false`)
  - `videoToAudioFormats`: `mp3`, `wav`, `m4a`, `flac`, `ogg`
  - `videoConvertFormats`: `mp4`, `mkv`, `mov`, `webm`, `avi`, `flv`, `3gp`, `wmv`
  - `segmentation.available: false` (no ML foreground segmentation deployed)

## Defects Found & Fixed

| ID | Severity | Location | Finding | Status |
|---|---|---|---|---|
| DEF-01 | P0 | `apps/processor/Dockerfile` | Container ran `node dist/server.js` without building; workspace packages export raw `.ts`. | **FIXED** in `c4320e5` (`tsx src/server.ts`) |
| DEF-02 | P0 | `apps/web/hooks/useConversionJob.ts`, `MediaConverterWorkbench.tsx`, `VideoToAudioWorkbench.tsx` | Polling fallback overwrote `job` with `GET /v1/jobs/:id` response (which omits `downloadToken`), causing `403 Invalid or missing download token`. | **FIXED** in `c4320e5` |
| DEF-03 | P1 | Vercel `convertonlinething` project | `NEXT_PUBLIC_PROCESSOR_URL` was unset, causing production browsers to call `http://localhost:4000`. | **FIXED** (set to `https://parisarlekhan.onrender.com`, redeployed `dpl_Ah2ho94iv3uwWJ5yDAA7pmBaq8Yi`) |
| DEF-04 | P1 | `apps/processor/src/server.ts` | Missing global `setErrorHandler` — unexpected errors used Fastify default error output. | **FIXED** locally (pending push) |
| DEF-05 | P2 | `apps/processor/src/server.ts` | Disallowed CORS origins invoked `cb(new Error(...), false)`, returning `HTTP 500` instead of denying CORS cleanly. | **FIXED** locally (`cb(null, false)`, pending push) |
| DEF-06 | P2 | `apps/processor/src/routes/inspect.ts` | `/v1/inspect` enforced `maxJobSizeBytes` even for video uploads instead of `maxVideoJobSizeBytes`. | **FIXED** locally (pending push) |

## Live Verification Results

| Check | Endpoint / Command | Result |
|---|---|---|
| Processor health | `GET https://parisarlekhan.onrender.com/v1/health` | `HTTP 200` (`ffmpeg`, `ffprobe`, `imagemagick`, `tempWritable` all `true`) |
| CORS allowed | `GET /v1/health` with `Origin: https://www.devsaathilabs.com` | `HTTP 200`, `access-control-allow-origin: https://www.devsaathilabs.com` |
| Missing job | `GET /v1/jobs/does-not-exist` | `HTTP 404` (`Job not found or has expired.`) |
| Missing download | `GET /v1/jobs/does-not-exist/download` | `HTTP 404` (`Output file is not available or has expired.`) |
| Unauthorized DELETE | `DELETE /v1/jobs/does-not-exist` | `HTTP 403` (`Invalid or missing job token.`) |
| Live frontend routes | `/convertonlinething`, `/tools`, `/sitemap.xml`, `/robots.txt` | All `HTTP 200` |
| Disallowed CORS (pre-fix) | `GET /v1/health` with `Origin: https://evil.example.com` | `HTTP 500` (fixed locally in `server.ts`, pending push & redeploy) |

## Release Decision

**RELEASE READY WITH DISCLOSED LIMITATIONS** — provided `DEF-04`–`DEF-06` are pushed/redeployed and only the **15 `available`** tools are advertised as live. All **32** `under-development` tools (plus video edit/format routes) must remain labeled **Coming soon** and `noindex`.
