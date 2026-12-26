# ParisarLekhan

ParisarLekhan is a fast, trustworthy, browser-first document utility platform designed for everyday PDF operations with guaranteed client-side privacy.

All document processing, rendering, and manipulation occur entirely within your local browser memory. Files are never uploaded to any remote server, cloud storage bucket, or third-party service.

---

## Key Features & Tool Status

| Tool | Category | Status | Capabilities & Notes |
| :--- | :--- | :---: | :--- |
| **Merge PDF** | Organize | **Available** | Combines multiple PDFs into a single file while preserving order, mixed dimensions, and page rotations. |
| **Split PDF** | Organize | **Available** | Extracts custom page ranges (e.g. `1-5, 8, 11-14`) or splits into fixed-interval batches. |
| **Organize PDF** | Organize | **Available** | Drag, resequence, reorder, and delete individual pages visually before saving. |
| **Rotate PDF** | Organize | **Available** | Rotates all or selected pages by 90°, 180°, or 270° clockwise with incremental angle preservation. |
| **Compress PDF** | Optimize | **Available** | Dual-mode optimization (safe structural stream optimization vs. opt-in rasterization for scanned docs) with strict before/after byte comparisons. |
| **Images to PDF** | Convert | **Available** | Bundles JPG, PNG, and WebP images into standard A4, Letter, or Fit-to-Page PDFs with aspect-ratio preservation. |
| **PDF to Images** | Convert | **Available** | Renders and extracts PDF pages as crisp PNG or JPEG images with ZIP batch download. |
| **Resize PDF** | Optimize | **Available** | Standardizes page dimensions to A4, A3, Letter, or Legal with Contain or Fill scaling modes while preserving vector text. |
| **Add Text & Image Overlay** | Edit | **Available** | Positions text or image stamps precisely on top of pages without modifying underlying vector text. |
| **Add Page Numbers** | Edit | **Available** | Inserts dynamic page numbers (`Page X of Y` or `X`) with position, font size, and margin controls. |
| **Add Watermark** | Edit | **Available** | Places diagonal or centered semi-transparent watermark text across designated pages. |
| **Protect PDF** | Security | **Unavailable** | Safely disabled pending an independently verified, browser-native ISO 32000-1 AES-256 implementation. |

---

## Core Architecture & Privacy Model

- **Zero Cloud Uploads**: The platform features zero server-side processing APIs. Your documents and filenames never traverse the network.
- **In-Memory Buffers**: Input files are loaded into browser RAM as read-only `ArrayBuffer` instances and immutable `File` objects.
- **Resource Management**: Object URLs are revoked immediately upon download via `URL.revokeObjectURL()` to prevent client memory leaks.
- **Defensive Limits**: Guarded by platform baselines configured in `src/config/limits.js`:
  - Maximum single file size: **50 MB**
  - Maximum batch queue size: **100 MB**
  - Maximum page count: **300 pages** per document
  - Maximum merge count: **20 files**
  - Tab concurrency guard: **1 heavy background job** per tab

---

## Technology Stack

- **Framework**: Next.js 15 (App Router, Static HTML Export)
- **UI Library**: React 19
- **PDF Engines**:
  - `pdf-lib` (Document structure, object serialization, vector overlays)
  - `pdfjs-dist` (Page rendering, raster extraction, thumbnail previews)
- **Local Worker**: Pinned local PDF.js worker served at `/workers/pdf.worker.min.mjs`
- **Testing**: Vitest 3 with synthetic multi-page document suites
- **Styling**: Semantic HTML and CSS Modules (zero heavy utility/CSS bloat)

---

## Getting Started & Development

### Prerequisites
- Node.js `v20.x` or `v22.x`
- npm `10.x`

### Installation
```bash
npm install
```

### Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) with your browser.

### Running Tests
```bash
# Run unit and integration test suites
npm test

# Run tests in watch mode
npm run test:watch
```

### Linting
```bash
npm run lint
```

### Production Build
```bash
npm run build
```
Generates 100% static pre-rendered pages in `out/` ready for static hosting on Vercel (`vercel.json` configures `cleanUrls`, cache headers, and CSP including `worker-src 'self' blob:` and `media-src 'self' blob:`).

---

## VidCompressor (DevSaathi Labs)

VidCompressor lives at `/vidcompressor` (`src/features/vidcompressor/`) and compresses MP4, MOV, WebM, and MKV videos locally using WebCodecs + Mediabunny inside a Dedicated Web Worker.

- **Typecheck & E2E smoke:**
  ```bash
  npm run typecheck
  npm run smoke:vidcompressor
  ```
- **Vercel Preview Deployment (human-operated):**
  ```bash
  vercel deploy
  ```
- **Browser limitations & debugging:** Requires a WebCodecs + Dedicated Worker capable browser over `HTTPS`/`localhost` (Firefox Android is unsupported; HDR/10-bit inputs are explicitly blocked; Desktop Chrome/Edge support up to `1 GiB` via `StreamTarget` direct-to-disk streaming when `showSaveFilePicker` is available, while other browsers use the `250 MiB` in-memory fallback). See [`docs/browser-support.md`](docs/browser-support.md), [`docs/compression-pipeline.md`](docs/compression-pipeline.md), [`docs/troubleshooting.md`](docs/troubleshooting.md), and [`docs/licenses.md`](docs/licenses.md).

---

## Deployment & Production Notes

For release guidelines, domain configuration, and post-deployment smoke verification steps, see [`docs/release-checklist.md`](docs/release-checklist.md).
For quality gate verification metrics and synthetic test corpus results, see [`docs/testing-report.md`](docs/testing-report.md).
For private beta issue triage, see [`docs/beta-feedback-log-template.md`](docs/beta-feedback-log-template.md).

---

## License

MIT License.
