# Technical Debt, Prioritised Issues, and Architectural Recommendations

This document prioritises technical debt, edge-case vulnerabilities, and architectural recommendations discovered during codebase inspection.

---

## 1. Prioritised Findings Matrix

| ID | Severity | Category | Finding | Primary Affected Module |
| :--- | :--- | :--- | :--- | :--- |
| **TD-01** | **High** | Performance / Memory | Multi-MB canvas rasterization can crash mobile Safari tabs | `src/components/operations/scan-workspace.jsx`, `pdf-preview.jsx` |
| **TD-02** | **High** | Architectural Coupling | Large stateful workspace components combine UI and business logic | `src/components/operations/smart-assignment-shell.jsx` |
| **TD-03** | **Medium** | Usability / Accuracy | PDF-to-Office text reconstruction depends on heuristic coordinate clustering | `src/operations/office/pdf-layout-extractor.js` |
| **TD-04** | **Medium** | Redundancy / Legacy | Superseeded legacy workspace remains in codebase (`overlay-workspace.jsx`) | `src/components/operations/overlay-workspace.jsx` |
| **TD-05** | **Medium** | Testing Boundaries | Vitest tests run exclusively in Node.js; no headless browser E2E tests | `tests/unit/` |
| **TD-06** | **Low** | Build Script | `npm run start` fails because `output: 'export'` generates static files | `package.json` (`scripts.start`) |
| **TD-07** | **Low** | Asset Redundancy | Unused CSS selectors in legacy stylesheets | `src/components/common/tool-shell.module.css` |

---

## 2. Detailed Findings and Recommendations

### TD-01: Mobile Browser Canvas Heap Limits (High Severity)
- **Evidence**:
  In [`src/components/operations/scan-workspace.jsx`](../../src/components/operations/scan-workspace.jsx) and [`src/components/common/pdf-preview.jsx`](../../src/components/common/pdf-preview.jsx), full-resolution uncompressed canvas backing stores are allocated for each rendered thumbnail and photo frame.
- **Impact**:
  Mobile Safari limits total canvas memory allocation to approximately 224 MB to 288 MB per tab. If a student captures or loads 15+ camera photos at 1080p, the browser tab may abruptly crash or reload.
- **Recommendation**:
  Downscale canvas thumbnail rendering to maximum 300px width for preview thumbnails, reserving high resolution only for final vector compilation.

---

### TD-02: Oversized Smart Assignment Shell Component (High Severity)
- **Evidence**:
  [`src/components/operations/smart-assignment-shell.jsx`](../../src/components/operations/smart-assignment-shell.jsx) contains 590+ lines of code managing step wizard progression, session storage synchronization, page manifests, profile modals, and compilation execution.
- **Impact**:
  High cognitive load and regression risk for future maintainers making changes to the assignment workflow.
- **Recommendation**:
  Extract workflow state management into a dedicated custom hook (`useSmartAssignmentSession.js`) and keep `smart-assignment-shell.jsx` purely focused on stage rendering and layout.

---

### TD-03: Heuristic Layout Extraction in Office Conversions (Medium Severity)
- **Evidence**:
  In [`src/operations/office/pdf-layout-extractor.js`](../../src/operations/office/pdf-layout-extractor.js), headings, paragraphs, and tables are detected by clustering text coordinates within a 12pt vertical threshold (`Math.abs(lastItem.y - item.y) <= 12`).
- **Impact**:
  Complex multi-column academic papers, nested tables, or PDFs with non-standard line spacing may occasionally produce merged paragraphs or fragmented table cells.
- **Recommendation**:
  Retain the honest layout notice currently displayed in `pdf-to-office-workspace.jsx`. In future phases, consider evaluating open-source layout analysis engines (such as PDFMiner-inspired heuristics).

---

### TD-04: Legacy Overlay Workspace (Medium Severity)
- **Evidence**:
  [`src/components/operations/overlay-workspace.jsx`](../../src/components/operations/overlay-workspace.jsx) (345 lines) was the original prototype for adding image stamps and overlays. It has been superseded by `edit-workspace.jsx` and `watermark-workspace.jsx`.
- **Impact**:
  Duplicate component code that could confuse future developers.
- **Recommendation**:
  Verify whether any external bookmarks reference `/tools/add-overlay`. If not, deprecate and remove `overlay-workspace.jsx` in the next major cleanup phase.

---

### TD-05: Lack of Real Browser E2E Test Automation (Medium Severity)
- **Evidence**:
  All 22 test suites run in Node.js via Vitest with JSDOM/Node primitives.
- **Impact**:
  WebRTC camera stream interaction (`getUserMedia`), mobile viewport touch events, and browser print triggers cannot be automatically validated in CI.
- **Recommendation**:
  Introduce a lightweight Playwright suite to run automated smoke tests across real Chromium, Firefox, and WebKit browser engines.

---

### TD-06: `npm run start` Fails on Static Export (Low Severity)
- **Evidence**:
  `next start` throws `Error: "next start" does not work with "output: export" configuration. Use "npx serve@latest out" instead.`
- **Impact**:
  Developers attempting `npm run start` after `npm run build` encounter an immediate CLI error.
- **Recommendation**:
  Update `package.json` script:
  ```json
  "start": "npx serve@latest out"
  ```
