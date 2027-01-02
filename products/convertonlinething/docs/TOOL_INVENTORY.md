# Tool Inventory — `convertonlinething`

Reconciled against live `http://localhost:3000/tools` (**75 tools**) and `packages/tool-catalog/src/tools.ts` on **2026-12-31**.

## Excluded (Owned by ParisarLekhan)
All PDF management (`Merge/Split/Compress/Rotate/Resize/Crop/Edit/Organize PDF`, `Add Page Numbers`, `Add Watermark`, `Protect PDF`, `Extract/Remove Pages`) and PDF/document conversion (`JPG/PNG/Word/PPTX/Excel/HTML/Scan to PDF`, `PDF to JPG/PNG/Word/PPTX/Excel`, `PDF/PPTX to video`, `DOCX/HTML/TXT` converters) are excluded (`Reason: Owned by ParisarLekhan`). Zero appear on `/tools` or in search.

## Audio (26)
| ID | Name | Inputs → Outputs | Status | Route | Backend Pipeline | Priority |
| --- | --- | --- | --- | --- | --- | --- |
| `add-image-to-mp3` | Add Image to MP3 | MP3 + Image → MP3 / MP4 | `available` | `/tools/add-image-to-mp3` | `embed-cover-art.ts` / `create-music-video.ts` | P0 (done) |
| `audio-converter` | Audio Converter | Audio → 11 audio formats | `under-development` | `/tools/audio-converter` | `convert-media.ts` | P1 |
| `audio-extract-audio-from-video` | Video to Audio | Video → MP3/WAV/M4A/FLAC/OGG | `under-development` | `/tools/video-to-audio` | `extract-audio.ts` | P1 |
| `audio-add-transition` | Add transition | Audio → MP3 | `coming-soon` | — | Planned (`afade`) | P2 |
| `audio-audio-to-video` | Audio to video | Audio → MP4 | `coming-soon` | — | Planned (reuses `create-music-video.ts`) | P2 |
| `audio-change-speed` | Change speed | Audio → MP3 | `coming-soon` | — | Planned (`atempo`) | P2 |
| `audio-compress-audio` | Compress audio | Audio → MP3 | `coming-soon` | — | Planned (bitrate/VBR) | P2 |
| `audio-cut-audio` | Cut audio | Audio → MP3 | `coming-soon` | — | Planned (`-ss`/`-t`) | P2 |
| `audio-increase-volume` | Increase volume | Audio → MP3 | `coming-soon` | — | Planned (`volume` / `loudnorm`) | P2 |
| `audio-merge-audio` | Merge audio | Audio[] → MP3 | `coming-soon` | — | Planned (`concat`) | P3 |
| `audio-mix-audio` | Mix audio | Audio[] → MP3 | `coming-soon` | — | Planned (`amix`) | P3 |
| `audio-remove-audio-from-video` | Remove audio from video | Video → MP4 | `coming-soon` | — | Planned (`-an -c:v copy`) | P2 |
| `audio-remove-noise` | Remove noise | Audio → MP3/WAV | `coming-soon` | — | Planned (`afftdn`) | P3 |
| `audio-remove-silence` | Remove silence | Audio → MP3/WAV | `coming-soon` | — | Planned (`silenceremove`) | P3 |
| `audio-repair-m4a` | Repair M4A | M4A → M4A | `coming-soon` | — | Planned (remux) | P3 |
| `audio-convert-mp3..wma` (11) | `MP3/AIFF/ALAC/AMR/FLAC/M4A/M4R/OGG/OPUS/WAV/WMA Converter` | Audio → Target | `coming-soon` | — | Aliases to `convert-media.ts` | P2 |

