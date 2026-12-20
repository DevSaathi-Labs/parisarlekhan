# VidCompressor — Real Audio & Video Verification

All tests below were executed in live Chromium (`playwright-core` `channel: 'chrome'`) against the built `/vidcompressor` UI and worker (`tests/e2e/vidcompressor-av.mjs`) using synthetic real-media fixtures encoded with Mediabunny `CanvasSource` (`640×360`, 30 fps) + `AudioBufferSource` (`48 kHz` mono with `440 Hz` sync marker beeps at `t=0.0s` and `t=1.0s`). Compressed outputs were downloaded and independently inspected with Mediabunny `Input`.

| Test Case | Input Specs | Preset | Output Specs | Compression Result | Audio Status & A/V Delta | Playback Check |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **MP4 (`Smaller File`)** | MP4 (`avc` + `aac`), `54,568 B`, `2.005s` | `Smaller File` | MP4 (`avc` + `aac`), `640×360` | `30,050 B` (`-44.9%`) | Preserved (`aac`, `2.005s`), `avDeltaSeconds: 0.005s` | `PASS` (`640×360`, `2.005s`) |
| **MP4 (`Balanced`)** | MP4 (`avc` + `aac`), `54,568 B`, `2.005s` | `Balanced` | MP4 (`avc` + `aac`), `640×360` | `38,158 B` (`-30.1%`) | Preserved (`aac`, `2.005s`), `avDeltaSeconds: 0.005s` | `PASS` (`640×360`, `2.005s`) |
| **MP4 (`Higher Quality`)** | MP4 (`avc` + `aac`), `54,568 B`, `2.005s` | `Higher Quality` | MP4 (`avc` + `aac`), `640×360` | `54,533 B` (`-0.1%`) | Preserved (`aac`, `2.005s`), `avDeltaSeconds: 0.005s` | `PASS` (`640×360`, `2.005s`) |
| **MOV (`Balanced` → MP4)** | QuickTime MOV (`avc` + `aac`), `54,575 B`, `2.005s` | `Balanced` | MP4 (`avc` + `aac`), `640×360` | `38,158 B` (`-30.1%`) | Preserved (`aac`, `2.005s`), `avDeltaSeconds: 0.005s` | `PASS` (`640×360`, `2.005s`) |
| **WebM (`Balanced` → WebM)** | WebM (`vp9` + `opus`), `23,786 B`, `2.013s` | `Balanced` | WebM (`vp9` + `opus`), `640×360` | `16,594 B` (`-30.2%`) | Preserved (`opus`, `2.013s`), `avDeltaSeconds: 0.013s` | `PASS` (`640×360`, `2.02s`) |

## Limitations Noted
- `ffmpeg`/`ffprobe` binaries were not installed in this Windows environment; independent container/stream verification used a separate Node.js Mediabunny `Input` inspection pass plus Chromium `<video>` `loadedmetadata` playback checks.
- Physical speaker listening / multi-minute real camera footage sync testing should still be run on physical devices during the controlled beta.
