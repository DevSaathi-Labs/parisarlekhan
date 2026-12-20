# ParisarLekhan — GitHub CodeQL Security Remediation Report

**Status:** `PARTIALLY REMEDIATED` (All identified root causes are fixed and verified locally; live GitHub Actions CodeQL re-scan remains `NEEDS HUMAN` until this branch is pushed and scanned in CI.)  
**Branch:** `security/fix-codeql-findings` (branched from `vidcompressor-test`)  
**Repository:** `DevSaathi-Labs/parisarlekhan`  

---

## 1. Executive Summary

All CodeQL finding categories identified across the repository (78 open alerts on `main` across HTML sanitization, bad HTML filtering regexes, uncontrolled path expressions, filesystem TOCTOU race conditions, incomplete URL validation, and missing Web Worker `postMessage` origin/payload checks) have been remediated at their root causes without disabling CodeQL, weakening `security-extended` queries, or adding suppression directives.

Local verification (`tsc --noEmit`, 444/444 Vitest tests including new `tests/unit/codeql-remediation.test.js`, ESLint with 0 errors, Next.js static build 52/52 routes, SEO check, VidCompressor Playwright smoke test, and live Playwright Chrome XSS verification on `/tools/html-to-pdf`) passed after the final edit.

Because `gh` CLI is not installed/authenticated in this workspace and pushing to remote is withheld pending review, the final verdict is **`PARTIALLY REMEDIATED`** until GitHub Actions `CI — ParisarLekhan Reliability & Performance / SAST (CodeQL)` runs on a PR to `main` and confirms alert closure.

---

## 2. Remediation Summary by Category

### 2.1 HTML Sanitization, DOM Reinterpretation & CSS/URL Filtering (`src/operations/html-to-pdf.js`)
- **Root Cause:** Regex-based HTML/CSS filtering is vulnerable to incomplete multi-character sanitization (`<scr<script>ipt>`), malformed closing tags (`</script >`), unquoted/mixed-case event handlers, and obfuscated URL schemes (`java\tscript:`).
- **Fix:**
  - Installed `dompurify` (`0` npm audit vulnerabilities) and integrated `DOMPurify.sanitize` in browser runtime (`sanitizeWithDomPurify`) with explicit `ALLOWED_TAGS`, `ALLOWED_ATTR`, `ALLOW_DATA_ATTR: false`, `FORBID_TAGS`, `FORBID_ATTR`, and `uponSanitizeAttribute`/`uponSanitizeElement` hooks.
  - Preserved a zero-regex allowlist HTML tokenizer (`SAFE_HTML_TAG_SET`, `sanitizeStyleAttribute`, `sanitizeStyleBlockText`) for Node/Vitest environments where `window` is unavailable.
  - Upgraded `isSafeUrlValue()` to parse URLs with the WHATWG `new URL(cleaned, 'https://example.invalid')` parser, rejecting embedded credentials (`username`/`password`), `javascript:`, `vbscript:`, `file:`, and `data:text/html` while permitting safe relative paths, `#` fragments, `http:`/`https:`/`mailto:`/`tel:`, and explicit `data:image/{png,jpeg,jpg,webp,gif}` prefixes.
  - Replaced regex tag-stripping in `parseHtmlContentBlocks()` with `sanitizeHtml()` + a deterministic character scanner.

### 2.2 HTML Filtering Regexes in Offer Trust Fingerprinting
- **Files:** `src/lib/offers/trust.js`, `supabase/functions/_shared/offer-trust.ts`
- **Root Cause:** Regular expressions used to strip `<script>`, `<style>`, and HTML tags before computing offer copy fingerprints triggered CodeQL `js/bad-tag-filter`.
- **Fix:** Replaced regex stripping with a linear-time character scanner `stripHtmlToPlainText()` that skips `<script>`/`<style>` blocks and tags without regex backtracking or incomplete-tag pitfalls.

