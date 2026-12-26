# VidCompressor — Troubleshooting

Every failure in VidCompressor surfaces a stable `VidCompressorErrorCode`, a sanitized user-readable explanation (stack traces stripped), and an actionable next step (`getErrorNextStep` in `src/features/vidcompressor/model/errors.ts`).

| Error Code | Cause | Recovery / Next Step |
| :--- | :--- | :--- |
| `UNSUPPORTED_BROWSER` | Missing WebCodecs (`VideoEncoder`/`VideoDecoder`), Dedicated `Worker`, or Secure Context (`HTTPS` / `localhost`). | Open VidCompressor in recent Chrome/Edge or Safari (`>=16.4`) over HTTPS. |
| `UNSUPPORTED_VIDEO_CODEC` | Browser cannot decode the input video codec (e.g., HEVC without OS decoder) or cannot encode the chosen output codec. | Switch output format (`MP4` vs `WebM`) or use a browser/device with hardware support for that codec. |
| `UNSUPPORTED_AUDIO_CODEC` | Input audio cannot be decoded or target container audio cannot be encoded. | Switch output container (`MP4` / `WebM`) or provide AAC/Opus audio. |
| `UNSUPPORTED_HDR` / `UNSUPPORTED_BIT_DEPTH` | Input uses HDR (`PQ`/`HLG`/`smpte2084`/`arib-std-b67`/`bt2020`) or 10/12-bit color. VidCompressor refuses silent SDR wash-out. | Convert HDR/10-bit footage to 8-bit SDR before compressing in the browser. |
| `INVALID_VIDEO_FILE` / `CORRUPTED_VIDEO` | Empty file, non-video file, missing video track, zero duration, or unreadable container structure. | Verify the video plays locally and choose a valid MP4, MOV, WebM, or MKV file. |
| `FILE_INSPECTION_FAILED` | Container demuxer could not parse track headers. | Try another video or verify the file download/export completed cleanly. |
| `CONVERSION_INVALID_TRACKS` | Mediabunny `Conversion.init` flagged that a video or audio track would be discarded. | Switch output format so all tracks map cleanly without silent track loss. |
| `FILE_TOO_LARGE_FOR_MEMORY` | `showSaveFilePicker` / `FileSystemWritableFileStream` is unavailable and input exceeds `250 MiB`. | Use Desktop Chrome/Edge for up to `1 GiB` direct-to-disk streaming, or test a smaller clip (`<= 250 MiB`). |
| `FILE_TOO_LARGE` | Input exceeds the `1 GiB` (`1,073,741,824` bytes) maximum supported limit. | Trim or split the video below `1 GiB` before compressing. |
| `DISK_WRITE_FAILED` / `FILE_DESTINATION_UNAVAILABLE` | Save File Picker was unavailable, permission was denied, or disk write/quota failed. | Choose a writable folder with sufficient free disk space and try again. |
| `WORKER_INITIALIZATION_FAILED` | Worker crashed (`onerror`) or failed message deserialization (`onmessageerror`). | Click **Choose another video** (worker reference is terminated and respawned cleanly) or reload the page. |
| `CONVERSION_CANCELED` | User canceled an active job. | Adjust settings and click **Compress video** again, or choose another file. |
| `INVALID_RESOLUTION` | Requested output resolution is unknown or would upscale a smaller source video. | Select `Original` or a smaller resolution preset. |
| `JOB_ALREADY_RUNNING` | A second job was triggered while an active job was still unwinding. | Wait for cancellation/completion to finish before starting a new job. |

## Output Larger Than Input
Already-compressed clips (especially tiny low-bitrate clips or `Higher Quality` re-encodes) can grow slightly after container/codec overhead. VidCompressor never hides this and displays `Larger by ...` with a recommendation to try `Smaller File` or keep the original file.
