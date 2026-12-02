# ParisarLekhan — Repository Directory & Module Map

**Audit Date**: November 29, 2026  
**Baseline Commit**: `cd4296029431adca5104f0658bf5c37fcc09106e`  

---

## 1. Directory Tree & Module Responsibilities

```
parisarlekhan/
├── public/                     # Static assets served at domain root
│   ├── favicon.ico             # Compliant multi-res Windows ICO (16x16, 32x32, 48x48)
│   ├── favicon.png             # 32x32 PNG icon
│   ├── favicon.svg             # Scalable SVG brand icon
│   ├── logo.png                # 400x400 master brand logo
│   └── workers/                # Local web workers
│       └── pdf.worker.min.mjs  # Local PDF.js worker bundle (zero CDN dependencies)
│
├── src/
│   ├── app/                    # Next.js 15 App Router static routes
│   │   ├── layout.jsx          # Root layout with Metadata, Navbar, and Footer
│   │   ├── page.jsx            # Dark cinematic landing page with WebGL Moon visual
│   │   ├── globals.css         # Global design tokens and color variables
│   │   ├── about/              # About ParisarLekhan
│   │   ├── privacy/            # Privacy Policy & Zero-Upload guarantees
│   │   ├── feedback/           # Beta Feedback and bug report form
│   │   ├── smart-assignment/   # Smart Assignment guided student workspace
│   │   └── tools/              # Tools directory and dynamic dispatcher
│   │       ├── page.jsx        # Searchable directory with category tabs
│   │       └── [tool]/page.jsx # Universal tool page rendering ToolShell & Workspace
│   │
│   ├── components/
│   │   ├── common/             # Shared UI components
│   │   │   ├── navbar.jsx      # Desktop & mobile responsive header (4 approved routes)
│   │   │   ├── button.jsx      # Accessible button component
│   │   │   ├── icon.jsx        # SVG icons registry
│   │   │   ├── file-dropzone.jsx # File intake dropzone with drag-and-drop
│   │   │   ├── pdf-preview.jsx # Page thumbnail viewer with canvas rendering
│   │   │   ├── status-badge.jsx # Tool availability badges
│   │   │   └── tool-shell.jsx  # Universal tool container with guidance & issue reporting
│   │   │
│   │   ├── home/               # Homepage components
│   │   │   ├── moon-visual.jsx # WebGL raymarched procedural moon with axial rotation
│   │   │   └── starfield.jsx   # Subtle animated background starfield
│   │   │
│   │   └── operations/         # Tool workspace components
│   │       ├── merge-workspace.jsx
│   │       ├── split-workspace.jsx
│   │       ├── organize-workspace.jsx
│   │       ├── rotate-workspace.jsx
│   │       ├── crop-workspace.jsx
│   │       ├── edit-workspace.jsx
│   │       ├── scan-workspace.jsx
│   │       ├── html-to-pdf-workspace.jsx
│   │       ├── pdf-to-office-workspace.jsx # Word, PowerPoint, Excel conversions
│   │       └── smart-assignment-*.jsx      # Smart Assignment workflow steps
│   │
│   ├── config/
│   │   ├── site.js             # Site name, canonical URL, metadata
│   │   ├── limits.js           # File size bounds (50MB / 100MB) & page limits (300p)
│   │   └── tools.js            # Single source of truth for all 24 tools & statuses
│   │
│   ├── operations/             # Headless document processing engines (0 React dependencies)
│   │   ├── merge.js            # PDF merging via pdf-lib
│   │   ├── split.js            # Page extraction & deletion
│   │   ├── organize.js         # Page reordering & duplication
│   │   ├── rotate.js           # Page rotation dictionary adjustments
│   │   ├── crop.js             # Visual /CropBox adjustments
│   │   ├── resize.js           # Page scaling to A4/Letter
│   │   ├── compress.js         # Structural dictionary deflating
│   │   ├── overlays.js         # Text, image, page number, and watermark stamping
│   │   ├── images-to-pdf.js    # Image embedding with contain/fill/original fit
│   │   ├── pdf-to-images.js    # Canvas rendering at 150/300 DPI + JSZip export
│   │   ├── html-to-pdf.js      # Script sanitizing & vector PDF compilation
│   │   ├── scanner.js          # Camera capture & adaptive black-and-white thresholding
│   │   ├── pdf-to-office.js    # PDF to Word, PowerPoint, and Excel orchestration
│   │   └── office/             # Pure OpenXML builders (ISO/IEC 29500)
│   │       ├── docx-builder.js # WordprocessingML package builder
│   │       ├── pptx-builder.js # PresentationML package builder
│   │       ├── xlsx-builder.js # SpreadsheetML package builder
│   │       ├── pdf-layout-extractor.js # Semantic layout & coordinate extractor
│   │       └── xml-helpers.js  # Safe XML escaping & control character stripping
│   │
│   └── utils/                  # Core utilities
│       ├── file-validator.js   # Multi-layer input validation & magic bytes
│       ├── concurrency-guard.js# Single-job execution lock per tab
│       ├── download-helper.js  # Safe download trigger & Object URL revocation
│       ├── error-model.js      # AppError classification with diagnostic codes
│       ├── logger.js           # Non-sensitive console logging
│       ├── page-selection.js   # Page syntax parser ("1-3, 5")
│       └── pdf-loader.js       # Local PDF.js loader
│
├── tests/unit/                 # Vitest automated test suites (22 files, 200 tests)
└── docs/                       # Architecture, quality, and engineering documentation
```
