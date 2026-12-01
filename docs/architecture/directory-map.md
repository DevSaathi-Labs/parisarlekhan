# Complete Directory and File Map

This document provides an exhaustive, evidence-based inventory of all source directories, files, exports, consumers, and maintenance statuses across the ParisarLekhan repository.

---

## 1. Directory Tree Overview

```text
parisarlekhan/
├── docs/                           # Architectural, beta, testing, and release documentation
│   ├── architecture/               # System architecture maps and manual change guides
│   └── beta/                       # Student testing templates, scripts, and measurement guides
├── public/                         # Pinned static assets and worker scripts
│   ├── favicon.svg                 # Application favicon
│   └── workers/
│       └── pdf.worker.min.mjs      # Pinned local PDF.js Web Worker (pdfjs-dist v4.10.38)
├── src/
│   ├── app/                        # Next.js App Router (pages, layouts, static route handlers)
│   │   ├── about/                  # About platform page
│   │   ├── contact/                # Contact & support page
│   │   ├── feedback/               # Beta feedback & issue reporting
│   │   ├── privacy/                # Privacy & local execution policy
│   │   ├── smart-assignment/       # Smart Assignment workflow hub
│   │   ├── terms/                  # Terms of service page
│   │   └── tools/                  # Tool directory and dynamic tool runner
│   │       └── [tool]/             # Statically exported dynamic tool page
│   ├── components/                 # React UI components
│   │   ├── common/                 # Reusable UI primitives and operational shells
│   │   ├── home/                   # Homepage visual elements (Moon visual & Starfield)
│   │   └── operations/             # Tool workspaces & Smart Assignment stage components
│   ├── config/                     # Static configuration registries and platform boundaries
│   ├── operations/                 # Pure client-side processing operations (pdf-lib, canvas)
│   │   └── office/                 # PDF-to-Office OpenXML generation modules (DOCX, PPTX, XLSX)
│   ├── types/                      # TypeScript JSDoc ambient definitions
│   └── utils/                      # Helper libraries (validation, concurrency, errors, logging)
├── tests/
│   └── unit/                       # Vitest unit and integration test suites (22 suites, 199 tests)
├── jsconfig.json                   # Path alias mappings (@/* -> ./src/*)
├── next.config.js                  # Next.js SSG export configuration
├── package.json                    # Project metadata, dependencies, and test scripts
└── vitest.config.js                # Vitest configuration and path alias resolution
```

---

## 2. Root Configuration & Build Files

| File Path | Responsibility | Important Exports | Main Consumers | Status |
| :--- | :--- | :--- | :--- | :--- |
| `package.json` | Dependency declarations, project scripts (`build`, `dev`, `test`, `lint`) | N/A | npm, CI runners, Vitest, Next.js CLI | **Active** |
| `package-lock.json` | Locked dependency tree and cryptographic hashes | N/A | npm | **Active** |
| `next.config.js` | Configures `output: 'export'`, React strict mode, and powered-by headers | CommonJS config object | Next.js build and dev servers | **Active** |
| `vitest.config.js` | Test environment (`node`), globals, and `@/*` alias resolution | `defineConfig` export | Vitest CLI runner | **Active** |
| `jsconfig.json` | Language service configuration, `@/*` path mapping, and TypeScript deprecation suppression | Compiler options | VS Code, Next.js type-checker | **Active** |
| `eslint.config.mjs` | ESLint configuration extending `next/core-web-vitals` | Config array | `npm run lint` | **Active** |

---

## 3. Application Routing (`src/app/`)

