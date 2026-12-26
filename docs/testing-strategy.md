# VidCompressor — Testing Strategy

- **Unit Tests (`tests/unit/vidcompressor-*.test.ts`):**
  - Capability detection with mocked/missing WebCodecs and Worker globals.
  - Typed `VidCompressorError` mapping and 6-stage compatibility assessment (HEVC, 10-bit, HDR, no-audio, corrupt/empty files, mismatched extensions).
  - Preset configuration invariants (no upscaling, aspect ratio preservation) and worker protocol state transitions.
- **Integration Tests (`tests/integration/vidcompressor-*.test.ts`):**
  - Real `Blob`/`File` inspection via Mediabunny `Input` + `ALL_FORMATS` + `BlobSource`.
  - Real Mediabunny `Conversion` / muxing validation when WebCodecs encoders are available (or real container/metadata validation in Node + Chrome WebCodecs E2E).
- **Browser E2E Tests (`tests/e2e/`):**
  - Real Chrome (`playwright-core`) tests exercising `compression.worker.ts`, actual `VideoEncoder`/`VideoDecoder`, cancellation, repeated jobs, and `<video>` playback verification.
