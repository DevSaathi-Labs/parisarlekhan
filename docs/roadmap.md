# VidCompressor — Post-Beta Roadmap

## P2 — IMPLEMENTED FOR CONTROLLED BETA: `StreamTarget`-Based Streaming Output
- **Status:** Implemented for Desktop Chromium (`showSaveFilePicker` + `FileSystemFileHandle.createWritable`) with `8 MiB` `chunked: true` writes in `compression-engine.ts` (`MAX_VIDEO_INPUT_BYTES = 1_073_741_824` = `1 GiB`).
- **Fallback:** Browsers without direct-to-disk `showSaveFilePicker` remain safely capped at `250 MiB` (`MAX_IN_MEMORY_OUTPUT_BYTES` + `BufferTarget`).
- **Remaining Testing:** Execute real `300 MiB`, `500 MiB`, and `1 GiB` video endurance runs on physical Desktop Chrome, Edge, and Android hardware before broad rollout.