| File Path | Responsibility | Important Exports | Main Consumers | Status |
| :--- | :--- | :--- | :--- | :--- |
| `src/app/layout.jsx` | Root HTML structure, navigation header, footer, metadata, and CSS token inclusion | `RootLayout` (default), `metadata` | Next.js App Router | **Active** |
| `src/app/layout.module.css` | Styles for site header, nav links, active pills, footer, and brand typography | CSS class names | `layout.jsx` | **Active** |
| `src/app/globals.css` | Design tokens (`--color-primary`, `--color-bg-base`, typography, dark theme variables) | CSS custom properties | Global stylesheet imported in `layout.jsx` | **Active** |
| `src/app/page.jsx` | Homepage with hero section, Quick Tool launcher, feature highlights, and FAQ | `HomePage` (default) | Next.js router (`/`) | **Active** |
| `src/app/page.module.css` | Styles for homepage hero, tool launcher grid, feature cards, and FAQ accordion | CSS class names | `page.jsx` | **Active** |
| `src/app/not-found.jsx` | Custom 404 page for non-existent routes with back navigation | `NotFound` (default) | Next.js router | **Active** |
| `src/app/not-found.module.css` | Styling for 404 empty state | CSS class names | `not-found.jsx` | **Active** |
| `src/app/robots.js` | Static `robots.txt` generation | `robots` (default) | Next.js static export (`/robots.txt`) | **Active** |
| `src/app/sitemap.js` | Static `sitemap.xml` generation across all 24 tools and static pages | `sitemap` (default) | Next.js static export (`/sitemap.xml`) | **Active** |
| `src/app/static-page.module.css` | Shared editorial layout for informational pages (About, Privacy, Terms, Contact) | CSS class names | Static pages | **Active** |
| `src/app/about/page.jsx` | About page detailing browser-first architecture and engineering principles | `AboutPage` (default), `metadata` | Next.js router (`/about`) | **Active** |
| `src/app/contact/page.jsx` | Contact page with support email channels and beta feedback link | `ContactPage` (default), `metadata` | Next.js router (`/contact`) | **Active** |
| `src/app/feedback/page.jsx` | Beta feedback form page | `FeedbackPage` (default), `metadata` | Next.js router (`/feedback`) | **Active** |
| `src/app/privacy/page.jsx` | Privacy policy detailing local-only processing and zero cloud uploads | `PrivacyPage` (default), `metadata` | Next.js router (`/privacy`) | **Active** |
| `src/app/terms/page.jsx` | Terms of service and user responsibility regarding local documents | `TermsPage` (default), `metadata` | Next.js router (`/terms`) | **Active** |
| `src/app/smart-assignment/page.jsx` | Entry page for the 6-stage Smart Assignment workflow | `SmartAssignmentPage` (default) | Next.js router (`/smart-assignment`) | **Active** |
| `src/app/tools/page.jsx` | Tool Directory with search, category filtering, and count indicator | `ToolsDirectoryPage` (default) | Next.js router (`/tools`) | **Active** |
| `src/app/tools/tools.module.css` | Styles for directory filter pills, search input, and tool cards grid | CSS class names | `tools/page.jsx` | **Active** |
| `src/app/tools/[tool]/page.jsx` | Dynamic tool runner; maps 24 tool slugs to static HTML and mounts workspaces | `generateStaticParams`, `generateMetadata`, `ToolPage` | Next.js router (`/tools/[tool]`) | **Active** |

---

## 4. Components (`src/components/`)

### 4.1 Common Components (`src/components/common/`)

| File Path | Responsibility | Important Exports | Main Consumers | Status |
| :--- | :--- | :--- | :--- | :--- |
| `button.jsx` / `button.module.css` | Accessible button/anchor component with variants (`primary`, `secondary`, `outline`, `ghost`) | `Button` | Workspaces, tool shells, layouts | **Active** |
| `icon.jsx` | Local SVG icon renderer (shields, files, arrows, actions). Zero external icon fonts | `Icon` | Nav, tool cards, buttons, notices | **Active** |
| `status-badge.jsx` / `status-badge.module.css` | Status pill; renders "Under development" and "Unavailable". Suppresses badges for functional tools | `StatusBadge` | `ToolShell`, `ToolCard`, `ProtectPdfNotice` | **Active** |
| `status-alert.jsx` / `status-alert.module.css` | Dismissible operational message banner (`error`, `warning`, `info`, `success`) | `StatusAlert` | All workspaces, forms | **Active** |
| `tool-card.jsx` / `tool-card.module.css` | Interactive tool card displayed on homepage and directory | `ToolCard` | `src/app/page.jsx`, `src/app/tools/page.jsx` | **Active** |
| `tool-shell.jsx` / `tool-shell.module.css` | Outer frame for every tool: breadcrumbs, title, specifications footer, and unavailable banner | `ToolShell` | `src/app/tools/[tool]/page.jsx` | **Active** |
| `file-dropzone.jsx` / `file-dropzone.module.css` | Drag-and-drop file intake with client validation, format checking, and file list display | `FileDropzone`, `formatBytes` | Merge, split, organize, crop, resize | **Active** |
| `pdf-preview.jsx` / `pdf-preview.module.css` | Interactive PDF thumbnail strip and canvas preview with page navigation | `PdfPreview` | Rotate, split, crop, page numbers, watermark | **Active** |
| `feedback-form.jsx` / `feedback.module.css` | Structured bug and feedback report generator with mailto/clipboard export | `FeedbackForm` | `src/app/feedback/page.jsx` | **Active** |

