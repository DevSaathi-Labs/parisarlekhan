# ParisarLekhan — Security & Privacy Architecture Review

**Audit Date**: November 29, 2026  
**Baseline Commit**: `cd4296029431adca5104f0658bf5c37fcc09106e`  

---

## 1. Zero-Upload Architecture Audit

```
Outbound fetch() Calls:              0
XMLHttpRequest (XHR) Calls:          0
navigator.sendBeacon() Calls:        0
Server File Upload Routes:           0 (src/app/api does not exist)
Remote Cloud Storage Endpoints:      0
Third-Party Analytics Trackers:      0
Remote Font Requests:                0 (System native fonts only)
```

At no point during intake, preview rendering, manipulation, or download are document bytes, filenames, student personal info, or text transmitted across any network boundary.

---

## 2. Input Hardening & Memory Lifecycle

1. **Magic Bytes Inspection**: [src/utils/file-validator.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/utils/file-validator.js) inspects the first 8 bytes of all incoming files, validating genuine binary headers (`%PDF-`, PNG, JPEG, RIFF) before passing to memory buffers.
2. **Size & Page Boundaries**: Hard limit of **50 MB** per file (`MAX_FILE_SIZE_BYTES`), **100 MB** per batch (`MAX_TOTAL_BATCH_BYTES`), and **300 pages** per PDF (`MAX_PAGE_COUNT`).
3. **Password Protection Graceful Stop**: Encrypted PDFs are intercepted by PDF.js `onPassword` challenges and stopped with `ERR_PASSWORD_PROTECTED` without freezing the browser tab.
4. **HTML Sanitization & Isolation**: [src/operations/html-to-pdf.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/operations/html-to-pdf.js) strips `<script>`, `<iframe>`, `<object>`, inline event handlers, and `javascript:` URIs. Previews run in `<iframe sandbox="allow-same-origin allow-modals">` (omits `allow-scripts`).
5. **Memory Cleanup**: Generated Object URLs are revoked via `URL.revokeObjectURL(url)` following download triggers. Canvases are explicitly zeroed out (`width = 0; height = 0`).
6. **Single-Job Execution Lock**: `concurrencyGuard` limits active operations to 1 per tab, preventing double-click memory allocation thrashing.

---

## 3. Compliance & Educational Privacy Alignment

- **FERPA Compliance**: Zero coursework or student record leakage. Processing occurs entirely in local RAM on student devices.
- **GDPR / DPDP Compliance**: Zero personal data collection, zero cookies, zero server logs, zero third-party sub-processors.
