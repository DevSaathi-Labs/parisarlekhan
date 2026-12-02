# ParisarLekhan — Student Pilot Integration & Change Report

**Report Date**: December 1, 2026  
**Baseline Commit**: `cd4296029431adca5104f0658bf5c37fcc09106e`  
**Scope**: Integration & verification of Pilot Phase 1 changes across feedback routing, PDF-to-Word multi-column disclosure, `useCanvasCrop` extraction, 100 MiB JSZip archive budgeting, and excluded tool gating.

---

## 1. Files Modified & Created

### Feedback Flow
- [src/utils/feedback-helpers.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/utils/feedback-helpers.js) *(Created)* — HTTPS URL validator (`resolvePilotFeedbackUrl`), `mailto:` builder, UA device/browser helpers, and structured non-sensitive report formatter.
- [src/config/site.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/config/site.js) *(Modified)* — Added `NEXT_PUBLIC_PILOT_FEEDBACK_URL` and `NEXT_PUBLIC_SUPPORT_EMAIL` configuration points.
- [src/components/common/feedback-form.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/common/feedback-form.jsx) & [src/components/common/feedback.module.css](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/common/feedback.module.css) *(Modified)* — Replaced local fake-success submit flow with external Google Form opening + structured report builder + accessible validation + non-anonymous email fallback + mobile CSS (`min-height: 44px`).
- [src/app/contact/page.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/app/contact/page.jsx) *(Modified)* — Updated contact email link and explicit non-anonymous disclosure.
- [.env.example](file:///d:/OneDrive/Desktop/parisarlekhan/.env.example) & [docs/beta/feedback-setup.md](file:///d:/OneDrive/Desktop/parisarlekhan/docs/beta/feedback-setup.md) *(Created)* — Documented `NEXT_PUBLIC_PILOT_FEEDBACK_URL` (blank in `.env.example`) and Google Form checklist.
- [tests/unit/feedback-flow.test.js](file:///d:/OneDrive/Desktop/parisarlekhan/tests/unit/feedback-flow.test.js) *(Created)*

### PDF-to-Word Multi-Column Notice
- [src/components/operations/pdf-to-office-workspace.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/operations/pdf-to-office-workspace.jsx) *(Modified)* — Added informational `<StatusAlert type="info" />` visible before conversion exclusively for `targetFormat === 'word'`.
- [tests/unit/pdf-to-office.test.js](file:///d:/OneDrive/Desktop/parisarlekhan/tests/unit/pdf-to-office.test.js) *(Modified)*

### Canvas Crop Hook Extraction
- [src/hooks/use-canvas-crop.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/hooks/use-canvas-crop.js) *(Created)* — Extracted Pointer Events drag/selection state and explicit unit coordinate helpers (`clientPointToLogicalCssPoint`, `logicalCssPointToBackingPixels`, `normalizeSelectionRect`, `clampSelectionRect`, `scaleSelectionRect`).
- [src/components/operations/crop-workspace.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/operations/crop-workspace.jsx) *(Modified)* — Wired `useCanvasCrop` with HiDPI backing-store separation (`devicePixelRatio`), window resize tracking, and canvas/page cleanup. *(Note: `edit-workspace.jsx` was verified to use slider/thumbnail controls without a canvas and remains intentionally separate.)*
- [tests/unit/use-canvas-crop.test.js](file:///d:/OneDrive/Desktop/parisarlekhan/tests/unit/use-canvas-crop.test.js) *(Created)*

### JSZip 100 MiB Cumulative Budget
- [src/config/limits.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/config/limits.js) *(Modified)* — Added `MAX_ZIP_INPUT_BYTES = 100 * 1024 * 1024`.
- [src/utils/zip-budget.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/utils/zip-budget.js) *(Created)* — Isolated per-build cumulative accounting, payload byte measurement (`Blob`/TypedArray/`ArrayBuffer`/UTF-8 `TextEncoder`/Promise), pre-generation & post-generation size guards.
- Enforced across all 5 JSZip sites:
  1. [src/operations/pdf-to-images.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/operations/pdf-to-images.js) *(also forwards `AppError` cleanly and passes `Blob` without extra `ArrayBuffer` copy)*
  2. [src/operations/split.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/operations/split.js) (`splitIntoGroups`)
  3. [src/operations/office/docx-builder.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/operations/office/docx-builder.js)
  4. [src/operations/office/pptx-builder.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/operations/office/pptx-builder.js)
  5. [src/operations/office/xlsx-builder.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/operations/office/xlsx-builder.js)
- [tests/unit/zip-budget.test.js](file:///d:/OneDrive/Desktop/parisarlekhan/tests/unit/zip-budget.test.js) *(Created)*

### Pilot Phase 1 Disabled Tools (`Under development`)
- [src/config/tools.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/config/tools.js) *(Modified)* — Switched `word-to-pdf`, `powerpoint-to-pdf`, `excel-to-pdf`, and `protect-pdf` to `status: 'in-development'` with exact required pilot advisories.
- [src/components/common/status-badge.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/common/status-badge.jsx), [src/components/common/tool-card.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/common/tool-card.jsx), [src/components/common/tool-shell.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/common/tool-shell.jsx), [src/components/operations/protect-pdf-notice.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/operations/protect-pdf-notice.jsx), [src/app/about/page.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/app/about/page.jsx) *(Modified)* — Standardized `"Under development"` wording, removed `"Unavailable"` / `"Tool currently unavailable"` UI text, added screen-reader labels on disabled cards/regions.
- [tests/unit/registry-and-helpers.test.js](file:///d:/OneDrive/Desktop/parisarlekhan/tests/unit/registry-and-helpers.test.js), [tests/unit/complete-qa-release-verification.test.js](file:///d:/OneDrive/Desktop/parisarlekhan/tests/unit/complete-qa-release-verification.test.js) *(Modified)*
- [tests/unit/pilot-disabled-tools.test.js](file:///d:/OneDrive/Desktop/parisarlekhan/tests/unit/pilot-disabled-tools.test.js) *(Created)*

---

## 2. Actual Destination & UI Behavior Summary

- **Feedback Destination**: External Google Form `https://forms.gle/YDdbKAoACJeVnjWbA` (overridable via `NEXT_PUBLIC_PILOT_FEEDBACK_URL`). Non-anonymous direct email alternative: `feedback.devsaathilabs@gmail.com` (`Contact the team by email (not anonymous)`).
  - *Owner configuration still required externally on Google Forms*: verify file-upload questions are absent, required sign-in is OFF, automatic email collection is OFF, contact field is optional, and collection notice is visible.
- **PDF-to-Word Notice Location**: Rendered inside [src/components/operations/pdf-to-office-workspace.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/operations/pdf-to-office-workspace.jsx) only when `targetFormat === 'word'`. Confirmed present in `out/tools/pdf-to-word.html` and absent on all other exported tools.
- **Hook Extraction**: `useCanvasCrop` used solely by `crop-workspace.jsx`; `edit-workspace.jsx` remains slider-based and untouched.
- **Disabled Tools Behavior**: `word-to-pdf`, `powerpoint-to-pdf`, `excel-to-pdf`, and `protect-pdf` display `"Under development"` on directory cards, feedback dropdown, and `/tools/[slug]` pages with zero upload dropzones or processing triggers, while keeping routes and modules intact in the repo. All other 20 tools in `TOOLS_REGISTRY` plus `Smart Assignment` remain accessible.

---

## 3. Executed Checks & Coverage Distinction

### Passed Checks
- **ESLint (`npm run lint`)**: Passed (`No ESLint warnings or errors`).
- **Unit & Integration Test Suite (`npm test`)**: **26 test files passed (26), 250 tests passed (250), 0 failed**.
- **Static Export Production Build (`npm run build`)**: Passed (39/39 static routes compiled cleanly).
- **Static HTML Export Verification (`verify_export.js` & `Select-String`)**:
  - Verified navbar links (`/`, `/smart-assignment`, `/tools`, `/feedback`), footer `User Guide` (`/#how-it-works`), WebGL moon canvas (`webglCanvas`), 20 unique homepage tool cards, and 24 unique directory tool cards.
  - Verified zero UI occurrences of `Tool currently unavailable`, `underdevelopment`, `parisarlekhan.local`, or `<input type="file">` on `/feedback`.

### Failed Tests
- **0** failures in executed automated suites.

### Tests Not Run (No Browser Test Runner Installed)
- **Type checking**: Not configured (`package.json` has no `typecheck` script; project is JavaScript/JSX).
- **Live Interactive Browser E2E (Desktop/Mobile)**: Not executed because no browser automation runner (Playwright/Cypress) is installed in `package.json`. Real pointer dragging on touchscreens, WebGL moon animation frame rendering, and live popup/clipboard behavior should receive a quick manual smoke check on mobile and desktop browsers prior to broad student rollout.

---

## 4. Remaining Issues & Risk Level

- **Overall Risk Level**: **Low–Medium** (for Pilot Phase 1 within the 20 active tools + Smart Assignment scope).
- **Remaining Items**:
  1. Owner must verify the Google Form privacy settings on `https://forms.gle/YDdbKAoACJeVnjWbA` (no sign-in, no auto email collection, no file upload field).
  2. Perform one quick manual smoke test on mobile Safari/Chrome (live touch drag crop + Google Form link open + WebGL moon visual) since Vitest runs headless in Node.
