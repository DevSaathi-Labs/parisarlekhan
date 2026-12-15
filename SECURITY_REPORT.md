# Security Assessment Report — DevSaathi Labs / ParisarLekhan

## 1. Executive Summary
The application's core architecture is privacy-first: all PDF/document tools run 100% client-side with zero server file uploads, and Studo's backend enforces Postgres Row Level Security (RLS) and server-side JWT role verification (`admin_roles`) in Supabase Edge Functions. Several medium-severity gaps were found and patched in code (Edge Function SSRF IPv6/redirect bypasses, `submit-offer-report` IP-spoofing/salt fallback, Edge Function body-size limits, CSS interpolation allowlist, and log redaction). However, **this codebase cannot yet be declared fully verified or ready for unguarded production launch** because: (1) Edge Function fixes (`SEC-001`, `SEC-002`, `SEC-003`) are **`FIXED-UNVERIFIED`** locally (no Deno runtime), (2) two **`NEEDS-HUMAN`** controls remain open (Vercel Skew Protection/cache purge for 1-year cached 404s, and Supabase Auth MFA/password-breach/backup-restore settings), and (3) browser CSP console verification and OWASP ZAP scans were not run locally. **Condition to launch:** Push `main` (deploying `/sw.js` kill-switch + Edge Functions), verify Edge Functions in staging, and complete the `NEEDS-HUMAN` checklist below.

---

## 2. Scope & Method
- **Assessed:** Next.js `16.5.1` static export (`src/`), Supabase migrations (`supabase/migrations/`), Deno Edge Functions (`supabase/functions/`), build/CI config (`next.config.js`, `vercel.json`, `.github/workflows/ci.yml`), and local `127.0.0.1` HTTP static output (`out/`).
- **Tools Actually Run:**
  - `vitest` `5.1.2` (`npm test` — 45 files, 371 tests)
  - `eslint` `9.39.5` (`npm run lint`)
  - `npm audit` (npm `10.9.3`)
  - `npm sbom --sbom-format cyclonedx`
  - Node `fetch` / `http` local header, path-traversal, and load probes (`127.0.0.1`)
  - Git history & PowerShell `Select-String` secret/pattern scans
- **Not Installed / Not Run:** `gitleaks`, `trufflehog`, `semgrep`, `codeql`, `deno`, `k6`, `autocannon`, `trivy`, `checkov`, `zap-baseline.py` / `zaproxy` / `docker`, and headless Chromium/Edge in the Windows AppContainer sandbox (`TransactNamedPipe` error).

---

## 3. Findings Table

| ID | Title | Severity | Location | Status | Evidence Reference | Commit Hash |
| --- | --- | --- | --- | --- | --- | --- |
| SEC-001 | Incomplete SSRF IPv6/CGNAT/alternate-IP filtering in Edge Function `validateStrictHttpsUrl` | Medium | `supabase/functions/_shared/admin-auth.ts:97-166` | `FIXED-UNVERIFIED` | Code diff; Deno not installed locally | `11e7527` |
| SEC-002 | Redirect-following SSRF in `scheduled-recheck` (`redirect: 'follow'`) | Medium | `supabase/functions/scheduled-recheck/index.ts:39-78` | `FIXED-UNVERIFIED` | Code diff; Deno not installed locally | `107dda1` |
| SEC-003 | `submit-offer-report` rate-limit IP spoofing & hardcoded fallback salt | Medium | `supabase/functions/submit-offer-report/index.ts:25-93` | `FIXED-UNVERIFIED` | Code diff; Deno not installed locally | `590732a` |
| SEC-004 | Unvalidated CSS interpolation in `wrapHtmlWithPrintStyles` | Low | `src/operations/html-to-pdf.js:27-44` | `FIXED-VERIFIED` | Appendix A (`security-hardening.test.js`) | `45df576` |
| SEC-005 | `vercel.json` caches `/_next/static/*` `404` responses as `immutable` for 1 year | Medium | `vercel.json:26-30` | `NEEDS-HUMAN` | Live `curl -sI` (`Age: 137956` on 404) | — |
| SEC-006 | Public Supabase URL & publishable key defaults in frontend client | Info | `src/lib/supabase/client.js:39-41` | `NOT-APPLICABLE` | `git ls-files ".env*"` + RLS | — |
| SEC-007 | CSP `script-src 'unsafe-inline'` for static export inline scripts | Info | `vercel.json:21` | `OPEN` | `vercel.json:21` | — |
| SEC-008 | Browser Supabase Auth session stored in `localStorage` (`output: 'export'`) | Medium | `src/lib/supabase/client.js`, `next.config.js:3` | `OPEN` | `next.config.js:3` | — |
| SEC-009 | Supabase Auth managed controls (MFA, breached-password check, rate limits) | Medium | Supabase Cloud Auth Settings | `NEEDS-HUMAN` | External cloud config | — |

