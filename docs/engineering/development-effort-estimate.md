# ParisarLekhan — Engineering Effort & Timeline Estimate

**Audit Date**: November 29, 2026  
**Baseline Commit**: `cd4296029431adca5104f0658bf5c37fcc09106e`  

---

## 1. Estimation Principles & Boundaries

- **Historical Time**: Source code and commit history alone cannot reveal the actual calendar or focused hours spent historically. Commit timestamps indicate when code was committed, not research, architectural planning, design, and manual QA hours.
- **Forward-Looking Effort**: Can be realistically projected based on known remaining features, refactoring items, test expansions, and pilot preparation tasks.

---

## 2. Remaining Engineering Effort Breakdown

| Work Item | Estimated Hours | Person-Days (8h/day) | Assumptions | Confidence | Staffing |
| :--- | :---: | :---: | :--- | :---: | :--- |
| **Critical Bug Fixes** | **4 – 8 h** | 0.5 – 1.0 d | Zero critical blockers remaining; covers minor edge cases. | **High** | 1 Full-Stack Dev |
| **Conversion Correctness** | **16 – 28 h** | 2.0 – 3.5 d | Multi-column gutter detection; nested table row spans. | **Medium** | 1 Document Systems Dev |
| **Architecture & Refactoring** | **12 – 20 h** | 1.5 – 2.5 d | Extract `useCanvasCrop` & `useOverlayDrag`; wire `AbortSignal`. | **High** | 1 Senior React Dev |
| **Security & Privacy Hardening**| **4 – 8 h** | 0.5 – 1.0 d | Enforce 100 MB uncompressed budget in JSZip OpenXML builders. | **High** | 1 AppSec Engineer |
| **Automated Testing** | **10 – 16 h** | 1.0 – 2.0 d | Expand edge-case suites (rotated tables, complex Unicode). | **High** | 1 QA Automation Dev |
| **Browser & Mobile Testing** | **12 – 18 h** | 1.5 – 2.5 d | Physical Android Chrome & iOS Safari WebKit memory verification. | **Medium** | 1 Mobile QA Tester |
| **Documentation & Guides** | **8 – 14 h** | 1.0 – 1.5 d | In-app User Guide under navigation, troubleshooting docs. | **High** | 1 Tech Writer / Dev |
| **Student Pilot Preparation** | **12 – 20 h** | 1.5 – 2.5 d | Anonymous feedback intake setup, beta feedback log template. | **High** | 1 Product Engineer |

---

## 3. Overall Timeline Projections

| Scenario | Person-Hours | Person-Days | Full-Time (40h/wk) | Part-Time (20h/wk) | Scope Covered |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Optimistic** | **78 hours** | **~9.5 days** | **2.0 calendar weeks** | **3.9 calendar weeks** | Direct refactoring, core tests, basic pilot release. |
| **Realistic** | **108 hours** | **~13.5 days** | **2.7 calendar weeks** | **5.4 calendar weeks** | Full refactoring, layout extraction hardening, device tests. |
| **Conservative** | **132 hours** | **~16.5 days** | **3.3 calendar weeks** | **6.6 calendar weeks** | Buffer for edge-case PDFs, deep mobile memory tuning. |
