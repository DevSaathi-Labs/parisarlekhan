# Route and Component Architecture

This document maps all user-facing URL routes, pages, and components in ParisarLekhan, documenting data ownership, delegation boundaries, and architectural findings.

---

## 1. Route and Page Map

All routes are statically generated at build time via Next.js (`output: 'export'`). There are no dynamic server requests, cookies, or backend session authentications.

| URL Pattern | Page Source File | Root Layout | Primary Components Mounted | Core Processing Modules | Auth / Protection | Functional Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `/` | `src/app/page.jsx` | `RootLayout` | `MoonVisual`, `Starfield`, `ToolCard`, `Button` | `src/config/tools.js` | None (Public) | **Functional** |
| `/tools` | `src/app/tools/page.jsx` | `RootLayout` | `ToolCard`, `Icon` | `TOOLS_REGISTRY`, `TOOL_CATEGORIES` | None (Public) | **Functional** |
| `/tools/[tool]` | `src/app/tools/[tool]/page.jsx` | `RootLayout` | `ToolShell` & Dynamic Workspace (see below) | `src/operations/*` | None (Public) | **Functional** (20 tools active, 4 unavailable) |
| `/smart-assignment` | `src/app/smart-assignment/page.jsx` | `RootLayout` | `SmartAssignmentShell`, `SmartAssignmentImport`, `SmartAssignmentOrganize`, `SmartAssignmentDetails`, `SmartAssignmentChecks`, `SmartAssignmentPreview` | `smart-assignment.js`, `smart-assignment-health.js`, `smart-assignment-profiles.js` | None (Public) | **Functional** |
| `/about` | `src/app/about/page.jsx` | `RootLayout` | Editorial static layout | `SITE_CONFIG` | None (Public) | **Functional** |
| `/privacy` | `src/app/privacy/page.jsx` | `RootLayout` | Editorial static layout | `SITE_CONFIG` | None (Public) | **Functional** |
| `/terms` | `src/app/terms/page.jsx` | `RootLayout` | Editorial static layout | `SITE_CONFIG` | None (Public) | **Functional** |
| `/contact` | `src/app/contact/page.jsx` | `RootLayout` | Editorial static layout | `SITE_CONFIG` | None (Public) | **Functional** |
| `/feedback` | `src/app/feedback/page.jsx` | `RootLayout` | `FeedbackForm`, `Button`, `Icon` | `src/config/site.js` | None (Public) | **Functional** |
| `/_not-found` | `src/app/not-found.jsx` | `RootLayout` | `Button`, `Icon` | N/A | None (Public) | **Functional** |
| `/robots.txt` | `src/app/robots.js` | None | N/A | Next.js Metadata Route | None (Public) | **Functional** |
| `/sitemap.xml` | `src/app/sitemap.js` | None | N/A | Next.js Metadata Route | None (Public) | **Functional** |

---

## 2. Dynamic Tool Route Map (`/tools/[tool]`)

The 24 tools registered in [`src/config/tools.js`](../../src/config/tools.js) resolve through [`src/app/tools/[tool]/page.jsx`](../../src/app/tools/[tool]/page.jsx):

