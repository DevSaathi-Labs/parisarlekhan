# VidCompressor — Legal & Licensing Review Checklist

> **Disclaimer:** This document summarizes technical dependency metadata from `package-lock.json` and is **not** formal legal advice or clearance. Owner/legal counsel sign-off is required before broad commercial distribution.

## Mediabunny & Media Dependency Inventory
- `mediabunny@1.66.8` — **License:** `MPL-2.0` (Direct dependency)
  - `node_modules/mediabunny` has `0` runtime transitive npm dependencies of its own (self-contained ES/CJS package with bundled `@types/dom-webcodecs` types).
- Full 128-package production inventory (`next@16.5.1` MIT, `react@19.3.1` MIT, `react-dom@19.3.1` MIT, `@fontsource-variable/inter@5.3.1` OFL-1.1, etc.) is recorded in `docs/licenses.md`.

## Legal Review Checklist (Unresolved — Requires Counsel Sign-Off)
- [ ] **MPL-2.0 Compliance (`mediabunny@1.66.8`):** Confirm `MPL-2.0` notice/attribution placement in shipped About/Legal notices; confirm no modified `mediabunny` files are distributed without source under `MPL-2.0`.
- [ ] **H.264 / AVC Patent Considerations:** Even though WebCodecs delegates encoding/decoding to the user's browser/OS, legal counsel must review whether offering MP4 (H.264/AVC) output creates commercial patent pool obligations (MPEG LA / Via LA).
- [ ] **AAC Audio Patent Considerations:** Review AAC output defaults for MP4 targets vs. royalty-free Opus/WebM.
- [ ] **HEVC / H.265 Considerations:** VidCompressor currently rejects HEVC unless browser-decodable and never encodes HEVC output; confirm acceptable risk posture.
- [ ] **Commercial Distribution Approval:** Formal written sign-off from DevSaathi Labs owner / legal counsel.
