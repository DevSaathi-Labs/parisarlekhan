# ParisarLekhan — System Overview & Architecture

**Audit Date**: November 29, 2026  
**Baseline Commit**: `cd4296029431adca5104f0658bf5c37fcc09106e`  

---

## 1. High-Level System Architecture

ParisarLekhan is an authentically client-side, zero-upload document utility platform engineered to perform PDF editing, manipulation, organization, and Office conversions entirely in the user's browser.

```mermaid
flowchart TD
    User["Student User"] -->|Input Files| UI["React 19 User Interface (Next.js 15 Static Export)"]
    UI --> Validator["file-validator.js (Magic Bytes, Size Caps, Page Limits)"]
    Validator --> Concurrency["concurrency-guard.js (Single-Job Lock per Tab)"]
    Concurrency --> Engine["Core Processing Engines (Headless ES Modules)"]
    
    subgraph Engine["In-Browser Headless Processing (RAM Only)"]
        PDFLib["pdf-lib (Vector Stamping, Merging, Page Geometry)"]
        PDFJS["pdfjs-dist (Text Extraction, Canvas Rendering, Local Worker)"]
        JSZip["JSZip (OpenXML Package Generation: DOCX, PPTX, XLSX)"]
    end
    
    Engine --> OutputBlob["In-Memory Output Blob"]
    OutputBlob --> Download["download-helper.js (URL.createObjectURL + Revocation)"]
    Download --> Disk["Local Download (User File System)"]
```

---

## 2. Core Architectural Principles

1. **Zero Server File Uploads**: The application exports as 100% static HTML/JS/CSS (`output: 'export'`). There are zero server-side file upload endpoints (`src/app/api` does not exist), zero database writes, and zero external cloud processing SDKs.
2. **Defensive Input Validation**: Every file is treated as untrusted. File intake enforces byte-level magic header verification (`%PDF-`, PNG, JPEG, RIFF), 50 MB / 100 MB limits, and PDF.js structural inspection before files enter processing.
3. **Decoupled Business Logic**: Operations in `src/operations/` take raw `File` or `Blob` instances and return processed `Blob` objects. They contain zero React DOM dependencies, enabling headless automated testing in Node.js via Vitest (22 suites, 200 tests passing).
4. **Honest Architectural Boundaries**: Operations requiring cloud servers or massive 350 MB WASM engines (`word-to-pdf`, `powerpoint-to-pdf`, `excel-to-pdf`, `protect-pdf`) are truthfully marked unavailable with clear educational guidance rather than faked with screenshots.
