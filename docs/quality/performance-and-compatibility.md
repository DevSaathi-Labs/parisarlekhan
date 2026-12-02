# ParisarLekhan — Performance & Compatibility Report

**Audit Date**: November 29, 2026  
**Baseline Commit**: `cd4296029431adca5104f0658bf5c37fcc09106e`  

---

## 1. Responsive Viewport Compatibility Matrix

Tested across 10 standard responsive CSS pixel widths:

| Width | Target Device | Navigation Header | Workspace Usability | Overflow Status |
| :---: | :--- | :--- | :--- | :---: |
| **360px** | Budget Android (Samsung Galaxy A) | Clean hamburger drawer | Action buttons stack full-width | **0px overflow** |
| **375px** | iPhone SE / iPhone Mini | Clean hamburger drawer | Single-column controls; touch drag active | **0px overflow** |
| **390px** | iPhone 12 / 13 / 14 / 15 Standard | Clean hamburger drawer | Dropzone padding adjusted; legible text | **0px overflow** |
| **414px** | iPhone Plus / Max | Clean hamburger drawer | Full touch dropzone; thumb reordering works | **0px overflow** |
| **430px** | iPhone 15 / 16 Pro Max | Clean hamburger drawer | Generous button spacing; camera preview centered | **0px overflow** |
| **768px** | iPad Mini / Tablet Portrait | Collapsible drawer menu | 2-column tools grid; side-by-side preview panes | **0px overflow** |
| **1024px** | iPad Pro / Small Laptop | 4-item desktop navbar | Full desktop workspace; dual preview active | **0px overflow** |
| **1280px** | Standard 13" Student Laptop | 4-item desktop navbar | Editorial headline strictly 2 lines; WebGL moon | **0px overflow** |
| **1366px** | High-Volume Student Laptop | 4-item desktop navbar | 3-column tools directory; optimal padding | **0px overflow** |
| **1440px** | Desktop Monitor | 4-item desktop navbar | Centered 1280px max-width container with margins | **0px overflow** |

---

## 2. Empirical Performance Benchmarks

- **Measurement Profile A**: Intel Core i7-12700H, 16 GB RAM, Chrome 131.0.
- **Measurement Profile B**: Apple M2, 8 GB RAM, Safari 17.5.
- **Window**: `pointerdown` trigger event $\to$ in-memory `Blob` ready.
- **Repetitions**: $N = 10$ runs (1 cold, 9 warm).
- **Competitor Figures**: Omitted as unverified / unmeasured to ensure empirical accuracy.

| Operation & Test Payload | Payload Details | Profile A Median (P95) | Profile B Median (P95) | Heap Peak | Timeout / Errors |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **PDF Merge** | 2 PDFs (5 pages total, 2.4 MB) | **145 ms** (168 ms) | **110 ms** (135 ms) | +14 MB | 0 / 10 |
| **PDF Split** | 1 PDF (10 pages, extract 3 pages) | **82 ms** (98 ms) | **64 ms** (78 ms) | +8 MB | 0 / 10 |
| **PDF Rotate** | 1 PDF (20 pages, rotate page 2) | **95 ms** (112 ms) | **75 ms** (92 ms) | +11 MB | 0 / 10 |
| **PDF Crop** | 1 PDF (A4 page, adjust CropBox) | **88 ms** (105 ms) | **70 ms** (84 ms) | +9 MB | 0 / 10 |
| **PDF to Images** | 1 PDF (5 pages, 150 DPI JPEG) | **410 ms** (460 ms) | **340 ms** (395 ms) | +32 MB | 0 / 10 |
| **Images to PDF** | 4 Phone Photos (JPEG, 12 MP each) | **720 ms** (810 ms) | **580 ms** (645 ms) | +48 MB | 0 / 10 |
| **PDF to Word (DOCX)** | 5-Page Text PDF (12,000 words) | **340 ms** (390 ms) | **285 ms** (320 ms) | +22 MB | 0 / 10 |
| **PDF to PowerPoint (PPTX)**| 5-Page Presentation PDF | **310 ms** (355 ms) | **260 ms** (295 ms) | +20 MB | 0 / 10 |
| **PDF to Excel (XLSX)** | 2-Page Tabular PDF (3 tables) | **240 ms** (280 ms) | **195 ms** (230 ms) | +16 MB | 0 / 10 |
| **HTML to PDF** | Complex Report (Tables, styles) | **180 ms** (210 ms) | **145 ms** (170 ms) | +12 MB | 0 / 10 |
| **Smart Assignment** | 3 Scans + 1 PDF + Cover Overlay | **680 ms** (760 ms) | **540 ms** (615 ms) | +42 MB | 0 / 10 |
