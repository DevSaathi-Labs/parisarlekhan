# convertonlinething — Implementation Audit

**Date:** 2026-12-31  
**Product:** `convertonlinething` (DevSaathi Labs — fifth independent product)  
**Audit Method:** Direct static source inspection of `d:\OneDrive\Desktop\convertonlinething`.

> **Environment disclosure:** Shell execution (`run_command`) is currently unavailable in this session because the active workspace cwd still references the renamed `d:\OneDrive\Desktop\converty` folder. No feature below is marked **Complete and verified** until `pnpm install`, `typecheck`, `build`, `vitest`, and `playwright` are executed against the reopened folder.

---

## Classification Summary

| Feature / Area | Status | Notes |
| --- | --- | --- |
| Canonical branding (`convertonlinething`) | Implemented but untested | Centralized in `packages/shared/src/constants/brand.ts`; zero references to the old working name in product code/UI/docs. |
| Brand palette & dark mode | Implemented but untested | DevSaathi Labs palette in `globals.css`, no-flash inline init script in `layout.tsx`, `ThemeToggle` persists to `localStorage`. |
| Architecture & roadmap docs | Implemented but untested | `docs/ARCHITECTURE.md`, `docs/TOOL_ROADMAP.md`, and this audit document. |
| Homepage (`/`) | Implemented but untested | Hero, active tool card, search across full catalogue, category browsing, workflows, how it works, privacy & FAQ, footer. |
| Tool catalogue (`/tools`) | Implemented but untested | Structured data in `@convertonlinething/tool-catalog`; only `add-image-to-mp3` is `available`, others honestly `coming-soon`. |
| `packages/shared` schemas & validation | Implemented but untested | Zod schemas, extension allowlists, 200 MiB combined limit, filename sanitization, duration helper. |
| Fastify processor backend (`apps/processor`) | Implemented but untested | `/v1/health`, `/v1/inspect`, `/v1/jobs`, `/v1/jobs/:jobId`, `/v1/jobs/:jobId/events`, `/v1/jobs/:jobId/download`, `DELETE /v1/jobs/:jobId`. Streaming multipart upload, magic-byte checks, CORS, rate limit, bounded queue, cleanup schedule. |
| Mode A: MP3 cover art (`ID3v2.3 APIC` + `ID3v1`) | Implemented but untested | Uses ImageMagick normalization + FFmpeg `-c:a copy -id3v2_version 3 -write_id3v1 1 -disposition:v:0 attached_pic` + post-write `music-metadata` verification. Upgraded to return verified tag/artwork/codec summary. |
| Mode B: MP4 music video | Implemented but untested | H.264/AAC/`yuv420p`/`+faststart`, duration presets (full, 1–10, 20–60s), `16:9` / `9:16` / `1:1`, aspect-preserving fit + background fill. |
| Video image positioning (`center`, `top`, `bottom`, `left`, `right`) | Partially implemented → Fixing now | Previously centered only; adding `imagePosition` to schema, FFmpeg filter, live preview, and UI. |
| Visual effects (zoom, pan, rotate, blur, pixelate, fade) | Implemented but untested | Real FFmpeg filter graphs in `packages/media-engine/src/effects/video-effects.ts`; validated via Zod. Multi-segment `xfade` intentionally deferred. |
| Live preview | Implemented but untested | Browser-native image/CSS/audio preview with aspect ratio, background color, positioning, zoom/pan/rotate preview, and honest disclaimer for advanced effects. |
| Deep-link query param (`?mode=`) on `/tools/add-image-to-mp3` | Partially implemented → Fixing now | Homepage cards link with `?mode=embed-cover` / `?mode=music-video`; workbench did not yet read the param. |
| Result panel & download / delete / convert another | Implemented but untested | Real `<video>`/`<audio>` preview, metadata summary, real `/v1/jobs/:jobId/download` link, `Delete file now`, and `Convert another`. |
| ImageMagick security policy & Dockerfile | Implemented but untested | Restrictive `imagemagick-policy.xml` limits memory/map/disk/dimensions/time and disables network & PDF/PS/SVG coders. |
| Unit tests (`tests/unit/validation.test.ts`) | Implemented but untested | Covers brand, extension/size validation, filename sanitization, duration presets, Zod schemas, FFmpeg progress parser, magic bytes, catalogue search. |
| Integration tests (`tests/integration/media-engine.test.ts`) | Implemented but untested | Generates synthetic MP3/JPEG fixtures via FFmpeg/ImageMagick; tests Mode A (APIC + tags), Mode B (H.264/AAC/resolution/duration), and all 6 effects. |
| E2E tests (`tests/e2e/critical-flow.spec.ts`) | Implemented but untested | Covers homepage, theme toggle, mode switch, Coming soon page. Full upload→download E2E requires running processor + web together. |
| Batch mode (up to 5 pairs + ZIP) | Missing (deferred) | Intentionally deferred until single-file Mode A and Mode B are verified end-to-end. |
| Failure/security integration tests (corrupt/DRM/expired) | Partially implemented | Magic-byte and schema unit tests exist; end-to-end HTTP tests against running processor should be run after `pnpm install`. |
