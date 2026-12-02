# ParisarLekhan — Tool Inventory & Status Audit

**Audit Date**: November 29, 2026  
**Baseline Commit**: `cd4296029431adca5104f0658bf5c37fcc09106e`  

---

## Complete 24-Tool Inventory & Capability Status

| Tool Name | Route Slug | Category | Input Format | Output Format | Status | Processing Engine | Client-Side Verification |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **Merge PDF** | `merge-pdf` | `pdf-tools` | `.pdf` | PDF | **Available** | `pdf-lib` | Verified in unit & integration tests |
| **Split PDF** | `split-pdf` | `pdf-tools` | `.pdf` | PDF | **Available** | `pdf-lib` | Verified in unit & integration tests |
| **Extract Pages** | `extract-pages` | `pdf-tools` | `.pdf` | PDF | **Available** | `pdf-lib` | Verified in unit & integration tests |
| **Organize PDF** | `organize-pdf` | `pdf-tools` | `.pdf` | PDF | **Available** | `pdf-lib` | Verified in unit & integration tests |
| **Remove Pages** | `remove-pages` | `pdf-tools` | `.pdf` | PDF | **Available** | `pdf-lib` | Verified in unit & integration tests |
| **Rotate PDF** | `rotate-pdf` | `pdf-tools` | `.pdf` | PDF | **Available** | `pdf-lib` | Verified in unit & integration tests |
| **Crop PDF** | `crop-pdf` | `pdf-tools` | `.pdf` | PDF | **Available** | `pdf-lib` | Verified with CropBox bounds |
| **Edit PDF** | `edit-pdf` | `pdf-tools` | `.pdf` | PDF | **Available** | `pdf-lib` | Vector overlay stamping verified |
| **Add Overlay** | `add-overlay` | `pdf-tools` | `.pdf` | PDF | **Available** | `pdf-lib` | Verified with coordinates |
| **Page Numbers** | `add-page-numbers` | `pdf-tools` | `.pdf` | PDF | **Available** | `pdf-lib` | Verified position patterns |
| **Watermark** | `add-watermark` | `pdf-tools` | `.pdf` | PDF | **Available** | `pdf-lib` | Verified angle & opacity |
| **Resize PDF** | `resize-pdf` | `pdf-tools` | `.pdf` | PDF | **Available** | `pdf-lib` | Verified A4/Letter containment |
| **Compress PDF** | `compress-pdf` | `pdf-tools` | `.pdf` | PDF | **Available** | `pdf-lib` | Structural deflating & honest sizing |
| **Protect PDF** | `protect-pdf` | `pdf-tools` | `.pdf` | PDF | **Unavailable** | Blocked | Honest advisory on AES-256 |
| **Scan to PDF** | `scan-to-pdf` | `convert-to-pdf` | Camera / JPG | PDF | **Available** | HTML5 Canvas + `pdf-lib` | Verified black-and-white thresholding |
| **Images to PDF**| `images-to-pdf` | `convert-to-pdf` | `.jpg`, `.png`, `.webp` | PDF | **Available** | `pdf-lib` | Verified multi-image embedding |
| **JPG to PDF** | `jpg-to-pdf` | `convert-to-pdf` | `.jpg`, `.jpeg` | PDF | **Available** | `pdf-lib` | Verified aspect fit modes |
| **HTML to PDF** | `html-to-pdf` | `convert-to-pdf` | `.html` | PDF | **Available** | Sandboxed + `pdf-lib` | XSS sanitized, Print CSS verified |
| **Word to PDF** | `word-to-pdf` | `convert-to-pdf` | `.docx` | PDF | **Unavailable** | Blocked | Honest advisory directing to Save As |
| **PPT to PDF** | `powerpoint-to-pdf` | `convert-to-pdf` | `.pptx` | PDF | **Unavailable** | Blocked | Honest advisory directing to Save As |
| **Excel to PDF** | `excel-to-pdf` | `convert-to-pdf` | `.xlsx` | PDF | **Unavailable** | Blocked | Honest advisory directing to Save As |
| **PDF to Images**| `pdf-to-images` | `convert-from-pdf` | `.pdf` | ZIP (JPG/PNG) | **Available** | PDF.js + JSZip | Verified 150/300 DPI canvas export |
| **PDF to JPG** | `pdf-to-jpg` | `convert-from-pdf` | `.pdf` | ZIP (JPEG) | **Available** | PDF.js + JSZip | Verified JPEG quality |
| **PDF to PNG** | `pdf-to-png` | `convert-from-pdf` | `.pdf` | ZIP (PNG) | **Available** | PDF.js + JSZip | Verified lossless PNG |
| **PDF to Word** | `pdf-to-word` | `convert-from-pdf` | `.pdf` | DOCX | **Available** | PDF.js + JSZip OpenXML | Verified genuine editable text & tables |
| **PDF to PPT** | `pdf-to-powerpoint`| `convert-from-pdf` | `.pdf` | PPTX | **Available** | PDF.js + JSZip OpenXML | Verified genuine editable 16:9 slides |
| **PDF to Excel** | `pdf-to-excel` | `convert-from-pdf` | `.pdf` | XLSX | **Available** | PDF.js + JSZip OpenXML | Verified genuine numeric `<c t="n">` cells |
