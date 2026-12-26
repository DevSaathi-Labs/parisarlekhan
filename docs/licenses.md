# Production Dependency & Codec License Review

Generated from `package-lock.json` (`128` total production packages; `12` direct dependencies).

## Direct Production Dependencies
| Package | Installed Version | License | Role |
| :--- | :--- | :--- | :--- |
| `mediabunny` | `1.66.8` | `MPL-2.0` | VidCompressor demuxing, muxing, and WebCodecs conversion orchestration |
| `next` | `16.5.1` | `MIT` | App framework & static export (`output: 'export'`) |
| `react` | `19.3.1` | `MIT` | UI runtime |
| `react-dom` | `19.3.1` | `MIT` | DOM renderer |
| `@fontsource-variable/inter` | `5.3.1` | `OFL-1.1` | Self-hosted Inter font |
| `@supabase/supabase-js` | `2.120.0` | `MIT` | Studo offers backend client (unused by VidCompressor) |
| `fflate` | `0.8.4` | `MIT` | ParisarLekhan compression helper (unused by VidCompressor) |
| `jszip` | `3.10.2` | `(MIT OR GPL-3.0-or-later)` | ParisarLekhan ZIP packaging (unused by VidCompressor) |
| `pdf-lib` | `1.17.1` | `MIT` | ParisarLekhan PDF editing (unused by VidCompressor) |
| `pdfjs-dist` | `4.10.38` | `Apache-2.0` | ParisarLekhan PDF rendering (unused by VidCompressor) |
| `tesseract.js` | `7.0.0` | `Apache-2.0` | ParisarLekhan OCR (unused by VidCompressor) |
| `web-vitals` | `6.2.3` | `Apache-2.0` | Client Web Vitals reporting |

## Notable Transitive Production Licenses
- `tslib@2.9.1` / `2.8.1` / `1.14.1`: `0BSD`
- `caniuse-lite@1.0.30001828`: `CC-BY-4.0`
- `pako@1.0.11`: `(MIT AND Zlib)`
- `@img/sharp-*` (Next.js build/image optional native binaries, not shipped in static VidCompressor client bundle): `LGPL-3.0-or-later` / `Apache-2.0 AND LGPL-3.0-or-later`
- All remaining transitive production dependencies in `package-lock.json`: `MIT`, `ISC`, `BSD-2-Clause`, `BSD-3-Clause`, or `Apache-2.0`.

## Legal Review Items
1. **Mediabunny (`MPL-2.0`):** Weak file-level copyleft. VidCompressor imports `mediabunny` unmodified from npm; any future modifications made to `mediabunny` source files themselves must be shared under `MPL-2.0`. Keep `NOTICE` / attribution intact in distributed notices.
2. **Codec Patent Licensing (Requires Legal Sign-off):** VidCompressor delegates video/audio encoding and decoding to the user's browser via the W3C WebCodecs API (`H.264/AVC`, `AAC`, `VP9`, `Opus`, `HEVC` inspection). Browser-native WebCodecs execution does **not** automatically clear commercial patent obligations for H.264/AVC, HEVC/H.265, or AAC distribution depending on product scale/revenue; legal counsel should review whether MP4 (H.264/AAC) defaults require patent pool consideration compared to royalty-free WebM (VP9/Opus).
