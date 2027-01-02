# convertonlinething — Security & Privacy Audit

**Date:** 2027-01-02

## Verified Controls
- **ImageMagick hardening** (`apps/processor/imagemagick-policy.xml`):
  - Resource limits: `memory=256MiB`, `map=512MiB`, `area=128MP`, `disk=512MiB`, `width=12KP`, `height=12KP`, `time=60`.
  - Dangerous coders disabled: `URL`, `HTTP`, `HTTPS`, `FTP`, `EPHEMERAL`, `MSL`, `MVG`, `SVG`, `PS`, `EPS`, `PDF`, `XPS`, `TEXT`.
  - All delegates disabled (`pattern="*"` → `rights="none"`).
- **Upload validation** (`apps/processor/src/services/upload.ts`):
  - Streaming byte-limit enforcement deletes partial uploads immediately on overflow.
  - Filename extension allowlists + `sanitizeFilename`.
  - Magic-byte signature verification for `audio`, `any-audio`, `video`, and `image` (rejects MIME/extension spoofing).
- **Storage & path traversal** (`apps/processor/src/services/storage.ts`):
  - Job IDs stripped to `[a-zA-Z0-9-]`.
  - Resolved paths verified to remain inside `<tempDir>/jobs/`.
  - Periodic stale directory sweep every 5 minutes (`cleanup.ts`).
- **Download authorization**:
  - Per-job 24-byte `base64url` random `downloadToken` verified with `crypto.timingSafeEqual`.
  - `GET /v1/jobs/:jobId` intentionally omits `downloadToken`.
  - Verified live: `DELETE /v1/jobs/does-not-exist` returns `HTTP 403`.
- **Rate limiting:** `@fastify/rate-limit` enabled (default `60` req / `1 minute`).
- **Log redaction:** `authorization` and `cookie` headers redacted in Fastify logger.
- **Dependencies:** Root `npm audit` and `convertonlinething` `pnpm audit` previously patched to `0` known vulnerabilities (`cb663f6`).

## Findings Fixed Locally (Pending Push)
1. **Global error handler added** (`apps/processor/src/server.ts`) — prevents raw Fastify error payloads or stack traces on unexpected `5xx` errors.
2. **CORS denial tightened** (`apps/processor/src/server.ts`) — changed `cb(new Error(...), false)` to `cb(null, false)` so disallowed origins no longer trigger `HTTP 500`.
3. **Inspect video limit aligned** (`apps/processor/src/routes/inspect.ts`) — uses `maxVideoJobSizeBytes` for `kind === "video"`.
