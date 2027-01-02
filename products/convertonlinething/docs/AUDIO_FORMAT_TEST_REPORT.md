# Audio Format Converter Suite — Test Report (Prompt 12)

> **Execution Disclosure:** The agent shell working directory is currently pinned to the old renamed path (`d:\OneDrive\Desktop\converty`). Live host execution (`typecheck`, `lint`, `build`, `vitest`, `ffmpeg`, `playwright`) must be run locally from `d:\OneDrive\Desktop\convertonlinething`. No converter is promoted to `Available` without passing live integration output validation.

## 1. Summary
- **Converters implemented:** **11 / 11** (`MP3`, `WAV`, `FLAC`, `AIFF`, `ALAC`, `M4A`, `M4R`, `OGG`, `OPUS`, `AMR`, `WMA`)
- **Converters sharing one engine (`audioConversionService` + `AudioFormatConverterWorkbench`):** **11 / 11**
- **Converters fully verified live (`Available`):** **0 / 11** (pending host test execution)
- **Converters publicly `Coming soon` (`under-development` internally):** **11 / 11**

## 2. Converter Routes & Unit Test Files
| # | Converter | Route | Container / Codec | Unit Test | Public Status |
| --- | --- | --- | --- | --- | --- |
| 1 | MP3 Converter | `/tools/mp3-converter` | `mp3` / `mp3` (`libmp3lame`) | `tests/unit/mp3-converter.test.ts` | **Coming soon** |
| 2 | WAV Converter | `/tools/wav-converter` | `wav` / `pcm_s16le` | `tests/unit/wav-converter.test.ts` | **Coming soon** |
| 3 | FLAC Converter | `/tools/flac-converter` | `flac` / `flac` | `tests/unit/flac-converter.test.ts` | **Coming soon** |
| 4 | AIFF Converter | `/tools/aiff-converter` | `aiff` / `pcm_s16be` | `tests/unit/aiff-converter.test.ts` | **Coming soon** |
| 5 | ALAC Converter | `/tools/alac-converter` | `mp4` / `alac` (`.m4a`) | `tests/unit/alac-converter.test.ts` | **Coming soon** |
| 6 | M4A Converter | `/tools/m4a-converter` | `mp4` / `aac` (`.m4a`) | `tests/unit/m4a-converter.test.ts` | **Coming soon** |
| 7 | M4R Converter | `/tools/m4r-converter` | `mp4` / `aac` (`.m4r`) | `tests/unit/m4r-converter.test.ts` | **Coming soon** |
| 8 | OGG Converter | `/tools/ogg-converter` | `ogg` / `vorbis` (`libvorbis`) | `tests/unit/ogg-converter.test.ts` | **Coming soon** |
| 9 | OPUS Converter | `/tools/opus-converter` | `ogg` / `opus` (`libopus`) | `tests/unit/opus-converter.test.ts` | **Coming soon** |
| 10 | AMR Converter | `/tools/amr-converter` | `amr` / `amr_nb` (`libopencore_amrnb`) | `tests/unit/amr-converter.test.ts` | **Coming soon** |
| 11 | WMA Converter | `/tools/wma-converter` | `asf` / `wmav2` | `tests/unit/wma-converter.test.ts` | **Coming soon** |

## 3. Known Limitations
- **AMR-WB (`.awb`):** Intentionally excluded until a separate `awb` profile is verified against an FFmpeg build with `libvo-amrwbenc`.
- **WMA Pro / Lossless:** Decode-only candidates; encoding is restricted to `wmav2` (and `wmav1` if present). DRM-protected WMA cannot be converted.
- **Browser playback:** `AIFF`, `ALAC`, `AMR`, `M4R`, and `WMA` display an explicit download-to-play notice instead of broken `<audio>` playback.
- **Cross-format verification:** Run `tests/unit/audio-converter-suite.test.ts` plus host FFmpeg integration tests to validate all live codec/container conversions.
