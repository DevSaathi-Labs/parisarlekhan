# Video to Audio — Design & Verification Doc

**Route:** `/tools/video-to-audio`  
**Status:** `under-development` (promote to `available` once live FFmpeg/FFprobe integration & E2E tests pass locally)

## 1. Input Containers & Inspection
Candidate extensions: `.mp4`, `.mov`, `.mkv`, `.webm`, `.avi`, `.wmv`, `.flv`, `.3gp`.
- Combined job limit: `200 MiB` (`209,715,200` bytes).
- Actual container & stream validity verified by **FFprobe** (`probeMedia`).
- Files without a usable audio stream are rejected with a clear plain-language message.
- Multiple audio streams are enumerated with `index`, `codec`, `language`, `title`, `channels`, and `sampleRate`. Users can select a specific stream; defaults to the first audio stream (`0:a:0`).

## 2. Output Formats & Encoder Matrix
| Format | Container | Encoder | Default Bitrate | Type |
| --- | --- | --- | --- | --- |
| MP3 | `mp3` | `libmp3lame` | `192k` | Lossy |
| WAV | `wav` | `pcm_s16le` | — | Lossless (uncompressed) |
| M4A | `ipod` (`.m4a`) | `aac` | `192k` | Lossy |
| FLAC | `flac` | `flac` | — | Lossless (compressed) |
| OGG | `ogg` | `libopus` | `128k` | Lossy (shown only when `libopus` is available) |

Note: Converting a lossy source (e.g., AAC in MP4) to WAV or FLAC does **not** restore lost audio detail.

Live encoder availability is queried via `ffmpeg -encoders` and exposed at `GET /v1/capabilities`.

## 3. Options & Safety
- Optional start/end trimming validated against actual source duration (`0 <= start < end <= duration`).
- Channel mode: `preserve` (default), `mono` (1), `stereo` (2).
- Optional sample rate (`44100`, `48000`, `32000`, `22050`, or preserve source).
- Safe sanitized output filename.
- `-vn` prevents any video stream from being encoded into the output.
- Spawned strictly with argument arrays (`shell: false`), timeout, `AbortSignal`, and `-progress pipe:1 -nostats`.
- Source uploads deleted immediately after processing; output retained for 60 minutes.

## 4. API Integration
- `GET /v1/capabilities` — reports available FFmpeg encoders for Video to Audio.
- `POST /v1/inspect` (`fieldname="video"`) — inspects video container, duration, and audio streams.
- `POST /v1/jobs/video-to-audio` — streamed video upload + Zod-validated options (`videoToAudioOptionsSchema`).
- Reuses `GET /v1/jobs/:jobId`, `GET /v1/jobs/:jobId/events`, `GET /v1/jobs/:jobId/download`, and `DELETE /v1/jobs/:jobId`.
