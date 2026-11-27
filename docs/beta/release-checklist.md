# Smart Assignment: Pre-Beta Release Checklist

This checklist must be signed off by the engineering and product team before volunteer student invitations are distributed.

---

## 1. Automated Verification Gates
- [x] **Vitest Unit & Integration Suites**: 17 suites, 132 tests passing (100% pass rate).
- [x] **Lint & Static Quality**: `npm run lint` passes with 0 errors and 0 warnings.
- [x] **Static Production Export**: `npm run build` generates clean static HTML for all 25 routes.
- [x] **Zero Regressions**: Existing 12 PDF utility tools verified functional with zero code breaks.

---

## 2. Privacy & Data Boundaries
- [x] **No Remote File Uploads**: Zero outbound network requests during document intake, processing, or export.
- [x] **Local Storage Hygiene**: Verified that `localStorage` stores only preferences (schema v1); no document text, binary buffers, or uploaded filenames are ever persisted.
- [x] **Sanitized Filenames**: Windows and POSIX illegal characters stripped with safe fallback names guaranteed.
- [x] **Debug Logging Scrubbed**: Log statements verified free of personal metadata or document contents.

---

## 3. Supported Formats & System Limits
- [x] **Allowed Formats**: `.pdf`, `.jpg`, `.jpeg`, `.png`, `.webp`.
- [x] **Per-File Size Ceiling**: $50\text{ MB}$ maximum.
- [x] **Per-Batch File Count**: $50$ files maximum.
- [x] **Per-Batch Total Size**: $100\text{ MB}$ maximum.
- [x] **Concurrency Guard**: Enforced 1 active heavy compiling operation per tab.

---

## 4. Operational & Rollback Plan
- **Staging / Distribution Strategy**:
  - Distribute via isolated preview environment or private beta deployment URL.
  - No public homepage banner or unsolicited student outreach until feedback is triaged.
- **Rollback Procedure**:
  - If a stop condition is triggered (e.g., page loss or mobile freeze), the beta environment can be paused immediately by reverting the deployment tag or toggling the feature flag.
  - Since all data is client-side in browser memory, no database migrations or server backups are affected.
- **Support & Emergency Contact Route**:
  - Dedicated private inbox / direct coordinator contact for volunteer queries.

---

## 5. Product Owner Sign-Off
- [ ] Product Owner reviewed beta materials.
- [ ] Volunteer student sample confirmed (15–20 participants).
- [ ] Approved for invitation distribution.