### 4.2 Homepage Visuals (`src/components/home/`)

| File Path | Responsibility | Important Exports | Main Consumers | Status |
| :--- | :--- | :--- | :--- | :--- |
| `moon-visual.jsx` / `moon-visual.module.css` | Canvas-rendered moon visual reflecting real-time lunar illumination phases | `MoonVisual` | `src/app/page.jsx` hero section | **Active** |
| `moon-renderer.js` | Astronomical calculations and canvas drawing for moon craters and illumination | `drawMoonPhase`, `getMoonPhase` | `moon-visual.jsx` | **Active** |
| `starfield.jsx` / `starfield.module.css` | Lightweight CSS/canvas background starfield respecting `prefers-reduced-motion` | `Starfield` | `src/app/page.jsx` hero section | **Active** |

### 4.3 Workspaces (`src/components/operations/`)

| File Path | Responsibility | Important Exports | Main Consumers | Status |
| :--- | :--- | :--- | :--- | :--- |
| `result-panel.jsx` / `result-panel.module.css` | Universal download card showing output filename, byte size, page count, and download button | `ResultPanel` | All operational workspaces | **Active** |
| `merge-workspace.jsx` | Multi-file PDF merger with drag-and-drop reordering and file removal | `MergeWorkspace` | `tools/[tool]/page.jsx` | **Active** |
| `split-workspace.jsx` | Page range extractor and page remover with interactive selection | `SplitWorkspace` | `tools/[tool]/page.jsx` (split & extract) | **Active** |
| `organize-workspace.jsx` | Page thumbnail organizer with drag resequencing, rotation, deletion, and undo history | `OrganizeWorkspace` | `tools/[tool]/page.jsx` (organize & remove) | **Active** |
| `rotate-workspace.jsx` | 90°/180°/270° clockwise and counterclockwise page rotation with scope selection | `RotateWorkspace` | `tools/[tool]/page.jsx` | **Active** |
| `compress-workspace.jsx` | PDF optimizer with honest before-and-after size comparison and quality warning | `CompressWorkspace` | `tools/[tool]/page.jsx` | **Active** |
| `resize-workspace.jsx` | Page dimension resizer (A4, Letter) with aspect ratio fitting modes | `ResizeWorkspace` | `tools/[tool]/page.jsx` | **Active** |
| `crop-workspace.jsx` | Interactive canvas crop box selection with coordinate mapping to PDF CropBox | `CropWorkspace` | `tools/[tool]/page.jsx` | **Active** |
| `edit-workspace.jsx` | Overlay text annotations and image stamps with rotation, opacity, and positioning | `EditWorkspace` | `tools/[tool]/page.jsx` | **Active** |
| `page-numbers-workspace.jsx` | Sequential page number stamp with position grid, custom margins, offsets, and prefix/suffix | `PageNumbersWorkspace` | `tools/[tool]/page.jsx` | **Active** |
| `watermark-workspace.jsx` | Diagonal/horizontal text or image watermark with opacity and page range controls | `WatermarkWorkspace` | `tools/[tool]/page.jsx` | **Active** |
| `protect-pdf-notice.jsx` | Educational advisory explaining why client-side AES-256 PDF encryption is disabled | `ProtectPdfNotice` | `tools/[tool]/page.jsx` | **Active** |
| `images-to-pdf-workspace.jsx` | Converts JPG/PNG/WebP images to PDF with reordering, fit modes, and orientation | `ImagesToPdfWorkspace` | `tools/[tool]/page.jsx` (jpg-to-pdf) | **Active** |
| `pdf-to-images-workspace.jsx` | Renders PDF pages to high-resolution PNG or JPG image files or packaged ZIP archive | `PdfToImagesWorkspace` | `tools/[tool]/page.jsx` (pdf-to-jpg, png) | **Active** |
| `pdf-to-office-workspace.jsx` | Extracts text and tables into editable Word (DOCX), PowerPoint (PPTX), and Excel (XLSX) | `PdfToOfficeWorkspace` | `tools/[tool]/page.jsx` (office tools) | **Active** |
| `html-to-pdf-workspace.jsx` | Sandboxed iframe preview and HTML-to-vector PDF compilation | `HtmlToPdfWorkspace` | `tools/[tool]/page.jsx` | **Active** |
| `scan-workspace.jsx` | Camera document capture with B&W contrast enhancement and PDF compilation | `ScanWorkspace` | `tools/[tool]/page.jsx` | **Active** |
| `overlay-workspace.jsx` | Legacy overlay workspace | `OverlayWorkspace` | Superseded by `edit-workspace.jsx` | **Legacy** |

