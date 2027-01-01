# Security & Retention — `convertonlinething`

- **Untrusted uploads:** Extension allowlists, magic-byte signature verification, and authoritative FFprobe/ImageMagick inspection.
- **Size limits:** Streaming multipart uploads capped at 200 MiB (`209,715,200` bytes) combined per job; no full-file memory buffering.
- **Subprocess safety:** Spawned strictly via argument arrays (`shell: false`), timeouts, and `AbortSignal` cancellation.
- **ImageMagick hardening:** Restrictive `apps/processor/imagemagick-policy.xml` limits memory, map, disk, dimensions, and runtime, and disables network and PDF/PS/SVG coders.
- **Authorization:** 192-bit random per-job `downloadToken` verified via `crypto.timingSafeEqual` on download and delete.
- **Filesystem isolation:** Randomized UUID job dirs; `LocalStorageAdapter` enforces strict `path.resolve(...)` prefix checks against `TEMP_DIR/jobs/`.
- **Rate limiting & CORS:** Configurable `@fastify/rate-limit` and explicit `PROCESSOR_ALLOWED_ORIGINS` allowlist (required in production).
- **Retention:** Source uploads and intermediate files deleted immediately in `finally`. Outputs expire after 60 minutes (`JOB_OUTPUT_TTL_SECONDS=3600`) or on user delete; orphaned crash directories are swept periodically.
- **DRM / encryption:** Obvious encryption tags are rejected; ordinary corruption is never misclassified as DRM.
