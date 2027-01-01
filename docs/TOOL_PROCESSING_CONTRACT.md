# Tool Processing Contract (`convertonlinething`)

Every audio, video, and image workflow follows one uniform lifecycle:

1. **Receive & stream** multipart upload directly to an isolated per-job temp directory (max 200 MiB combined, never buffered in RAM).
2. **Validate** signature/magic bytes, extension, MIME, and Zod options schema.
3. **Inspect** media with `probeMedia()` (FFprobe) or `inspectImage()` (ImageMagick). Reject corrupt, encrypted/DRM, or streamless files clearly.
4. **Capability check** against `getAvailableEncoders()`, `getAvailableMuxers()`, `getAvailableFilters()` (or `detectImageFormatCapabilities()`).
5. **Execute** native binary with `shell: false` argument arrays, `-progress pipe:1 -nostats`, timeout, and `AbortSignal` cancellation.
6. **Atomic finalize & validate** via `.tmp` output + `validateAudioOutput()` (audio) or `probeMedia()` (video) or `runMagickAtomic()` (image).
7. **Serve** via token-gated `GET /v1/jobs/:jobId/download` (`crypto.timingSafeEqual`).
8. **Clean up** uploads and intermediates immediately in `finally`; expire final outputs after 60 minutes.
