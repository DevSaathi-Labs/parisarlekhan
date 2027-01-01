# Media Format Capabilities Matrix — `convertonlinething`

**Status:** Pending live FFmpeg binary audit (shell execution unavailable in this session because the active workspace cwd still points to the renamed `d:\OneDrive\Desktop\converty` folder).  
**Policy:** Runtime capability detection queries `ffmpeg -encoders` and `ffmpeg -muxers` via `GET /v1/capabilities`. Only combinations whose required **encoder AND muxer** are both present are exposed as selectable in the UI.

---

## 1. Video Format Conversion Matrix

| Target | Extension | Muxer | Video Encoder | Audio Encoder | Subtitle Policy | Quality Presets | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MP4 | `.mp4` | `mp4` | `libx264` (`yuv420p`, `+faststart`) | `aac` | Dropped with warning (copying arbitrary subs breaks MP4) | Smaller (CRF 28), Balanced (CRF 23), Higher (CRF 18) | `under-development` |
| MKV | `.mkv` | `matroska` | `libx264` (`yuv420p`) | `aac` | Preserved if compatible (`-c:s copy`) | Smaller / Balanced / Higher | `under-development` |
| MOV | `.mov` | `mov` | `libx264` (`yuv420p`, `+faststart`) | `aac` | Dropped with warning | Smaller / Balanced / Higher | `under-development` |
| WebM | `.webm` | `webm` | `libvpx-vp9` (`yuv420p`) | `libopus` | Dropped with warning | Smaller (CRF 36), Balanced (CRF 31), Higher (CRF 24) | `under-development` |
| AVI | `.avi` | `avi` | `mpeg4` | `libmp3lame` | Dropped with warning | Smaller / Balanced / Higher | `under-development` |
| FLV | `.flv` | `flv` | `libx264` (`yuv420p`) | `aac` | Dropped with warning | Smaller / Balanced / Higher | `under-development` |
| 3GP | `.3gp` | `3gp` | `libx264` (`yuv420p`) | `aac` (`8kHz–48kHz`) | Dropped with warning | Smaller / Balanced / Higher | `under-development` |
| WMV | `.wmv` | `asf` | `wmv2` | `wmav2` | Dropped with warning | Smaller / Balanced / Higher | `under-development` |

- **Resolution presets**: `source` (preserve, default), `1080p`, `720p`, `480p` (never upscales when source is already smaller).
- **Orientation**: FFmpeg auto-rotates based on display matrix/rotation metadata by default; we never manually apply a second rotation filter.

---

## 2. Audio Format Conversion Matrix

| Target | Extension | Muxer | Encoder | Lossless? | Bitrate Control | Metadata | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MP3 | `.mp3` | `mp3` | `libmp3lame` | Lossy | Yes (`96k–320k`) | ID3v2.3 + ID3v1 text | `under-development` |
| WAV | `.wav` | `wav` | `pcm_s16le` | Lossless* | No | Limited RIFF INFO | `under-development` |
| FLAC | `.flac` | `flac` | `flac` | Lossless* | No | Vorbis comments | `under-development` |
| M4A | `.m4a` | `ipod` | `aac` | Lossy | Yes (`96k–320k`) | MP4 tags | `under-development` |
| M4R | `.m4r` | `ipod` | `aac` | Lossy | Yes (`96k–256k`) | MP4 tags (ringtone container) | `under-development` |
| ALAC | `.m4a` | `ipod` | `alac` | Lossless* | No | MP4 tags | `under-development` |
| AIFF | `.aiff` | `aiff` | `pcm_s16be` | Lossless* | No | ID3v2 (basic) | `under-development` |
| OGG | `.ogg` | `ogg` | `libvorbis` | Lossy | Yes (`96k–320k`) | Vorbis comments | `under-development` |
| OPUS | `.opus` | `opus` | `libopus` | Lossy | Yes (`64k–256k`) | Opus tags | `under-development` |
| AMR | `.amr` | `amr` | `libopencore_amrnb` | Lossy | Fixed `12.2k`, `8000 Hz`, mono | None | `under-development` |
| WMA | `.wma` | `asf` | `wmav2` | Lossy | Yes (`96k–256k`) | Basic ASF tags | `under-development` |

*\*Converting a lossy source (e.g. MP3/AAC) to a lossless format preserves the decoded audio without further loss, but never restores lost source detail.*

---

## 3. Stream Handling Policy
- **Video with audio**: maps `0:v:0` and `0:a:0` (first audio track).
- **Video without audio**: maps `0:v:0` only (`-map 0:a:0?` optional mapping) so silent videos convert cleanly.
- **Cover art / attached pics**: excluded from video re-encoding on audio conversion (`-vn`).
- **Batch processing**: intentionally deferred until single-file audio and video conversions pass live FFmpeg integration tests.
