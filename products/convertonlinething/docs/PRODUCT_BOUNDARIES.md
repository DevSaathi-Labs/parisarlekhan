# Product Boundaries — `convertonlinething` × ParisarLekhan

**Last checked:** 2026-12-31  
**Parent:** DevSaathi Labs  
**Source of truth for ParisarLekhan:** `https://www.devsaathilabs.com/tools`

---

## 1. Independent Product Ownership

| Product | Responsibility |
| --- | --- |
| **ParisarLekhan** | PDF management, PDF editing, document-to-PDF, and PDF-to-document workflows (in-browser document utility suite & smart assignment workspace). |
| **`convertonlinething`** | Audio, video, and standalone image transformation (native FFmpeg / FFprobe / ImageMagick 7 processing service). |

The two products share only the DevSaathi Labs parent brand identity. They maintain separate repositories, routes, APIs, deployments, and processing code. No ParisarLekhan code is imported into `convertonlinething`, and ParisarLekhan is never modified from this repository.

---

## 2. Live Catalogue Check Note

On 2026-12-31, a search against `devsaathilabs.com/tools` confirmed ParisarLekhan as DevSaathi Labs' in-browser PDF manipulation and document utility suite (edit, merge, split, and convert PDFs). Direct browser scraping of the full 24-item DOM was not run in this session, so the 24-tool exclusion baseline documented below is enforced strictly and will be reconciled if the published catalogue changes.

---

## 3. ParisarLekhan-Owned Tools (Excluded from `convertonlinething`)

Both published and under-development ParisarLekhan tools are excluded:

### PDF Management
- Merge PDF
- Split PDF
- Organize PDF
- Rotate PDF
- Compress PDF
- Resize PDF
- Crop PDF
- Edit PDF
- Add Page Numbers
- Add Watermark
- Protect PDF
- Extract Pages
- Remove Pages

### PDF & Document Conversion
- JPG to PDF (including JPEG/PNG inputs)
- Word to PDF
- PowerPoint to PDF
- Excel to PDF
- HTML to PDF
- Scan to PDF
- PDF to JPG
- PDF to PNG
- PDF to Word
- PDF to PowerPoint
- PDF to Excel

### Broader Exclusion Rule
`convertonlinething` must **not** list, route, accept, or expose:
- Any PDF editor, PDF manager, PDF compressor, or PDF page utility
- Any document-to-PDF or PDF-to-document conversion
- PDF as an input or output format in standalone image tools
- PDF-to-video or office-document conversion workflows (DOCX, PPTX, XLSX, HTML)
- Generic `document` or `ebook` categories in this release

---

## 4. `convertonlinething` Release Scope (Audio, Video, Images)

Visible categories for this release are strictly:
1. **Audio** (`Add Image to MP3` active; `Video to Audio`, format converters, trim/split/merge/compress/mix/volume/speed/noise/silence planned)
2. **Video** (format converters, compress, cut/split, merge, resize, rotate, sync A/V, effects, overlays planned)
3. **Images** (standalone image formats only: `JPG`, `BMP`, `DNG`, `GIF`, `PNG`, `TIFF`, `WEBP` — never PDF)

### Similar Verbs, Distinct File Types (Retained)
- Merge audio / Merge video → `convertonlinething` (Merge PDF → ParisarLekhan)
- Split/Cut audio / Split/Cut video → `convertonlinething` (Split PDF → ParisarLekhan)
- Compress audio / Compress video → `convertonlinething` (Compress PDF → ParisarLekhan)
- Rotate/Resize/Crop standalone images → `convertonlinething` (Rotate/Resize/Crop PDF → ParisarLekhan)

Future non-overlapping ebook or unit converter tools (e.g., currency via Frankfurter API v2) may be evaluated separately after the core media product is stable.
