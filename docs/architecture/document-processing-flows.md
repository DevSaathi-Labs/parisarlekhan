# ParisarLekhan — Document Processing Flows

**Audit Date**: November 29, 2026  
**Baseline Commit**: `cd4296029431adca5104f0658bf5c37fcc09106e`  

---

## 1. Universal 9-Step Processing Lifecycle

Every document operation across all 24 tools adheres to a standard 9-step execution lifecycle:

```
[1. File Selection] ─────────► [2. Multi-layer Validation] ──► [3. Engine Loading]
  (Dropzone / Input)              (Magic Bytes, Size, Caps)       (pdf-lib / PDF.js)
                                                                       │
[6. Output Generation] ◄───── [5. Options Applied] ◄────────── [4. Concurrency Lock]
  (Blob in RAM)                  (Rotation, Overlays, Margins)    (concurrencyGuard)
        │
        ▼
[7. Self-Verification] ──────► [8. Download Triggered] ──────► [9. Memory Cleanup]
  (PDFDocument.load/JSZip)        (URL.createObjectURL)           (revokeObjectURL, zero canvas)
```

---

## 2. Domain Processing Flows

### A. PDF to Office Conversion (Word, PowerPoint, Excel)
1. **Intake**: `pdf-to-office-workspace.jsx` receives user PDF.
2. **Locking**: Acquires `concurrencyGuard.acquire('pdf-to-' + targetFormat)`.
3. **Parsing**: Calls `parsePdfDocumentModel(file, { signal })`. PDF.js extracts text items with transformation matrices (`transform[4], transform[5]`).
4. **Scan Check**: If character count is 0, execution halts with `AppError.unsupported('Scanned documents require OCR.')`.
5. **Layout Extraction**: `pdf-layout-extractor.js` groups text into lines, identifies headings based on median font height, extracts bullet lists, and detects tabular coordinate alignments.
6. **OpenXML Packaging**:
   - `docx-builder.js` formats into `<w:p>`, `<w:tbl>`, and `<w:br w:type="page"/>`.
   - `pptx-builder.js` formats into 16:9 `<p:sld>` with DrawingML text boxes.
   - `xlsx-builder.js` formats into `<row>` and `<c t="n"><v>50000</v></c>`.
7. **Export**: `JSZip.generateAsync({ type: 'uint8array' })` produces the final OpenXML Blob.
8. **Download & Unlock**: `triggerBlobDownload` initiates download, revokes Object URL, and releases `concurrencyGuard`.

### B. PDF-to-PDF Operations (Merge, Split, Rotate, Organize, Crop, Resize)
1. Executed exclusively in-browser using `pdf-lib`.
2. Pages copied via `destDoc.copyPages(srcDoc, indices)`.
3. Vector geometry, embedded fonts, and vector paths remain intact without re-encoding or compression artifacts.
4. Output verified by re-parsing with `PDFDocument.load()` before passing to `ResultPanel`.

### C. HTML to PDF
1. Raw HTML passed through `sanitizeHtml()` in `src/operations/html-to-pdf.js`, stripping `<script>`, `<iframe>`, `<object>`, inline event handlers, and `javascript:` URIs.
2. Wrapped in HTML5 boilerplate with `@page { size: A4 portrait; margin: 15mm; }` Print CSS.
3. Live preview isolated in `<iframe sandbox="allow-same-origin allow-modals">` (omits `allow-scripts`).
4. Output compiled into a clean vector PDF via `pdf-lib`.