| Slug (`[tool]`) | Workspace Component Mounted | Operational Engine | Availability Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `merge-pdf` | `MergeWorkspace` | `merge.js` (`pdf-lib`) | Available | Reorders and combines multiple PDFs |
| `split-pdf` | `SplitWorkspace` (mode: `extract`) | `split.js` (`pdf-lib`) | Available | Extracts ranges to standalone PDF |
| `organize-pdf` | `OrganizeWorkspace` | `organize.js` (`pdf-lib` + `pdf.js`) | Available | Drag-and-drop page organizer with undo |
| `rotate-pdf` | `RotateWorkspace` | `rotate.js` (`pdf-lib`) | Available | Rotates selected/all pages |
| `compress-pdf` | `CompressWorkspace` | `compress.js` (`pdf-lib`) | Available | Evaluates stream compression honestly |
| `resize-pdf` | `ResizeWorkspace` | `resize.js` (`pdf-lib`) | Available | A4 / US Letter scaling |
| `crop-pdf` | `CropWorkspace` | `crop.js` (`pdf-lib` CropBox) | Available | Visual canvas crop selection |
| `edit-pdf` | `EditWorkspace` | `overlays.js` (`pdf-lib`) | Available | Text annotations and image stamps |
| `add-page-numbers`| `PageNumbersWorkspace` | `overlays.js` (`pdf-lib`) | Available | Positioned vector page numbering |
| `add-watermark` | `WatermarkWorkspace` | `overlays.js` (`pdf-lib`) | Available | Text or image watermark stamping |
| `protect-pdf` | `ProtectPdfNotice` | N/A (Notice only) | Unavailable | Disabled; explains AES-256 limitation |
| `extract-pages` | `SplitWorkspace` (mode: `extract`) | `split.js` (`pdf-lib`) | Available | Shares workspace with `split-pdf` |
| `remove-pages` | `OrganizeWorkspace` | `organize.js` (`pdf-lib`) | Available | Shares workspace with `organize-pdf` |
| `jpg-to-pdf` | `ImagesToPdfWorkspace` | `images-to-pdf.js` (`pdf-lib`) | Available | Aspect fitting and page sizing |
| `word-to-pdf` | `ToolShell` (Unavailable notice) | Blocked | Unavailable | Truthful disclosure; no cloud conversion |
| `powerpoint-to-pdf`| `ToolShell` (Unavailable notice) | Blocked | Unavailable | Truthful disclosure; no cloud conversion |
| `excel-to-pdf` | `ToolShell` (Unavailable notice) | Blocked | Unavailable | Truthful disclosure; no cloud conversion |
| `html-to-pdf` | `HtmlToPdfWorkspace` | `html-to-pdf.js` (`pdf-lib`) | Available | Sandboxed preview & vector compiler |
| `scan-to-pdf` | `ScanWorkspace` | `scanner.js` + `images-to-pdf.js` | Available | Camera frame capture & B&W filters |
| `pdf-to-jpg` | `PdfToImagesWorkspace` (fmt: `jpeg`)| `pdf-to-images.js` (`pdf.js`) | Available | Encodes JPG / ZIP |
| `pdf-to-png` | `PdfToImagesWorkspace` (fmt: `png`) | `pdf-to-images.js` (`pdf.js`) | Available | Encodes lossless PNG / ZIP |
| `pdf-to-word` | `PdfToOfficeWorkspace` (target: `word`)| `pdf-to-office.js` (`jszip`) | Available | Generates genuine editable `.docx` |
| `pdf-to-powerpoint`| `PdfToOfficeWorkspace` (target: `powerpoint`)| `pdf-to-office.js` (`jszip`) | Available | Generates genuine editable `.pptx` |
| `pdf-to-excel` | `PdfToOfficeWorkspace` (target: `excel`)| `pdf-to-office.js` (`jszip`) | Available | Generates genuine editable `.xlsx` |

---

## 3. Component Architecture & Ownership

```mermaid
graph TD
    subgraph "Root Context & Chrome"
        Layout[src/app/layout.jsx]
        Nav[Global Nav Header]
        Footer[Global Footer]
        Layout --> Nav
        Layout --> Footer
    end

    subgraph "Tool Execution Pipeline"
        ToolPage[src/app/tools/[tool]/page.jsx]
        ToolShell[ToolShell]
        Workspace[Operational Workspace e.g. MergeWorkspace]
        
        ToolPage --> ToolShell
        ToolShell --> Workspace
        
        Workspace --> Dropzone[FileDropzone]
        Workspace --> Preview[PdfPreview / CanvasPreview]
        Workspace --> Controls[Tool Options & Sliders]
        Workspace --> Result[ResultPanel]
    end

    subgraph "Smart Assignment Workflow"
        SAShell[SmartAssignmentShell]
        S1[SmartAssignmentImport]
        S2[SmartAssignmentOrganize]
        S3[SmartAssignmentDetails]
        S4[SmartAssignmentChecks]
        S5[SmartAssignmentPreview]
        
        SAShell --> S1
        SAShell --> S2
        SAShell --> S3
        SAShell --> S4
        SAShell --> S5
    end
```

