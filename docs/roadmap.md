# VidCompressor — Post-Beta Roadmap

## P2 — POST-BETA: `StreamTarget`-Based Streaming Output
- **Objective:** Replace the `BufferTarget` (`250 MiB` `MAX_IN_MEMORY_OUTPUT_BYTES`) constraint with incremental streaming writes via Mediabunny `StreamTarget` + `FileSystemWritableFileStream`, enabling safe multi-gigabyte compression without holding full output buffers in browser RAM.
- **Technical Approach:**
  - Prompt user with `window.showSaveFilePicker()` in Chromium to obtain a `FileSystemFileHandle` / `FileSystemWritableFileStream` before starting `START_COMPRESSION`.
  - Wrap `StreamTarget` with explicit `chunked: true` / chunk-position seek+write handling (`onwrite(data, position)` -> `writable.seek(position)` -> `writable.write(data)`) so MP4 `moov`/metadata box patching at offset `0` works cleanly.
  - Apply stream backpressure by awaiting `writable.write(...)` promises inside `StreamTarget`.
  - On cancellation (`CONVERSION_CANCELED`) or error, abort/close the `FileSystemWritableFileStream` cleanly so partial files are not left corrupt.
  - Fallback cleanly to `BufferTarget` (`<= 250 MiB` limit) when File System Access API is unavailable (e.g., Firefox/Safari).
- **Testing Requirements:** Must be verified with a `> 300 MiB` test video on desktop Chromium monitoring `usedJSHeapSize` stability, cancel mid-write cleanup, and `moov` atom playback in VLC/browser.