### 4.4 Smart Assignment Components (`src/components/operations/`)

| File Path | Responsibility | Important Exports | Main Consumers | Status |
| :--- | :--- | :--- | :--- | :--- |
| `smart-assignment-shell.jsx` | 6-stage step wizard orchestrator (Import, Organize, Details, Checks, Preview, Export) | `SmartAssignmentShell` | `src/app/smart-assignment/page.jsx` | **Active** |
| `smart-assignment-import.jsx` | Multi-file intake supporting mixed PDFs and photo images with batch limit enforcement | `SmartAssignmentImport` | `smart-assignment-shell.jsx` | **Active** |
| `smart-assignment-organize.jsx` | Unified page sorter across all imported files with page rotation and deletion | `SmartAssignmentOrganize` | `smart-assignment-shell.jsx` | **Active** |
| `smart-assignment-details.jsx` | Metadata form (Subject, Roll Number, Assignment Type, Date) | `SmartAssignmentDetails` | `smart-assignment-shell.jsx` | **Active** |
| `smart-assignment-checks.jsx` | Automated pre-submission validation (orientation, page count, file size, readability checklist) | `SmartAssignmentChecks` | `smart-assignment-shell.jsx` | **Active** |
| `smart-assignment-preview.jsx` | In-browser PDF embed viewer, submission summary, and final compilation trigger | `SmartAssignmentPreview` | `smart-assignment-shell.jsx` | **Active** |
| `smart-assignment-profiles.jsx` | Saved college profile modal (loads/saves submission rules in localStorage) | `SmartAssignmentProfiles` | `smart-assignment-shell.jsx` | **Active** |

---

## 5. Core Configuration & Operations (`src/config/`, `src/operations/`, `src/utils/`)

### 5.1 Configuration (`src/config/`)

| File Path | Responsibility | Important Exports | Main Consumers | Status |
| :--- | :--- | :--- | :--- | :--- |
| `tools.js` | Complete 24-tool registry, categories, slug routing, accepted types, and operational guidance | `TOOLS_REGISTRY`, `TOOL_CATEGORIES`, `getToolBySlug` | Navigation, directory, tool pages, tests | **Active** |
| `limits.js` | Platform boundaries: 50 MB max file, 100 MB batch, 300 pages, magic bytes definitions | `LIMITS`, `SUPPORTED_FORMATS` | Validators, concurrency guards, workspaces | **Active** |
| `site.js` | Brand metadata, canonical URLs, support email, and header navigation items | `SITE_CONFIG` | Layouts, static pages, footer | **Active** |

### 5.2 Processing Operations (`src/operations/`)

| File Path | Responsibility | Important Exports | Main Consumers | Status |
| :--- | :--- | :--- | :--- | :--- |
| `merge.js` | Merges multiple PDF ArrayBuffers into a single document preserving page dimensions | `mergePdfDocuments` | `merge-workspace.jsx`, tests | **Active** |
| `split.js` | Extracts page ranges or removes designated pages from a PDF | `splitPdfDocument`, `removePdfPages` | `split-workspace.jsx`, tests | **Active** |
| `organize.js` | Resequences and re-rotates pages according to a page order manifest | `reorganizePdfDocument` | `organize-workspace.jsx`, tests | **Active** |
| `rotate.js` | Rotates individual or all pages by 90°, 180°, or 270° | `rotatePdfPages` | `rotate-workspace.jsx`, tests | **Active** |
| `resize.js` | Rescales page boxes to A4 or US Letter dimensions with aspect containment | `resizePdfPages` | `resize-workspace.jsx`, Smart Assignment | **Active** |
| `crop.js` | Applies custom `CropBox` coordinates to PDF pages; maps preview canvas coordinates | `cropPdfPages`, `mapPreviewToPdfCoordinates` | `crop-workspace.jsx`, tests | **Active** |
| `compress.js` | Evaluates structural PDF stream compression and reports before/after byte savings | `compressPdfDocument` | `compress-workspace.jsx`, tests | **Active** |
| `overlays.js` | Stamps vector text, page numbers, and image watermarks onto PDF pages | `addPageNumbers`, `addTextOverlay`, `addImageOverlay` | Page numbers, watermark, edit workspaces | **Active** |
| `images-to-pdf.js` | Compiles image files into PDF pages with orientation and aspect fitting | `convertImagesToPdf`, `processImageForPdf` | `images-to-pdf-workspace.jsx`, Smart Assignment | **Active** |
| `pdf-to-images.js` | Renders PDF pages to Canvas 2D and encodes PNG or JPG image Blobs | `renderPageToImage`, `convertPdfToImages` | `pdf-to-images-workspace.jsx`, tests | **Active** |
| `pdf-to-office.js` | Top-level dispatcher for PDF to Word, PowerPoint, and Excel conversions | `parsePdfDocumentModel`, `convertPdfToWord`, `convertPdfToPowerPoint`, `convertPdfToExcel` | `pdf-to-office-workspace.jsx`, tests | **Active** |
| `html-to-pdf.js` | Sanitizes untrusted HTML, injects print CSS, and compiles vector PDF pages | `sanitizeHtml`, `wrapHtmlWithPrintStyles`, `convertHtmlToPdf` | `html-to-pdf-workspace.jsx`, tests | **Active** |
| `scanner.js` | Applies image enhancement filters (grayscale, high contrast, Otsu B&W thresholding) | `applyDocumentFilter`, `captureStreamFrame` | `scan-workspace.jsx`, tests | **Active** |
| `smart-assignment.js` | Assembles mixed PDF and photo pages, applies header/footers, and compiles final PDF | `compileAssignmentDocument`, `validateAssignmentFile` | `smart-assignment-shell.jsx`, tests | **Active** |
| `smart-assignment-health.js` | Evaluates submission health (page count, orientation, contrast, roll number completeness) | `evaluateAssignmentHealth` | `smart-assignment-checks.jsx`, tests | **Active** |
| `smart-assignment-profiles.js` | CRUD for college submission profiles in `localStorage` with in-memory fallback | `getProfiles`, `saveProfile`, `deleteProfile`, `isStorageAvailable` | `smart-assignment-profiles.jsx`, tests | **Active** |

