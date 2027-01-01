# DNG Converter — Capability Matrix & Accuracy Policy

> **Strict Accuracy Policy:** `convertonlinething` will **never** rename a JPEG, PNG, or TIFF to `.dng` or generate a fake DNG container. `image-convert-dng` remains **`coming-soon`** until verified RAW decoders and/or a genuine Adobe Digital Negative (DNG) writer are installed and tested offline.

## 1. Operation Breakdown & Current Status

| Operation | Description | Decoder / Writer Installed? | Status | Blocker |
| --- | --- | --- | --- | --- |
| **A. Camera RAW → JPEG / PNG / TIFF** | Demosaic CR2/CR3/NEF/ARW/ORF/RW2/RAF/PEF into standard raster images | **No** (delegates blocked in `apps/processor/imagemagick-policy.xml`; no `libraw`/`dcraw` in `Dockerfile`) | `coming-soon` | Requires verified `libraw`/`dcraw` binary + allowlisted ImageMagick policy or direct safe wrapper |
| **B. Camera RAW → genuine DNG** | Write standards-compliant Linear/RAW Digital Negative (TIFF/EP + DNG tags) | **No** (no genuine DNG writer installed) | `coming-soon` | Requires genuine DNG writer (e.g., Adobe DNG Converter / `dnglab` / verified `libdng`) verified by `dng_validate` or `exiftool` |
| **C. Existing DNG → JPEG / PNG / TIFF** | Decode valid DNG input to standard raster output | **Unverified** (TIFF-based DNG headers may not decode accurately without RAW/DNG delegate) | `coming-soon` | Must verify with real DNG fixtures and independent decoder before enabling |

## 2. Container & Security Requirements
- **ImageMagick policy (`apps/processor/imagemagick-policy.xml`):** Currently sets `<policy domain="delegate" rights="none" pattern="*"/>`. Keep this default deny-all rule; if a RAW decoder is added later, invoke it directly with argument arrays (never via shell interpolation or wildcard ImageMagick delegates).
- **Resource limits:** Enforce `IMAGE_RESOURCE_LIMITS` (`maxDimension`, `maxPixels`, `memoryLimit`, `timeLimitSeconds`) prior to demosaicing high-resolution 12–16-bit sensor files.
- **Source preservation:** Never modify uploaded RAW/DNG files; clean up originals and intermediates in `finally`.

## 3. Verification Gate Before Promoting Any Direction
1. Capture exact binary versions (`dcraw`/`libraw`/DNG writer) inside the processor Docker image.
2. Test real CR2/NEF/ARW/DNG fixtures across orientation, white balance, bit depth, and EXIF/IPTC/XMP metadata policy.
3. For Operation B (RAW → DNG), verify output structure independently with `exiftool` (confirming `DNGVersion` tag, CFA/linear photometric interpretation) and `dng_validate` where available.
4. Test unsupported camera models, corrupt RAW files, oversized inputs, and missing-writer errors.