---

## 4. Evidence Appendix (Final Verification Outputs)

### A. Full Test Suite (`npm test`)
```text
Test Files  45 passed (45)
     Tests  371 passed (371)
  Start at  22:28:21
  Duration  7.66s
```
*(Includes `tests/unit/security-hardening.test.js` 7/7, `tests/unit/auth-security.test.js` 5/5, `tests/unit/backend-hardening.test.js` 4/4, `tests/unit/adversarial-security.test.js` 3/3, `tests/unit/chunk-error.test.js` 6/6.)*

### B. Dependency Audit (`npm audit`)
```text
found 0 vulnerabilities
```

### C. Secret Scan (`git ls-files ".env*"` and `src/` + `out/` Regex Scan)
```text
.env.example
D:\OneDrive\Desktop\parisarlekhan\out\workers\pdf.worker.4.10.38.min.mjs:21 (PDF.js PKCS constant string "PRIVATE KEY", not a secret)
D:\OneDrive\Desktop\parisarlekhan\out\workers\pdf.worker.min.mjs:21 (PDF.js PKCS constant string "PRIVATE KEY", not a secret)
```
Zero real secrets (`sb_secret_`, `RECHECK_CRON_SECRET`, `REPORT_HASH_SALT`, `AKIA...`, `AIza...`) in `src/`, `out/`, or git history.

### D. SEO & Build Gate (`npm run seo:check`)
```text
[seo:check] PASSED: 38 indexable pages + 4 noindex pages validated.
```

---

## 5. Checklist Compliance

| Domain | Status | Notes |
| --- | --- | --- |
| Secrets & Configuration | **Pass** (`NEEDS-HUMAN` for local `git config core.hooksPath .githooks`) | `validate-env.mjs`, `.gitignore`, `.env.example`, `.githooks/pre-commit`, CI `gitleaks` |
| Frontend Security & Headers | **Partial** (`SEC-007` `OPEN`, browser CSP `BLOCKED`) | `serializeJsonLd`, `sanitizeHtml`, `window.open` `noopener`, `vercel.json` headers |
| Backend / API Hardening | **Partial** (`FIXED-UNVERIFIED` in Deno) | `MAX_BODY_BYTES`, unknown-field rejection, SSRF IPv6/redirect checks, CORS allowlist |
| Auth & Authorization | **Partial** (`SEC-008` `OPEN`, `SEC-009` `NEEDS-HUMAN`) | `requireServerAdmin`, `is_active` check, 11-table RLS, `auth-security.test.js` |
| Data & Database | **Partial** (`NEEDS-HUMAN` for Supabase encryption/restore) | Parameterized PostgREST, public views, SHA-256 salted IP hash |
| Infrastructure & Availability | **Partial** (`NEEDS-HUMAN` for WAF/DNS/billing) | Localhost load test (`1176 RPS`, 0 errors), zip/memory/concurrency guards |
| CI/CD & Supply Chain | **Pass** (`NEEDS-HUMAN` for branch protection/MFA) | SHA-pinned actions, CodeQL SAST, CycloneDX SBOM, `npm audit`, `ROLLBACK.md` |
| Logging, Backups & IR | **Partial** (`NEEDS-HUMAN` for Sentry/restore test) | `redactSensitiveData`, `/.well-known/security.txt`, `INCIDENT_RESPONSE.md` |
| Adversarial Testing | **Partial** (`ZAP` `NOT VERIFIED`) | ReDoS, SVG-as-PNG, path traversal, source-map checks passed |
| Privacy & Compliance | **Partial** (`TODO: legal review` in legal pages) | Zero-upload PDF architecture, DPDP Act & GDPR duties in `INCIDENT_RESPONSE.md` |

---

## 6. What Could Not Be Verified
1. **Supabase Edge Functions (`SEC-001`, `SEC-002`, `SEC-003`, body-size limits):** `deno` is not installed locally (`NOT VERIFIED` at runtime).
2. **Live Supabase RLS & Auth Flows:** No staging Supabase instance was targeted (`NOT VERIFIED` live).
3. **Browser CSP Console & E2E Playwright Checks:** Headless Chromium/Edge launch fails inside the Windows AppContainer sandbox (`BLOCKED`).
4. **OWASP ZAP, Semgrep, Gitleaks, Trivy, k6:** Tools not installed locally (`NOT VERIFIED` locally; `gitleaks` and `CodeQL` configured in `.github/workflows/ci.yml`).
5. **Database Backup Restore:** No live database dump available locally (`NOT VERIFIED`).

---

## 7. `NEEDS-HUMAN` Action List (Prioritized)

