# convertonlinething — Tool Roadmap

Only tools with verified, real server-side processing are marked `available`. All other entries in `@convertonlinething/tool-catalog` display an honest `coming-soon` or `under-development` status.

## Product Boundary (DevSaathi Labs Ecosystem)

- **ParisarLekhan** (`https://www.devsaathilabs.com/tools`) owns **PDF and document-focused workflows** (Merge/Split/Organize/Rotate/Compress/Resize/Crop/Edit/Watermark/Protect PDF, Extract/Remove Pages, Add Page Numbers, JPG/Word/PPTX/Excel/HTML/Scan to PDF, PDF to JPG/PNG/Word/PPTX/Excel).
- **`convertonlinething`** owns **audio, video, and standalone image transformation** (no PDF or office document conversion duplicates).

## Phase 1 — Initial Release (Available)

- **Add Image to MP3** (`/tools/add-image-to-mp3`)
  - Mode A: Embed cover art into MP3 (`ID3v2.3` `APIC` front cover + `ID3v1` text tags, audio stream copy).
  - Mode B: Render MP4 music video (`16:9`, `9:16`, `1:1`, image positioning, duration presets, background fill, zoom/pan/rotate/blur/pixelate/fade effects).

## Phase 2 — Audio Suite & Video Core

- **Implemented end-to-end (publicly `Coming soon` pending live FFmpeg/E2E verification):**
  - Audio Converter (`/tools/audio-converter`)
  - Video to Audio (`/tools/video-to-audio`)
  - Audio to video (`/tools/audio-to-video`)
  - Change speed (`/tools/change-speed`)
  - Compress audio (`/tools/compress-audio`)
  - Cut audio (`/tools/cut-audio`)
  - Increase volume (`/tools/increase-volume`)
  - Merge audio (`/tools/merge-audio`)
  - Mix audio (`/tools/mix-audio`)
  - Remove noise (`/tools/remove-noise`)
  - Repair M4A (`/tools/repair-m4a`)
- **Not yet implemented (`Coming soon`):** Add transition, Remove audio from video, Remove silence
- Audio format converters: MP3, AIFF, ALAC, AMR, FLAC, M4A, M4R, OGG, OPUS, WAV, WMA
- Video format converters: MP4, 3GP, AVI, FLV, MKV, MOV, WEBM, WMV
- Video tools: compress, cut/split, merge, resize, rotate, stabilize, add audio, add background, add image, add text, add transition, add watermark, blur, brighten, change speed, increase volume, split screen, sync audio/video, repair MP4

## Phase 3 — Standalone Images

- Standalone image converters (no PDF, no RAW/DNG): JPG, BMP, GIF, PNG, TIFF, WEBP
- Standalone image tools: blur, brighten, change GIF speed, change background, remove background, compress, cut/crop, extract from video, GIF to video, image to video, merge, resize, rotate, watermark

## Phase 4 — Unit Converters

- Area, length, speed, temperature, time, time zone, volume, weight
- **Currency converter** — planned live reference rates via **Frankfurter API v2** (`https://api.frankfurter.dev/v2/`). Rates must never be hardcoded and must display the provider's rate date clearly labeled as reference rates, not real-time trading prices.
