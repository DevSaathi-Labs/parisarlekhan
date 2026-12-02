# ParisarLekhan — Security, Privacy & Data Architecture Review

**Review Date**: November 29, 2026  
**Auditor**: Principal Security & Document Architecture Lead  
**Scope**: Codebase data flows, network traffic, input sanitization, and student privacy guarantees.

---

## 1. Zero-Upload Architecture Verification

### A. Network Inspection & Endpoint Audit
A complete scan of the ParisarLekhan repository (`src/`, `public/`, `package.json`) confirms:
- **No File Upload Endpoints**: The application has zero API routes for file uploading (`no /api/upload`, `no /api/convert`, `no /api/process`).
- **Zero Third-Party Document SDKs**: No cloud processing APIs (e.g., Adobe PDF Services, Cloudmersive, iLovePDF API, AWS Textract) are imported or invoked.
- **Client-Side Lifecycle**:
  ```
  User Selects File (Input/Drag)
         │
         ▼
  HTML5 File / Blob Reader (Browser Memory Only)
         │
         ▼
  ArrayBuffer in RAM (Typed Arrays)
         │
         ▼
  Local Engine Processing (PDF.js / pdf-lib / JSZip)
         │
         ▼
  In-Memory Output Blob (URL.createObjectURL)
         │
         ▼
  Local Browser Download (Triggered directly to user disk)
  ```
- **Zero Remote Storage**: At no point during intake, preview, processing, or export are file bytes, filenames, student names, or document text transmitted across the network.

---

## 2. Telemetry, Analytics & Logging Verification

- **Logger Implementation (`src/utils/logger.js`)**:
  - The local `logger` outputs diagnostics strictly to the browser's developer console (`console.debug`, `console.info`, `console.warn`, `console.error`).
  - Filenames and document text are explicitly omitted from error payloads.
  - Logging is non-sensitive and strictly operational (e.g., page counts, byte sizes, operation names).
- **No Third-Party Trackers**:
  - No Google Analytics, Meta Pixel, Hotjar, FullStory, or remote tracking scripts are embedded in `src/app/layout.jsx` or any page.
  - The website executes with total tracking silence.

---

## 3. Input Hardening & Adversarial Protection

### A. Magic Bytes Inspection (`src/utils/file-validator.js`)
File extensions can be easily spoofed (e.g., an executable or script renamed to `.pdf`). ParisarLekhan enforces byte-level magic header inspection:
```javascript
// Validates standard PDF header signature
const header = new Uint8Array(arrayBuffer.slice(0, 5));
const isPdf = header[0] === 0x25 && // %
              header[1] === 0x50 && // P
              header[2] === 0x44 && // D
              header[3] === 0x46 && // F
              header[4] === 0x2D;   // -
```
If a file fails this check, it is rejected immediately before parsing, protecting the browser from buffer parsing exploits.

### B. Size Clamping & Memory Bounds
- `MAX_FILE_SIZE_BYTES` is enforced at **50 MB** (`52,428,800 bytes`).
- Files exceeding this threshold are rejected upfront with an actionable message, preventing runaway memory allocation that could crash the browser tab.

### C. HTML Sanitization in HTML-to-PDF (`src/operations/html-to-pdf.js`)
To prevent Cross-Site Scripting (XSS) and remote data exfiltration through HTML documents:
1. All input HTML is parsed via `DOMParser` in an unrendered sandbox document.
2. `<script>`, `<iframe>`, `<object>`, `<embed>`, `<link>`, and `<meta>` elements are recursively pruned.
3. All inline event attributes (`onload`, `onerror`, `onclick`, `onmouseover`) are stripped.
4. CSS `url(...)` declarations pointing to remote external domains are neutralized to prevent covert tracking beacons.

---

## 4. Memory Safety & Concurrency Guard

### A. Concurrency Guard (`src/utils/concurrency-guard.js`)
Operating on large multi-megabyte PDFs in multiple concurrent threads can trigger browser memory thrashing.
- `concurrencyGuard` implements an in-memory execution lock per tab.
- If a heavy operation (e.g. 50-page PDF merge or Smart Assignment export) is already active, any subsequent heavy job request is rejected with `AppError.concurrency(...)` until the active operation releases its lock.

### B. Memory Leak Prevention
- Every thumbnail canvas created during PDF preview rendering is explicitly cleared (`context.clearRect`) and unlinked.
- Object URLs generated for preview or download (`blob:http...`) are cleaned up via `URL.revokeObjectURL(url)` following download completion or component unmount.

---

## 5. Regulatory & Student Privacy Alignment

- **FERPA (Family Educational Rights and Privacy Act)**: Because no student education records, coursework, or grades ever leave the student's personal machine, ParisarLekhan poses zero FERPA compliance liability for participating educational institutions.
- **GDPR / DPDP Compliance**: Zero personal data collection, zero cookies, zero server logs, zero third-party sub-processors.
