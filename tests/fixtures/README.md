# VidCompressor — Test Fixtures Manifest

All VidCompressor automated tests avoid large copyrighted video binaries in Git. Synthetic real-media fixtures are generated deterministically at runtime inside Chromium (`Canvas` + `AudioContext` + `MediaRecorder` / Mediabunny `Output`) or constructed as minimal container headers in Vitest.

| Fixture Case | Origin | Container | Video / Audio Codec | Duration | Dimensions | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **VP9/Opus WebM (with audio)** | Generated locally in Chromium via `<canvas>.captureStream(0)` + `AudioContext` oscillator + `MediaRecorder` | WebM (`video/webm`) | VP9 + Opus | ~1.2s–1.5s | `640×360` | Verifies real WebM inspection, VP9 decode, H.264+AAC MP4 transcoding, audio track preservation, progress updates, preview, and download. |
| **H.264/AAC MP4** | Real compressed output produced by VidCompressor's MP4 (`avc` + `aac`) pipeline | MP4 (`video/mp4`) | AVC (H.264) + AAC | ~1.2s–1.5s | `640×360` | Verifies real MP4 re-inspection, MP4 → WebM transcoding, and output playback (`loadedmetadata` + seek to last frame). |
| **Small already-compressed clip** | Output of first compression pass re-encoded with `Higher Quality` | MP4 / WebM | AVC+AAC / VP9+Opus | ~1.2s | `640×360` | Verifies `isSmaller: false` honesty when container overhead exceeds savings (`Larger by ...` notice). |
| **No-audio video** | Generated locally in Chromium via `<canvas>.captureStream(0)` without audio track | WebM (`video/webm`) | VP9 / VP8 (no audio) | ~1.2s | `640×360` | Verifies `No audio track detected` UI state and video-only transcoding without failing on missing audio. |
| **Supported MOV input** | Metadata/capability compatibility matrix (`containerFormat: 'quicktime'`) | MOV (`video/quicktime`) | AVC (H.264) + AAC | `10s` (metadata test) | `1920×1080` | Verifies MOV container acceptance when codecs are browser-decodable. Manual physical-device testing recommended for iPhone MOV clips. |
| **HEVC / 10-bit / HDR inputs** | Metadata compatibility test cases (`hevc`, `bitDepth: 10`, `smpte2084` PQ) | MP4 / MOV | HEVC (10-bit HDR) | `10s` (metadata test) | `1920×1080` | Verifies explicit blocking (`UNSUPPORTED_VIDEO_CODEC`, `UNSUPPORTED_BIT_DEPTH`, `UNSUPPORTED_HDR`) instead of silent SDR wash-out. |
| **Corrupted / unsupported file** | Minimal truncated byte buffer (`rel-corrupt.mp4`) & minimal ISO BMFF `ftyp` header (`sample.mp4`) | Invalid / empty | None | `0s` | `0×0` | Verifies `INVALID_VIDEO_FILE` / `FILE_INSPECTION_FAILED` error mapping, next-step guidance, and clean UI recovery. |
