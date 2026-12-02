# ParisarLekhan — Technical Debt & Refactoring Roadmap

**Audit Date**: November 29, 2026  
**Baseline Commit**: `cd4296029431adca5104f0658bf5c37fcc09106e`  

---

## 1. Technical Debt Inventory

| ID | Category | Location | Debt Description | Severity | Impact | Remediation Plan |
| :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **DEBT-01** | Architecture | `src/components/operations/` | Fat workspace components (`crop-workspace.jsx`, `edit-workspace.jsx`) mix coordinate math with UI event handlers. | Medium | Harder to test coordinate mapping logic independently. | Extract `useCanvasCrop` and `useOverlayDrag` custom hooks. |
| **DEBT-02** | Reliability | `src/operations/images-to-pdf.js` | Sequential image processing loop lacks `AbortSignal` cancellation hook. | Low | Background processing continues if user navigates away before completion. | Wire `AbortSignal` into loop. |
| **DEBT-03** | Algorithmic | `src/operations/office/pdf-layout-extractor.js` | Reading order uses horizontal sorting within vertical tolerance bands ($4\text{ pt}$). | Medium | Two-column academic papers with narrow gutters can interleave lines. | Add column-boundary pre-segmentation algorithm. |
| **DEBT-04** | Security | `src/operations/office/` | OpenXML builders unpack/pack JSZip in memory without explicit cumulative uncompressed byte quotas. | Low | Edge-case archive size expansion risk on low-memory mobile devices. | Add 100 MB cumulative budget check to JSZip. |
| **DEBT-05** | UI Polish | `src/components/operations/` | Duplicate thumbnail grid styling across `organize-workspace.jsx` and `smart-assignment-preview.jsx`. | Low | Minor CSS duplication across workspaces. | Extract shared `ThumbnailGrid` presentational component. |

---

## 2. Refactoring Priority Matrix

```
  High Impact │                         [DEBT-01: Extract Hooks]
              │                         [DEBT-03: Column Gutter Layout]
              │
              │  [DEBT-02: AbortSignal]
              │  [DEBT-04: ZIP Quota]
   Low Impact │  [DEBT-05: CSS Polish]
              └────────────────────────────────────────────────────────
                 Low Effort                           High Effort
```

### Remediation Schedule
- **Phase 1 (Pre-Pilot)**: DEBT-01 (Hooks extraction) and DEBT-04 (ZIP byte budget).
- **Phase 2 (Post-Pilot v1.1)**: DEBT-03 (Advanced two-column reading order) and DEBT-05 (Shared thumbnail grid).
