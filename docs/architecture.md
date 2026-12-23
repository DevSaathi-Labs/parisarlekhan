# VidCompressor — Architecture

VidCompressor is organized as an isolated product feature under `src/features/vidcompressor/` with shared runtime detection under `src/shared/browser/` and routes under `src/app/vidcompressor/`.

## Module Boundaries
- `src/shared/browser/capabilities.ts`: Runtime probing for Secure Context, Dedicated Workers, WebCodecs (`VideoEncoder`, `VideoDecoder`, `AudioEncoder`, `AudioDecoder`), `isConfigSupported()`, and `FileSystemWritableFileStream`.
- `src/features/vidcompressor/model/errors.ts`: Typed `VidCompressorError`, stack-trace sanitization (`sanitizeErrorMessage`), per-code recovery guidance (`getErrorNextStep`), and 14 stable error codes.
- `src/features/vidcompressor/model/worker-protocol.ts`: Discriminated union request/response messages (`CHECK_CAPABILITIES`, `INSPECT_VIDEO`, `START_COMPRESSION`, `CANCEL_COMPRESSION`) and 10 job states.
- `src/features/vidcompressor/config/presets.ts`: Centralized preset definitions (`smaller-file`, `balanced`, `higher-quality`), resolution options (`getValidResolutionChoices`), even-integer dimension rounding, and the `250 MiB` in-memory ceiling.
- `src/features/vidcompressor/services/video-inspector.ts`: Mediabunny `Input` + `BlobSource` metadata extraction.
- `src/features/vidcompressor/services/compatibility.ts`: 6-stage decode/encode/container compatibility assessment.
- `src/features/vidcompressor/services/compression-engine.ts`: Mediabunny `Conversion.init` -> `discardedTracks` check -> `execute()` -> sanitized download filename (`buildOutputFilename`) & honest size validation.
- `src/features/vidcompressor/workers/compression.worker.ts`: Dedicated Web Worker entry point enforcing single active job execution and clean cancellation off the React main thread.
- `src/features/vidcompressor/hooks/use-compressor-worker.ts`: React hook managing lazy worker instantiation, operation IDs, and crash termination/recovery (`onerror`/`onmessageerror`).
- `src/features/vidcompressor/components/`: Light DevSaathi Labs UI components (`upload-dropzone.tsx`, `video-preview.tsx`, `video-file-details.tsx`, `compression-presets.tsx`, `compression-settings.tsx`, `compression-progress.tsx`, `compression-result.tsx`, `browser-support-message.tsx`, `error-message.tsx`, `vidcompressor-workspace.tsx`).
- `src/app/vidcompressor/page.jsx`, `src/app/vidcompressor/privacy/page.jsx`, `src/app/vidcompressor/error.jsx`: Static App Router entry points and chunk-load error boundary.