| Priority | Owner | Action & Exact Steps |
| --- | --- | --- |
| 1 (P0) | Repo Owner / DevOps | **Deploy & Purge CDN (`SEC-005`):** Push `main`, enable **Skew Protection** in Vercel Project Settings, and purge Vercel's edge cache so cached `404`s and old `/tools` state clear (`public/sw.js` kill-switch will cure stuck browsers). |
| 2 (P0) | Backend / Supabase Admin | **Supabase Auth Hardening (`SEC-009`):** Enable **Leaked Password Protection**, set min password length >= 12, enforce **TOTP MFA** on all `admin_roles` users, and verify no demo accounts exist. |
| 3 (P1) | Backend / Supabase Admin | **Deploy & Test Edge Functions:** Deploy updated `admin-offers`, `submit-offer-report`, and `scheduled-recheck`, set `REPORT_HASH_SALT` and `RECHECK_CRON_SECRET`, and verify `413`/`400`/SSRF responses. |
| 4 (P1) | Infra / DNS Owner | **WAF, DNS & Billing:** Enable Vercel/Cloudflare WAF + rate-limits on `/offers/report` and `/admin/*`, enable Registrar Lock + DNSSEC + `SPF`/`DKIM`/`DMARC`, and set Vercel + Supabase spend caps. |
| 5 (P1) | Repo Admin | **GitHub Governance:** Enable Branch Protection on `main` (PR + 1 review + `verify` & `SAST (CodeQL)` checks), require signed commits, and enforce org 2FA. |
| 6 (P2) | Engineering | **Observability & Backups:** Configure Sentry with `beforeSend` PII scrubbing, set up alerts, and test a staging `pg_dump` restore (`INCIDENT_RESPONSE.md`). |
| 7 (P2) | Developer Workstation | **Local Pre-Commit Hook:** Run `git config core.hooksPath .githooks` locally. |

---

## 8. Residual Risk
- A determined attacker can still attempt **volumetric L7/L3 DDoS** against Vercel/Supabase endpoints until Cloudflare/Vercel WAF rate-limiting and spend caps are configured (`NEEDS-HUMAN`).
- If an XSS vulnerability were ever introduced, **`localStorage` admin tokens (`SEC-008`)** and **`'unsafe-inline'` CSP (`SEC-007`)** would increase impact compared to a server-rendered app with `HttpOnly` cookies and nonces.
- **`scheduled-recheck`** remains theoretically exposed to **DNS-rebinding SSRF** against pure `fetch()` without a socket-level IP-pinning egress proxy.

---

## 9. Changes That Could Affect Functionality (For Regression Testing)
- **Service Worker Kill-Switch (`public/sw.js`, `RuntimePerfBootstrap`):** Replaced Workbox offline precaching with active SW unregistration and cache clearing.
- **Chunk-Load Recovery (`chunk-error.js`, `error.jsx`, `global-error.jsx`, `tool-error-boundary.jsx`, `tool-workspace-loader.jsx`):** Added `retryImport(..., 3)` and 30s-guarded `window.location.reload()` on chunk failures.
- **SEO & Copy Cleanup:** Updated `SITE_URL` to `https://www.devsaathilabs.com`, updated `/tools` and `/offers` `<h1>` text, and trimmed filler copy/icons (`CLEANUP_REPORT.md`).
- **Edge Functions:** Added `MAX_BODY_BYTES` (`16KB`/`64KB`), unknown-key rejection in `submit-offer-report`, and `redirect: 'manual'` in `scheduled-recheck`.

---

## 10. Findings Statistics (Computed from `SECURITY_FINDINGS.md`)
- **Total Findings:** `9`
- **By Severity:** Critical: `0` | High: `0` | Medium: `6` (`SEC-001`, `SEC-002`, `SEC-003`, `SEC-005`, `SEC-008`, `SEC-009`) | Low: `1` (`SEC-004`) | Info: `2` (`SEC-006`, `SEC-007`)
- **By Status:** `FIXED-VERIFIED`: `1` (`SEC-004`) | `FIXED-UNVERIFIED`: `3` (`SEC-001`, `SEC-002`, `SEC-003`) | `OPEN`: `2` (`SEC-007`, `SEC-008`) | `NEEDS-HUMAN`: `2` (`SEC-005`, `SEC-009`) | `NOT-APPLICABLE`: `1` (`SEC-006`) | `BLOCKED`: `0`

---

## Where This Report Could Be Wrong
1. **Edge Functions & Live Postgres:** Because `deno` is not installed locally and no live Supabase instance was queried, Edge Function fixes (`SEC-001`–`SEC-003`, `413` body limits) and live RLS policies could behave differently in production than inferred from source code and mocked Vitest doubles.
2. **Browser Runtime & CSP:** Without a live headless Chromium run in this sandbox, subtle runtime CSP violations or third-party browser extension interactions could exist unnoticed.
3. **External Cloud State:** Vercel domain/cache settings, Supabase Auth configuration, and GitHub organization protections were not directly inspected via API and may already be partially configured or misconfigured.