### 3.1 Layout and Navigation Components
- **`RootLayout` (`src/app/layout.jsx`)**:
  - *Owns*: Global HTML `<head>`, body layout, global CSS variables, responsive navigation header, active route pill indicators, and footer legal links.
  - *Delegates*: Page body rendering to App Router `{children}`.
- **`ToolShell` (`src/components/common/tool-shell.jsx`)**:
  - *Owns*: Tool header breadcrumb trail, title, description, issue reporting link (`/feedback?tool=...`), technical specifications footer, and unavailable status banner.
  - *Delegates*: Operational workspace rendering to `{children}` when `tool.status === 'available'`.
- **`ToolCard` (`src/components/common/tool-card.jsx`)**:
  - *Owns*: Entire clickable card linking to `/tools/[slug]`, rendering tool icon, title, description, and dynamic status badge. Streamlined without redundant footer action links or output labels.

### 3.2 File Intake & Selection Components
- **`FileDropzone` (`src/components/common/file-dropzone.jsx`)**:
  - *Owns*: Drag-and-drop event handling (`dragover`, `dragleave`, `drop`), file input trigger, keyboard accessibility (Enter/Space), and rejection alert box.
  - *Delegates*: Binary validation logic to `validateBatchQueue` in `src/utils/file-validator.js`; notifies parent via `onFilesChange(validFiles)`.

### 3.3 Preview and Rendering Components
- **`PdfPreview` (`src/components/common/pdf-preview.jsx`)**:
  - *Owns*: Dynamic rendering of multi-page PDF thumbnail strips, active page selection state, zoom controls, and badge overlays (e.g. "Orig P.1", "Exclude").
  - *Delegates*: PDF document loading to `getPdfjs()` (`src/utils/pdf-loader.js`) and canvas rendering to PDF.js page viewport APIs.
- **`ResultPanel` (`src/components/operations/result-panel.jsx`)**:
  - *Owns*: Operation completion card, output file details (name, formatted size, page count), download CTA button, and "Process Another Document" reset button.
  - *Delegates*: File saving to `triggerBlobDownload` in `src/utils/download-helper.js`.

### 3.4 Smart Assignment Workflow Hub
- **`SmartAssignmentShell` (`src/components/operations/smart-assignment-shell.jsx`)**:
  - *Owns*: Current step index (0 to 4), step progression rules, shared assignment session state (`sourceFiles`, `pageManifest`, `studentDetails`, `activeProfile`), and college profile dialog visibility.
  - *Delegates*: Step-specific UI and validation to sub-components (`Import`, `Organize`, `Details`, `Checks`, `Preview`).

---

## 4. Architectural Observations & Code Health Findings

### 4.1 Oversized Components
- **`src/components/operations/smart-assignment-shell.jsx` (590+ lines)**:
  Owns session manifest initialization, file conversion caching, profile synchronization, step validation, and export compilation. While functional, future maintainers should separate state management from layout.
- **`src/components/operations/scan-workspace.jsx` (460+ lines)**:
  Combines WebRTC `getUserMedia` stream management, live video playback, canvas capture, high-contrast image filtering, thumbnail queueing, and compilation.
- **`src/components/operations/crop-workspace.jsx` (420+ lines)**:
  Manages mouse drag selection, touch event translation, handle resizing, PDF.js canvas rendering, and coordinate transformation to PDF point space.

### 4.2 Shared vs. Duplicated UI
- **Shared Operation Pattern**:
  `split-pdf` and `extract-pages` cleanly share `SplitWorkspace`.
  `organize-pdf` and `remove-pages` cleanly share `OrganizeWorkspace`.
  `pdf-to-word`, `pdf-to-powerpoint`, and `pdf-to-excel` cleanly share `PdfToOfficeWorkspace`.
- **Legacy Components**:
  `src/components/operations/overlay-workspace.jsx` represents an earlier implementation of watermark/stamp placement that has been superseded by `edit-workspace.jsx` and `watermark-workspace.jsx`. It remains in the tree for backward compatibility but is no longer the primary editor.