### 5.3 Office OpenXML Modules (`src/operations/office/`)

| File Path | Responsibility | Important Exports | Main Consumers | Status |
| :--- | :--- | :--- | :--- | :--- |
| `pdf-layout-extractor.js` | Uses PDF.js to extract text items, positions, and group into semantic blocks/tables | `extractPageTextItems`, `reconstructSemanticBlocks` | `pdf-to-office.js` | **Active** |
| `docx-builder.js` | Generates valid Word `.docx` ZIP archives containing `word/document.xml` | `buildDocxPackage` | `pdf-to-office.js` | **Active** |
| `pptx-builder.js` | Generates valid PowerPoint `.pptx` slides with editable text shapes | `buildPptxPackage` | `pdf-to-office.js` | **Active** |
| `xlsx-builder.js` | Generates valid Excel `.xlsx` spreadsheets with detected rows and cells | `buildXlsxPackage` | `pdf-to-office.js` | **Active** |
| `xml-helpers.js` | XML string escaping and OpenXML boilerplate templates | `escapeXml`, `createContentTypesXml`, `createRelsXml` | OpenXML builders | **Active** |

### 5.4 Utilities (`src/utils/`)

| File Path | Responsibility | Important Exports | Main Consumers | Status |
| :--- | :--- | :--- | :--- | :--- |
| `file-validator.js` | Enforces size, extension, binary magic bytes, and PDF structure integrity | `validateInputFile`, `validateBatchQueue`, `inspectPdfStructure` | All workspaces, intake handlers | **Active** |
| `pdf-loader.js` | Dynamic importer for `pdfjs-dist` with pinned local worker (`/workers/pdf.worker.min.mjs`) | `getPdfjs` | PDF preview, PDF-to-images, Office extractor | **Active** |
| `concurrency-guard.js` | Tab-level concurrency lock ensuring maximum 1 active heavy document operation | `concurrencyGuard` | Workspaces, Smart Assignment | **Active** |
| `download-helper.js` | Sanitizes output filenames and triggers browser downloads with prompt URL revocation | `sanitizeFilename`, `triggerBlobDownload` | `ResultPanel`, Office workspaces | **Active** |
| `error-model.js` | Standardized `AppError` class with diagnostic codes and user-actionable messages | `AppError`, `ErrorCategory` | Operations, validators, workspaces | **Active** |
| `logger.js` | Development-only logger shielding user content, passwords, and filenames | `logger` | Operations, validators | **Active** |
| `page-selection.js` | Parses and validates comma-separated page ranges (e.g. `1, 3, 5-8`) | `parsePageSelection`, `formatPageRanges` | Split, rotate, watermark, page numbers | **Active** |
| `types/index.d.ts` | Ambient TypeScript JSDoc definitions for tools, errors, and profiles | Type definitions | IDE tooling and type-checker | **Active** |