## Video (28)
| ID | Name | Inputs → Outputs | Status | Route | Backend Pipeline | Priority |
| --- | --- | --- | --- | --- | --- | --- |
| `video-converter` | Video Converter | Video → 8 video formats | `under-development` | `/tools/video-converter` | `convert-media.ts` | P1 |
| `video-add-audio` | Add audio | Video + Audio → MP4 | `coming-soon` | — | Planned | P3 |
| `video-add-background` | Add background | Video → MP4 | `coming-soon` | — | Planned | P3 |
| `video-add-image` | Add image | Video + Image → MP4 | `coming-soon` | — | Planned | P3 |
| `video-add-text` | Add text | Video → MP4 | `coming-soon` | — | Planned (`drawtext`) | P3 |
| `video-add-transition` | Add transition | Video[] → MP4 | `coming-soon` | — | Planned (`xfade`) | P3 |
| `video-add-watermark` | Add watermark | Video + Image → MP4 | `coming-soon` | — | Planned (`overlay`) | P3 |
| `video-blur-video` | Blur video | Video → MP4 | `coming-soon` | — | Planned (`gblur`) | P2 |
| `video-brighten-video` | Brighten video | Video → MP4 | `coming-soon` | — | Planned (`eq=brightness`) | P2 |
| `video-change-speed` | Change speed | Video → MP4 | `coming-soon` | — | Planned (`setpts`/`atempo`) | P2 |
| `video-compress-video` | Compress video | Video → MP4 | `coming-soon` | — | Planned (`libx264` CRF) | P2 |
| `video-cut-video` | Cut video | Video → MP4 | `coming-soon` | — | Planned (`-ss`/`-t`) | P2 |
| `video-merge-video` | Merge video | Video[] → MP4 | `coming-soon` | — | Planned (`concat`) | P3 |
| `video-resize-video` | Resize video | Video → MP4 | `coming-soon` | — | Planned (`scale`) | P2 |
| `video-rotate-video` | Rotate video | Video → MP4 | `coming-soon` | — | Planned (`transpose`) | P2 |
| `video-stabilize-video` | Stabilize video | Video → MP4 | `coming-soon` | — | Planned (`vidstab`) | P4 |
| `video-increase-volume` | Increase volume | Video → MP4 | `coming-soon` | — | Planned (`volume`) | P2 |
| `video-split-screen` | Split screen | Video[] → MP4 | `coming-soon` | — | Planned (`hstack`/`vstack`) | P3 |
| `video-synchronize-audio-video` | Synchronize audio/video | Video → MP4 | `coming-soon` | — | Planned (`-itsoffset`) | P3 |
| `video-repair-mp4` | Repair MP4 | MP4 → MP4 | `coming-soon` | — | Planned (remux) | P3 |
| `video-convert-mp4..wmv` (8) | `MP4/3GP/AVI/FLV/MKV/MOV/WEBM/WMV Converter` | Video → Target | `coming-soon` | — | Aliases to `convert-media.ts` | P2 |

## Images (21 — standalone image files only, zero PDF)
| ID | Name | Inputs → Outputs | Status | Route | Backend Pipeline | Priority |
| --- | --- | --- | --- | --- | --- | --- |
| `image-blur-image` | Blur image | Image → PNG/JPG | `coming-soon` | — | Planned (ImageMagick) | P3 |
| `image-brighten-image` | Brighten image | Image → PNG/JPG | `coming-soon` | — | Planned (ImageMagick) | P3 |
| `image-change-gif-speed` | Change GIF speed | GIF → GIF | `coming-soon` | — | Planned (ImageMagick) | P3 |
| `image-change-background` | Change background | Image → PNG/JPG | `coming-soon` | — | Planned (ImageMagick) | P4 |
| `image-remove-background` | Remove background | Image → PNG/WEBP | `coming-soon` | — | Planned (needs ML/model eval) | P4 |
| `image-compress-image` | Compress image | Image → JPG/WEBP | `coming-soon` | — | Planned (ImageMagick) | P2 |
| `image-cut-image` | Cut image | Image → PNG/JPG | `coming-soon` | — | Planned (ImageMagick) | P2 |
| `image-extract-from-video` | Extract from video | Video → PNG/JPG | `coming-soon` | — | Planned (FFmpeg) | P2 |
| `image-gif-to-video` | GIF to video | GIF → MP4 | `coming-soon` | — | Planned (FFmpeg) | P3 |
| `image-image-to-video` | Image to video | Image → MP4 | `coming-soon` | — | Planned (FFmpeg) | P3 |
| `image-merge-images` | Merge images | Image[] → PNG/JPG | `coming-soon` | — | Planned (ImageMagick) | P3 |
| `image-resize-image` | Resize image | Image → PNG/JPG | `coming-soon` | — | Planned (ImageMagick) | P2 |
| `image-rotate-image` | Rotate image | Image → PNG/JPG | `coming-soon` | — | Planned (ImageMagick) | P2 |
| `image-watermark-image` | Watermark image | Image → PNG/JPG | `coming-soon` | — | Planned (ImageMagick) | P3 |
| `image-convert-jpg..webp` (7) | `JPG/BMP/DNG/GIF/PNG/TIFF/WEBP Converter` | Image → Target | `coming-soon` | — | Planned (ImageMagick) | P2 |
