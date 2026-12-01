# ParisarLekhan Technical Architecture Map & Handover

## 1. Executive Summary

**ParisarLekhan** is a zero-server-upload, browser-native document utility and academic workflow web application. Built for students and privacy-conscious users, it provides 24 catalogued PDF tools, conversions, and a specialized **Smart Assignment** submission workflow (combining multi-source note photography, PDF pages, cover details, formatting checks, and export).

Every document parsing, rendering, reordering, transformation, and compilation step executes directly inside the user's browser memory (using standard HTML5 Typed Arrays, Canvas 2D, `pdf-lib`, `pdfjs-dist`, and `jszip`). **No document files, binary streams, extracted text, or user credentials are ever transmitted over the network or stored on any server.**

---

## 2. Technology Stack & Runtime Profile

| Dimension | Specification | Technical Verification & Evidence |
| :--- | :--- | :--- |
| **Framework** | Next.js 15.1.7 | [`package.json`](../../package.json#L15), React 19.0.0 |
| **Rendering Model** | Static Site Generation (SSG) / Static HTML Export | `output: 'export'` configured in [`next.config.js`](../../next.config.js#L3); 37 static HTML pages generated in `out/` |
| **Server Runtime** | **None** (Static web host only) | No Node.js runtime, API routes, or serverless functions exist in the repository |
| **Primary Language** | JavaScript (ES2022+ / JSX) | Configured with [`jsconfig.json`](../../jsconfig.json) path aliases (`@/*` mapping to `./src/*`) |
| **Document Engines** | `pdf-lib` (1.17.1), `pdfjs-dist` (4.10.38), `jszip` (3.10.2) | Client-side vector manipulation, canvas rasterization, and OpenXML ZIP compilation |
| **PDF Worker** | Pinned local worker (`/workers/pdf.worker.min.mjs`) | Stored in [`public/workers/`](../../public/workers/pdf.worker.min.mjs); configured in [`src/utils/pdf-loader.js`](../../src/utils/pdf-loader.js#L26). Zero CDN dependencies |
| **Styling** | Vanilla CSS Modules with Design Tokens | Defined in [`src/app/globals.css`](../../src/app/globals.css); scoped per component (`*.module.css`) |
| **Testing** | Vitest 3.2.7 | 22 test suites, 199 unit/integration tests running under Node.js test environment |

---

## 3. High-Level System Architecture

```mermaid
graph TD
    User([User Device & Browser]) -->|Loads Static Assets| CDN[Static Web Host / CDN]
    CDN -->|HTML / CSS / JS / Workers| User

    subgraph "Browser Runtime (100% Client-Side Sandbox)"
        App[Next.js App Router UI]
        Router[Dynamic Tool Dispatcher /tools/[tool]]
        SmartAssign[Smart Assignment Workflow Hub]
        
        Guard[Single-Job Concurrency Guard]
        Validator[Header & Magic-Byte Validator]
        
        App --> Router
        App --> SmartAssign
        Router --> Guard
        SmartAssign --> Guard
        
        Guard --> Validator
        
        subgraph "Client-Side Processing Engines"
            PDFLib[pdf-lib: Vector Composition & CropBox]
            PDFJS[pdfjs-dist: Layout Analysis & Rendering]
            Canvas[HTML5 Canvas: Image Filters & Overlays]
            JSZip[JSZip: Office OpenXML / ZIP Packaging]
        end
        
        Validator --> PDFLib
        Validator --> PDFJS
        Validator --> Canvas
        PDFJS --> JSZip
        
        BlobHelper[Download Helper: Blob URL Revocation]
        PDFLib --> BlobHelper
        JSZip --> BlobHelper
        Canvas --> BlobHelper
    end

    BlobHelper -->|Local Save| Disk([User Local Disk])
```

---

## 4. Major Subsystems

1. **Routing & Tool Dispatcher (`src/app/tools/[tool]/page.jsx`, `src/config/tools.js`)**:
   A declarative 24-tool registry. All routes are statically pre-rendered via `generateStaticParams()`. The unified dynamic page mounts the appropriate tool workspace wrapped in `ToolShell`. If a tool is unavailable or blocked (e.g. Word to PDF without cloud upload), `ToolShell` renders truthful educational limitations.

2. **File Intake & Validation Foundation (`src/utils/file-validator.js`, `src/config/limits.js`)**:
   Defensive binary inspection. Checks 0-byte files, file-count caps, batch memory limits (50 MB single, 100 MB combined batch), extension whitelists, and 4-byte binary magic byte headers (`%PDF-`, PNG `0x89504E47`, JPEG `0xFFD8FF`, WebP `RIFF`).

3. **Concurrency & Memory Guard (`src/utils/concurrency-guard.js`)**:
   Enforces a strict lock of **1 heavy document job per tab** to protect browser memory and prevent UI thread freezes on low-memory mobile devices.

4. **PDF Manipulation & Composition Subsystem (`src/operations/`)**:
   - Vector operations: Merge, split, organize, rotate, resize, crop, add page numbers, add watermarks, and extract pages via `pdf-lib`.
   - Structural compression honesty: Analyzes stream compression before and after; never rasterizes pages or claims fake byte savings.
   - Page selection parser (`src/utils/page-selection.js`): Parses comma-separated ranges (`1, 3, 5-8`) with 1-based indexing, range validation, and deduplication.

5. **Office Conversion Subsystem (`src/operations/pdf-to-office.js`, `src/operations/office/`)**:
   Genuine digital text and table reconstruction using PDF.js text coordinates and XML generation into valid OpenXML packages (`docx`, `pptx`, `xlsx`) using `jszip`. Detects image-only/scanned documents and provides explicit OCR limitations rather than creating fake screenshots.

6. **Image & Camera Processing (`src/operations/images-to-pdf.js`, `src/operations/scanner.js`)**:
   Converts multi-format images to PDF, supports aspect fitting (`contain`, `fill`, `original`), and captures camera photo streams via `navigator.mediaDevices.getUserMedia` with document enhancement filters (grayscale, high-contrast B&W).

7. **Smart Assignment Workflow Engine (`src/operations/smart-assignment.js`, `src/operations/smart-assignment-health.js`, `src/operations/smart-assignment-profiles.js`)**:
   A cohesive 6-stage student workflow: Import &rarr; Organize &rarr; Details &rarr; Formatting Checks &rarr; Live Preview &rarr; Export. Validates against college submission profiles stored in `localStorage`.

---

## 5. Execution Boundary: Client vs. Server

| Processing Stage | Where it Runs | Network Data Transfer |
| :--- | :--- | :--- |
| Initial Page Load | Static CDN / Host | Standard static HTML, CSS, JS chunks, and `/workers/pdf.worker.min.mjs` |
| File Selection & Drag-and-Drop | Client Browser Memory | **Zero bytes** (HTML5 File API read into Typed Arrays) |
| Binary Validation | Client Browser Memory | **Zero bytes** |
| PDF Parsing & Canvas Preview | Client Browser Worker | **Zero bytes** (Local Web Worker `/workers/pdf.worker.min.mjs`) |
| PDF Page Modification / Merge | Client Browser Memory | **Zero bytes** (`pdf-lib`) |
| Office OpenXML Generation | Client Browser Memory | **Zero bytes** (`jszip`) |
| Result Download | Client Browser Memory | **Zero bytes** (`URL.createObjectURL(blob)` immediately revoked) |

---

## 6. Current Architectural Limitations & Risks

1. **Large Document Memory Ceilings**:
   Heavy PDFs (>50 MB or >300 pages) can consume hundreds of megabytes when decompressed in browser RAM. Mobile devices running low-memory browsers may exhaust tab heap limits if users attempt huge batches.
2. **Scanned PDF Text Extraction (No Client OCR)**:
   The PDF-to-Office converters require digital text streams. Scanned raster documents cannot currently be converted into editable Word or Excel documents without a client-side OCR engine like Tesseract.js (which requires large language model weights).
3. **Office-to-PDF Conversion Is Blocked**:
   Converting Word (`.docx`), PowerPoint (`.pptx`), or Excel (`.xlsx`) into formatted PDF requires a complex document layout engine (such as LibreOffice or Microsoft Word). Because ParisarLekhan adheres strictly to zero server uploads, these 3 tools are truthfully marked "Unavailable" with educational notices.
4. **No Native AES-256 PDF Encryption**:
   Standard ISO 32000-1 AES-256 encryption is currently unavailable client-side in pure JavaScript without heavy or unverified binaries. The Protect PDF tool remains truthfully disabled.

---

## 7. Architecture Documentation Sitemap

- [Deliverable B: Complete Directory & File Map](./directory-map.md)
- [Deliverable C & D: Route and Component Architecture](./routes-and-components.md)
- [Deliverable E & F: Document Processing & Tool Capability Matrix](./document-processing.md)
- [Deliverable G: Data Flow, State Management & Mermaid Diagrams](./data-flow.md)
- [Deliverable H & I: Dependencies, Config, Security & Privacy](./dependencies-and-config.md)
- [Deliverable J: Test, Quality, Build & Deployment Architecture](./testing-and-deployment.md)
- [Deliverable K: Step-by-Step Manual Change Guide](./manual-change-guide.md)
- [Deliverable L: Technical Debt, Prioritised Issues & Recommendations](./technical-debt.md)
