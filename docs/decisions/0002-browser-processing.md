# ADR 0002: Browser-Local Worker Processing

- **Status:** Accepted
- **Context:** Video decoding, scaling, and encoding are CPU/GPU-intensive and must never block the React UI thread or leak video frame memory.
- **Decision:** Run all Mediabunny inspection, capability probing, and `Conversion` execution inside a Dedicated Web Worker (`src/features/vidcompressor/workers/compression.worker.ts`) with a single-active-job guard, explicit `Conversion.cancel()` support, and `StreamTarget` / bounded `BufferTarget` output handling.
- **Consequences:**
  - UI remains responsive during long encodes.
  - Memory usage stays bounded by Mediabunny's internal pipeline backpressure and in-memory output ceiling.
  - Main-thread React components interact only via typed discriminated-union messages (`CHECK_CAPABILITIES`, `INSPECT_VIDEO`, `START_COMPRESSION`, `CANCEL_COMPRESSION`).