### 2.3 Uncontrolled Path Expressions & Filesystem TOCTOU Races
- **Shared Module:** `scripts/lib/safe-static-server.mjs`
- **Root Cause:** Local verification/benchmark/LHCI HTTP servers joined `req.url` directly into `fs.existsSync` / `fs.statSync` / `fs.createReadStream` calls, exposing path-expression and check-then-use (TOCTOU) patterns flagged by CodeQL.
- **Fix:**
  - Created `resolveContainedStaticPath()` and `createSafeStaticServer()` bound strictly to loopback `127.0.0.1`.
  - Rejects NUL bytes (`\0`), raw/encoded backslashes (`\`, `%5c`), malformed percent-encoding, `.` / `..` segments, and Windows drive prefixes.
  - Verifies canonical containment via `fs.realpathSync()` + `path.relative(realRoot, realAttempt)` so symlinks escaping the root are rejected.
  - Opens the resolved file once with `fs.promises.open(resolved.path, fs.constants.O_RDONLY)` and validates `fh.stat().isFile()` on the open descriptor before streaming/reading.
  - Migrated all local static servers and asset checks:
    - `scripts/verify-image-tools.mjs` (plus atomic `{ flag: 'wx' }` fixture creation)
    - `scripts/verify-office-tools.mjs`
    - `scripts/verify-compress.mjs`
    - `scripts/verify-acceptance.mjs`
    - `scripts/smoke-test.mjs`
    - `scripts/ci-regression.mjs`
    - `scripts/capture-baseline.mjs`
    - `scripts/benchmark.mjs`
    - `scripts/lhci-check.mjs`

### 2.4 Web Worker `postMessage` Origin & Payload Validation
- **Files:**
  - `src/workers/pdf-lib.worker.js`
  - `src/workers/pdfjs-office.worker.js`
  - `src/workers/scanner.worker.js`
  - `src/features/vidcompressor/workers/compression.worker.ts`
- **Root Cause:** `self.onmessage` handlers did not verify `event.origin` or strictly validate incoming message structure before dispatching operations.
- **Fix:**
  - Enforced `if (event.origin && event.origin !== self.location.origin) return;` in all four worker entry points.
  - Added strict message object, `id`/`operationId`, `op`/`type` allowlist (`Object.hasOwn(HANDLERS, op)` or `ALLOWED_SCAN_OPS`), and payload object checks.

---

## 3. Alert-to-Fix Mapping (78 Alerts)

| Alert Range / IDs | CodeQL Rule | Affected Location(s) | Remediation | Local Status |
|---|---|---|---|---|
| `#68–#71`, `#77` | DOM text reinterpreted as HTML / Incomplete multi-char sanitization / Bad HTML filtering regexp | `src/operations/html-to-pdf.js` | `DOMPurify` + zero-regex tokenizer + WHATWG `URL` parser | Fixed & Verified |
| `#65`, `#67` | Bad HTML filtering regexp | `src/lib/offers/trust.js`, `supabase/functions/_shared/offer-trust.ts` | Character-scanner `stripHtmlToPlainText()` | Fixed & Verified |
| `#66` | Bad HTML filtering regexp | `src/operations/html-to-pdf.js` | Zero-regex tokenizer + `DOMPurify` | Fixed & Verified |
| `#74–#76` (+ VidCompressor worker) | Missing origin verification in `postMessage` handler | `src/workers/scanner.worker.js`, `src/workers/pdfjs-office.worker.js`, `src/workers/pdf-lib.worker.js`, `src/features/vidcompressor/workers/compression.worker.ts` | `event.origin !== self.location.origin` check + strict `id`/`op`/payload validation | Fixed & Verified |
| `#1–#64`, `#72–#73`, `#78` | Uncontrolled data used in path expression / TOCTOU / script path & URL checks | `scripts/verify-image-tools.mjs`, `scripts/verify-office-tools.mjs`, `scripts/verify-compress.mjs`, `scripts/verify-acceptance.mjs`, `scripts/smoke-test.mjs`, `scripts/ci-regression.mjs`, `scripts/capture-baseline.mjs`, `scripts/benchmark.mjs`, `scripts/lhci-check.mjs` | Centralized `createSafeStaticServer` + `resolveContainedStaticPath` + `O_RDONLY` descriptor `fstat` | Fixed & Verified |

---

## 4. Verification Results (Executed After Final Edit)

| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | **PASSED** (`tsc --noEmit`, exit 0) |
| Unit & Integration Tests | `npm test` | **PASSED** (`59` test files, `444/444` tests passed, including `tests/unit/codeql-remediation.test.js`) |
| ESLint | `npm run lint` | **PASSED** (`0` errors, 9 pre-existing warnings) |
| Production Static Build | `npm run build` | **PASSED** (`52/52` static pages generated) |
| SEO Check | `npm run seo:check` | **PASSED** (`40` indexable + `4` noindex pages) |
| VidCompressor E2E Smoke | `npm run smoke:vidcompressor` | **PASSED** (`ok: true`, `12452` bytes output, 3 viewports) |
| HTML-to-PDF Chrome XSS Check | Playwright Chrome on `/tools/html-to-pdf` | **PASSED** (`sandbox="allow-same-origin allow-modals"`, `0` external requests, `0` dialogs, `0` page errors, `xssFlag: false`, `<script>` & `onerror` stripped) |

---

## 5. Remaining Actions (`NEEDS HUMAN`)

1. Review the diff on branch `security/fix-codeql-findings`.
2. Push `security/fix-codeql-findings` to GitHub and open a Pull Request targeting `main`.
3. Wait for the `CI — ParisarLekhan Reliability & Performance / SAST (CodeQL)` workflow to complete on the PR and confirm all open CodeQL alerts resolve to `Closed (Fixed)`.
