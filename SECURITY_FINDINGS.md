# Security Findings Register — DevSaathi Labs / ParisarLekhan

## Summary

| ID | Title | Severity | Location | Status | Fix Commit |
| --- | --- | --- | --- | --- | --- |
| SEC-001 | Incomplete SSRF hostname/IP filtering in Edge Function `validateStrictHttpsUrl` | Medium | `supabase/functions/_shared/admin-auth.ts:97-166` | FIXED-UNVERIFIED | `11e7527` |
| SEC-002 | Redirect-following SSRF in `scheduled-recheck` (`redirect: 'follow'`) | Medium | `supabase/functions/scheduled-recheck/index.ts:39-78` | FIXED-UNVERIFIED | `107dda1` |
| SEC-003 | `submit-offer-report` rate-limit IP spoofable via leftmost `X-Forwarded-For` and hardcoded fallback salt | Medium | `supabase/functions/submit-offer-report/index.ts:25-93` | FIXED-UNVERIFIED | `590732a` |
| SEC-004 | Unvalidated CSS interpolation in `wrapHtmlWithPrintStyles` | Low | `src/operations/html-to-pdf.js:27-44` | FIXED-VERIFIED | `45df576` |
| SEC-005 | `vercel.json` caches `/_next/static/*` `404` responses as `immutable` for 1 year | Medium | `vercel.json:26-30` | NEEDS-HUMAN | — |
| SEC-006 | Public Supabase URL & publishable key defaults in frontend client | Info | `src/lib/supabase/client.js:39-41` | NOT-APPLICABLE | — |
| SEC-007 | CSP `script-src 'unsafe-inline'` for Next.js static export inline scripts | Info | `vercel.json:21` | OPEN | — |

---

## Detailed Findings

### SEC-001: Incomplete SSRF hostname/IP filtering in Edge Function `validateStrictHttpsUrl`
- **Severity:** Medium
- **Location:** `supabase/functions/_shared/admin-auth.ts:97-120`
- **Description:** `validateStrictHttpsUrl` checks IPv4 private prefixes (`127.`, `10.`, `192.168.`, `169.254.`, `172.16-31.`) and `.local`/`.internal`, but omits IPv6 loopback/ULA/link-local (`::1`, `fc00::/7`, `fe80::/10`, `::ffff:127.*`, `::ffff:169.254.*`), `100.64.0.0/10` (CGNAT), `0.0.0.0`, `.localhost`, and integer/hex IP encodings that `src/utils/url-safety.js` already blocks.
- **Impact:** An authenticated admin/reviewer or compromised record could pass a URL such as `https://[::ffff:169.254.169.254]/` to `scheduled-recheck`.
- **Status:** FIXED-UNVERIFIED (Deno runtime not installed locally to execute Edge Function unit tests)
- **Evidence:** Updated `isPrivateOrReservedHost` in `supabase/functions/_shared/admin-auth.ts:97-148`.
- **Fix Commit:** `11e7527`

### SEC-002: Redirect-following SSRF in `scheduled-recheck`
- **Severity:** Medium
- **Location:** `supabase/functions/scheduled-recheck/index.ts:47-50`
- **Description:** `probeUrlConservatively` calls `fetch(safeUrl, { redirect: 'follow', ... })` without re-validating redirect `Location` targets.
- **Impact:** A public HTTPS URL could return `302 Location` pointing to an internal/private/loopback endpoint.
- **Status:** FIXED-UNVERIFIED (Deno runtime not installed locally to execute Edge Function unit tests)
- **Evidence:** Replaced `redirect: 'follow'` with `fetchWithValidatedRedirects` (`redirect: 'manual'`, max 5 hops) in `supabase/functions/scheduled-recheck/index.ts:39-78`.
- **Fix Commit:** `107dda1`

### SEC-003: `submit-offer-report` rate-limit IP spoofing & hardcoded fallback salt
- **Severity:** Medium
- **Location:** `supabase/functions/submit-offer-report/index.ts:26,80-83`
- **Description:** Rate-limit fingerprinting reads the leftmost `x-forwarded-for` entry before `cf-connecting-ip` and falls back to `'devsaathi-offers-default-salt'` if `REPORT_HASH_SALT` is unset.
- **Impact:** Attackers can forge `X-Forwarded-For` headers to bypass the 5-reports/hour limit, and a known salt weakens IP-hash privacy.
- **Status:** FIXED-UNVERIFIED (Deno runtime not installed locally to execute Edge Function unit tests)
- **Evidence:** Removed literal salt fallback and prioritized `cf-connecting-ip` / `x-real-ip` / rightmost `x-forwarded-for` in `supabase/functions/submit-offer-report/index.ts:25-93`.
- **Fix Commit:** `590732a`

### SEC-004: Unvalidated CSS interpolation in `wrapHtmlWithPrintStyles`
- **Severity:** Low
- **Location:** `src/operations/html-to-pdf.js:27-57`
- **Description:** `wrapHtmlWithPrintStyles` interpolates `pageSize`, `orientation`, and `marginMm` directly into `<style>@page { size: ${pageSize} ${orientation}; margin: ${marginMm}mm; }</style>` without allowlist/numeric validation.
- **Impact:** If called with untrusted options, CSS injection inside the generated HTML document is possible.
- **Status:** FIXED-VERIFIED
- **Evidence:** `npx vitest run tests/unit/security-hardening.test.js` -> `Test Files 1 passed (1), Tests 5 passed (5)` (neutralizes CSS injection in `pageSize`, `orientation`, `marginMm`).
- **Fix Commit:** `45df576`

### SEC-005: `vercel.json` caches `/_next/static/*` `404` responses as `immutable`
- **Severity:** Medium
- **Location:** `vercel.json:26-30`
- **Description:** `vercel.json` sets `Cache-Control: public, max-age=31536000, immutable` on `/_next/static/(.*)` unconditionally, which Vercel applies to `404 Not Found` responses as well.
- **Impact:** Transient or version-skew `404` responses on chunks are cached for 1 year by CDNs and browsers.
- **Status:** NEEDS-HUMAN
- **Evidence:** Live header check `curl.exe -sI https://www.devsaathilabs.com/_next/static/chunks/2619-04bc32f026a0d946.js` returned `HTTP/1.1 404 Not Found` with `Cache-Control: public, max-age=31536000, immutable` and `Age: 137956`.
- **Human Instructions:**
  1. In Vercel Dashboard -> Project Settings -> **Skew Protection**, enable Skew Protection so old chunk URLs resolve to their deployment.
  2. In Vercel Dashboard -> **Deployments** / **Caching**, purge edge cache after deploying so cached 404s are cleared.
- **Fix Commit:** —

### SEC-006: Public Supabase URL & publishable key defaults in frontend client
- **Severity:** Info
- **Location:** `src/lib/supabase/client.js:39-41`
- **Description:** `DEFAULT_PUBLIC_SUPABASE_URL` and `DEFAULT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`) are embedded in client code; `inspectJwtRoleClaim` explicitly rejects `service_role` and `sb_secret_` keys, and `.env*` is not tracked in git (`git ls-files ".env*"` returned empty).
- **Impact:** None; publishable anon keys are intended for client use with Postgres RLS enabled.
- **Status:** NOT-APPLICABLE (public anon key with RLS; no secrets exposed).
- **Evidence:** `git ls-files ".env*"` returned exit 0 with empty output; `src/lib/supabase/client.js:99-100` blocks `service_role` and `sb_secret_`.
- **Fix Commit:** —

### SEC-007: CSP `script-src 'unsafe-inline'`
- **Severity:** Info
- **Location:** `vercel.json:21`
- **Description:** `Content-Security-Policy` allows `'unsafe-inline'` in `script-src` for Next.js static export (`output: 'export'`) inline hydration and theme-init scripts.
- **Impact:** Weakens XSS mitigation compared to nonce-based CSP, though static exports without a server cannot inject per-request nonces.
- **Status:** OPEN (architectural trade-off of `output: 'export'`).
- **Evidence:** `vercel.json:21`.
- **Fix Commit:** —

---

## Tooling & Pattern Scan Outputs

| Tool / Check | Command | Result |
| --- | --- | --- |
| Secret scanners (`gitleaks`, `trufflehog`) | `Get-Command gitleaks, trufflehog` | **NOT INSTALLED** (used git-history & working-tree regex scan instead) |
| Git & Working-Tree Secret Regex Scan | `git log -p -S "sb_secret_"` & `Select-String` (`AKIA`, `AIza`, `sb_secret_`, `PRIVATE KEY`, `ghp_`, `xoxb-`) | 0 real secrets found (only `src/lib/supabase/client.js:100` rejecting `sb_secret_`) |
| Tracked `.env*` files | `git ls-files ".env*"` | Empty (`.env.local` exists locally, untracked) |
| Dependency Audit | `npm audit` | `found 0 vulnerabilities` (exit 0) |
| SAST (`semgrep`, `codeql`) | `Get-Command semgrep, codeql` | **NOT INSTALLED** |
| Dangerous Patterns | `Select-String` (`eval(`, `new Function(`, `innerHTML`, `dangerouslySetInnerHTML`, `NODE_TLS_REJECT_UNAUTHORIZED`, `rejectUnauthorized: false`, `Access-Control-Allow-Origin.*\*`, `child_process`, `TODO`/`FIXME`) | 0 `eval`/`new Function`/`innerHTML`/TLS-disable/`CORS *`/`child_process`; `dangerouslySetInnerHTML` used only for `serializeJsonLd()` and static `THEME_INIT_SCRIPT` in `layout.jsx:71`; 9 `{/* TODO: legal review */}` comments in legal/contact pages |

## What Could Not Be Assessed
1. **Live Supabase Postgres / RLS / Edge Function runtime:** `deno` is not installed locally and no live staging Supabase admin credentials were tested, so `SEC-001`, `SEC-002`, and `SEC-003` remain `FIXED-UNVERIFIED`.
2. **Deep SAST & Entropy Secret Scanning:** `semgrep`, `codeql`, `gitleaks`, and `trufflehog` are not installed in this environment.
3. **Production Vercel Edge / WAF / DNS / Registrar Settings:** Outside workspace scope (`NEEDS-HUMAN`).

---

## Phase 3: Authentication & Authorization Findings

### SEC-008: Browser Supabase Auth session stored in `localStorage` (static export constraint)
- **Severity:** Medium
- **Location:** `src/lib/supabase/client.js` (`@supabase/supabase-js` default browser storage)
- **Description:** Because `next.config.js` uses `output: 'export'` (no Next.js server), `@supabase/supabase-js` persists admin JWTs in `localStorage` rather than `HttpOnly` + `Secure` + `SameSite` cookies.
- **Impact:** Any XSS vulnerability on the origin could read the admin session token from `localStorage`.
- **Status:** OPEN (architectural constraint of `output: 'export'`; mitigated by CSP, `serializeJsonLd`, and `admin_roles` RBAC).
- **Evidence:** `next.config.js:3` (`output: 'export'`).

### SEC-009: Supabase Auth Managed Controls (Passwords, MFA, Brute-Force, Reset Tokens)
- **Severity:** Medium
- **Location:** Supabase Cloud Project Auth Settings (`NEEDS-HUMAN`)
- **Description:** Password hashing (Argon2id/bcrypt), breached-password check, login/reset rate limiting, single-use reset tokens, and admin MFA (TOTP) are managed by Supabase Auth rather than custom code.
- **Status:** NEEDS-HUMAN
- **Human Instructions:**
  1. Open Supabase Dashboard -> **Authentication -> Providers / Sign In** and **Rate Limits**.
  2. Enable **Leaked Password Protection** (HaveIBeenPwned) and set minimum password length >= 12.
  3. Enable **MFA (TOTP)** and require it for all accounts listed in `public.admin_roles`.
  4. Verify no default/demo accounts exist in `auth.users` or `public.admin_roles`.

---

## Phase 4: Backend, API & Database Hardening

### Changes Applied
- **`07e7a5a`:** Enforced strict request body byte limits (`MAX_BODY_BYTES = 16_384` -> `413` in `submit-offer-report`, `65_536` -> `413` in `admin-offers`) and unknown-field rejection (`ALLOWED_KEYS`) in `supabase/functions/submit-offer-report/index.ts`. (**Status: `FIXED-UNVERIFIED`** locally due to no Deno runtime).
- **`eb05508`:** Added `tests/unit/backend-hardening.test.js` verifying validation failures, PostgREST filter sanitization, `sanitizePlainText`, 100-row pagination cap, SSRF blocking (`localhost`, `169.254.169.254`, `[::1]`, `[::ffff:127.0.0.1]`, `[fc00::1]`, `100.64.0.1`, integer/hex IPs), and Edge Function rate-limit/body-size/CORS guards. (**Status: `FIXED-VERIFIED`** for JS/TS unit checks).

### Open / `NEEDS-HUMAN`
- **DNS-rebinding SSRF (`OPEN`):** Pure Deno `fetch()` in `scheduled-recheck` cannot pin resolved socket IPs after DNS lookup without an egress proxy.
- **Supabase DB Encryption-at-Rest, TLS & Role Separation (`NEEDS-HUMAN`):** Verify Postgres TLS enforcement, encryption-at-rest, and least-privilege DB roles in the Supabase Dashboard.
- **File Upload Malware Scan:** `NOT-APPLICABLE` (zero server-side file uploads; all PDF/image/HTML processing is local in the browser with magic-byte, MIME, extension, and 50 MB limits).

---

## Phase 5: Frontend Security

### Verified Controls
- **XSS Sinks:** 0 `innerHTML`, `outerHTML`, `document.write`, `eval(`, or `new Function(` in `src/`. `dangerouslySetInnerHTML` is used only for `serializeJsonLd()` (escapes `<`, `>`, `&`, U+2028, U+2029) and static `THEME_INIT_SCRIPT` in `src/app/layout.jsx:71`.
- **Links & Popups:** Both `window.open` calls (`src/components/common/feedback-form.jsx:174`, `src/components/operations/smart-assignment-preview.jsx:88`) pass `'noopener,noreferrer'`. Outbound provider links use `validateAndNormalizeHttpsUrl()` (`https:` only) and `rel="noopener noreferrer"`.
- **Third-Party Scripts:** 0 third-party `<script>` tags loaded.
- **Security Headers (`vercel.json`):** Enforces `Content-Security-Policy`, `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`.

### Remaining / `BLOCKED`
- **CSP `'unsafe-inline'` & `'wasm-unsafe-eval'` (`SEC-007`, `OPEN`):** Required by Next.js `output: 'export'` inline hydration/theme scripts and WebAssembly (`tesseract.js`) because static export has no server to inject per-request nonces.
- **Headless Browser CSP Console Check (`BLOCKED`):** Headless Chromium/Edge launch fails in the Windows AppContainer sandbox (`TransactNamedPipe: The pipe has been ended (0x6D)`).

---

## Phase 6: Availability & Infrastructure

### IN-REPO Status
- **Reverse proxy / Dockerfile / IaC (`NOT-APPLICABLE`):** Static Next.js export (`output: 'export'`) hosted on Vercel CDN; no `Dockerfile`, custom proxy, or Terraform/IaC files exist in the repo (`trivy`, `checkov` not applicable).
- **Zip-Bomb & Memory Guards (`FIXED-VERIFIED`):** `src/utils/zip-budget.js`, `src/utils/file-validator.js` (50 MB max), `src/utils/memory-guard.js`, `src/utils/concurrency-guard.js` (1 active heavy job per tab).
- **Paid Third-Party AI/SMS APIs (`NOT-APPLICABLE`):** Zero paid third-party APIs; all PDF/OCR processing runs client-side.
- **Localhost Load Test (`k6` / `autocannon` NOT INSTALLED; measured via Node `fetch`):**
  - Target: `http://127.0.0.1:57863/` (`out/index.html`), `concurrency: 50`, `totalRequests: 1000`
  - Result: `errors: 0`, `elapsedSec: 0.85`, `rps: 1176`, `p50Ms: 36.98`, `p95Ms: 79.35`, `p99Ms: 104.29`, `maxMs: 113.82`. (Static-file serving only; does not test Supabase Edge Functions.)

### `NEEDS-HUMAN` Infrastructure Checklist
1. **CDN / WAF / DDoS (Vercel / Cloudflare):**
   - Enable Vercel Attack Challenge Mode / WAF OWASP rules or place Cloudflare Pro/Free WAF in front with Managed Rulesets, Bot Fight Mode, and rate-limiting rules on `/offers/report` and `/admin/*`.
   - Enable Vercel **Skew Protection** and purge edge cache after deploying.
2. **Origin IP & Firewalls:**
   - Not applicable if hosted solely on Vercel/Cloudflare Pages (no exposed origin VM); if using a custom origin, restrict inbound 80/443 to CDN IP ranges only and default-deny all other ports (SSH via bastion/VPN only).
3. **Cloud IAM & MFA:**
   - Enforce hardware/TOTP MFA on GitHub (`DevSaathi-Labs`), Vercel, Supabase, and your domain registrar; never use root/owner accounts for daily CI/deploy tokens.
4. **DNS & Email Security:**
   - Enable **Registrar Lock** and **DNSSEC** on `devsaathilabs.com`.
   - Configure `SPF` (`v=spf1 -all` if not sending from custom domain), `DKIM`, and `DMARC` (`v=DMARC1; p=reject;`) and remove any dangling `CNAME`/`A` records.
5. **TLS & Domain Expiry Monitoring:**
   - Verify auto-renewal on Vercel/Cloudflare TLS certs and set calendar/registrar alerts for `devsaathilabs.com` renewal.
6. **Billing Alerts & Caps:**
   - Set spend/usage caps and billing alerts in **Vercel** (Usage -> Spend Management) and **Supabase** (Organization -> Billing -> Spend Cap).
7. **Supabase DB Networking & Encryption:**
   - Confirm Postgres SSL/TLS enforcement, encryption-at-rest, and no public storage buckets in Supabase Dashboard -> Database & Storage settings.

---

## Phase 7: CI/CD & Supply Chain

### IN-REPO Status
- **CI Pipeline (`.github/workflows/ci.yml`):**
  - Pinned all GitHub Actions (`checkout`, `setup-node`, `upload-artifact`, `github-script`, `gitleaks-action`, `codeql-action`) to verified full commit SHAs.
  - Added `codeql` SAST job (`javascript-typescript`, `security-extended`) with `security-events: write` and `contents: read`.
  - Added CycloneDX SBOM generation (`npm sbom --sbom-format cyclonedx`) uploaded as `sbom-cyclonedx` artifact.
  - Existing gates retained: `gitleaks`, `npm audit --audit-level=high`, `npm test`, `npm run lint`, `npm run build`, `npm run seo:check`, `npm run lhci`, `npm run smoke`.
  - Container scan (`trivy`) & IaC scan (`checkov`): `NOT-APPLICABLE` (no `Dockerfile` or IaC files).
- **Dependency Hygiene:** `package-lock.json` committed; `.github/dependabot.yml` enabled for `npm` and `github-actions`; all 17 dependencies in `package.json` reviewed (no typosquats or unused packages).
- **Rollback Guide:** Documented in `ROLLBACK.md`.

### `NEEDS-HUMAN` (GitHub Repo / Org Settings)
1. Enable **Branch Protection** on `main` (require PR before merging, require at least 1 approving review, dismiss stale reviews, require `verify` and `SAST (CodeQL)` status checks).
2. Enable **Require signed commits** on `main`.
3. Enforce **2FA/MFA** across the `DevSaathi-Labs` GitHub organization.

---

## Phase 8: Observability & Recovery

### IN-REPO Status
- **Log Redaction (`FIXED-VERIFIED`):** Added `redactSensitiveData()` to `src/utils/logger.js` and verified with `tests/unit/security-hardening.test.js` (7/7 passed).
- **`/.well-known/security.txt` (`FIXED-VERIFIED`):** Added `public/.well-known/security.txt` (RFC 9116) with contact `mailto:feedback.devsaathilabs@gmail.com`.
- **Incident Response (`INCIDENT_RESPONSE.md`):** Documented roles, isolation, key rotation checklist, alert rules, 3-2-1 backup/restore strategy, and DPDP Act (2023) / GDPR breach-notification duties.

### `NEEDS-HUMAN` / `NOT VERIFIED`
- **Error Tracking (Sentry / DSN) & Alert Rules (`NEEDS-HUMAN`):** Configure account/DSN with `beforeSend` PII scrubbing and Vercel/Supabase/Cloudflare alert thresholds.
- **Database Backup & Restore Test (`NOT VERIFIED` / `NEEDS-HUMAN`):** No live Supabase database dump is accessible locally; run a staging `pg_dump` restore test in Supabase.

---

## Phase 9: Adversarial Verification, OWASP Top 10 & ASVS Checklist

### Adversarial Probe Results (Localhost & Unit Harness)
| # | Category | Probe / Test | Result |
| --- | --- | --- | --- |
| 1 | IDOR & Broken Access Control | Unauthenticated, non-admin, inactive-admin, and `reviewer` -> `editor` escalation (`tests/unit/auth-security.test.js`) | **Pass** (5/5 tests) |
| 2 | Auth Bypass / Token Tampering | `service_role`, `sb_secret_`, and `alg=none` JWT rejected by `readPublicSupabaseConfig` (`auth-security.test.js`) | **Pass** (server-side `auth.getUser` `NOT VERIFIED` live) |
| 3 | Injection & SSRF | PostgREST filter injection, `sanitizePlainText`, SSRF (`localhost`, `169.254.169.254`, `[::1]`, `[::ffff:127.0.0.1]`, `[fc00::1]`, `100.64.0.1`, `2130706433`, `0x7f000001`), path traversal (`GET /../../.env.local`, `/%2e%2e/.env.local` -> `404`) | **Pass** (`backend-hardening.test.js` 4/4 + localhost HTTP `404`) |
| 4 | XSS & CSP | `serializeJsonLd` breakout, `wrapHtmlWithPrintStyles` CSS injection, `sanitizeHtml` XSS (`onerror`, `javascript:`, `<iframe>`, `<object>`) | **Pass** (`security-hardening.test.js` 7/7, `adversarial-security.test.js` 3/3; browser CSP console `BLOCKED`) |
| 5 | CSRF | State-changing Edge Functions require `Authorization: Bearer` (not cookies) | **Not Applicable** |
| 6 | Rate-Limit Bypass | `submit-offer-report` (`MAX_REPORTS_PER_HOUR=5`, `cf-connecting-ip` priority) & `admin-offers` (`30/min`) | **Pass** (source-verified; live Edge `NOT VERIFIED`) |
| 7 | Race Conditions | No payment/balance/coupon logic; `ALLOWED_TRANSITIONS` enforced in `admin-offers` | **Not Applicable / Pass** |
| 8 | File Upload Abuse | SVG-as-PNG double-extension (`evil.svg.png`) rejected by magic bytes (`adversarial-security.test.js`) | **Pass** |
| 9 | Mass Assignment & Param Pollution | `admin-offers` whitelists fields; `submit-offer-report` rejects unknown keys (`400`) | **Pass** (source-verified) |
| 10 | Information Leakage | `out/_next/static/chunks/` has `hasMapFiles: false`, `hasSourceMappingURL: false`; `/_next/static/` & `/admin/` -> `404` | **Pass** |
| 11 | Resource Exhaustion / ReDoS | `sanitizeHtml` with 2,000 repeated `onmouseover=a` attrs completed in `< 100ms`; `MAX_BODY_BYTES` (`16KB`/`64KB`) | **Pass** |
| 12 | OWASP ZAP Scan | `zap.sh`, `zap-baseline.py`, `zaproxy`, `docker` checked via `Get-Command` | **Not Verified** (`NOT INSTALLED`) |

### OWASP Top 10 (2021) Assessment
- **A01 Broken Access Control:** **Pass** (Postgres RLS on all 11 tables, `requireServerAdmin`, `is_active` check; live Supabase `NOT VERIFIED`).
- **A02 Cryptographic Failures:** **Pass** (HTTPS/HSTS enforced, SHA-256 salted reporter IP hash, no plaintext secrets; DB encryption-at-rest `NEEDS-HUMAN`).
- **A03 Injection:** **Pass** (Parameterized Supabase PostgREST, `sanitizePlainText`, `serializeJsonLd`, `wrapHtmlWithPrintStyles` allowlist).
- **A04 Insecure Design:** **Pass** (Zero-upload local PDF architecture, `ALLOWED_TRANSITIONS`, `concurrency-guard`).
- **A05 Security Misconfiguration:** **Partial / `NEEDS-HUMAN`** (Headers/CSP enforced; `SEC-005` Vercel 404 immutable cache `NEEDS-HUMAN`; `SEC-007` CSP `'unsafe-inline'` `OPEN`).
- **A06 Vulnerable & Outdated Components:** **Pass** (`npm audit` -> `0` vulnerabilities, Dependabot + CycloneDX SBOM).
- **A07 Identification & Authentication Failures:** **Partial / `NEEDS-HUMAN`** (Supabase Auth + `admin_roles`; `SEC-008` `localStorage` session `OPEN`; `SEC-009` MFA/breached-password `NEEDS-HUMAN`).
- **A08 Software & Data Integrity Failures:** **Pass** (Actions pinned to commit SHAs, `package-lock.json` committed, `/sw.js` kill-switch).
- **A09 Security Logging & Monitoring Failures:** **Partial** (`redactSensitiveData` verified; `INCIDENT_RESPONSE.md` created; live Sentry/alerts `NEEDS-HUMAN`).
- **A10 Server-Side Request Forgery (SSRF):** **Partial** (`SEC-001` & `SEC-002` fixed in Edge Functions; Deno runtime `NOT VERIFIED`; DNS-rebinding `OPEN`).

### OWASP ASVS Level 1 & Level 2 (Auth / Session / Data Protection)
- **V1 Architecture & Threat Modeling (L1):** **Pass** (`ARCHITECTURE_MAP.md`, `THREAT_MODEL.md`).
- **V2 Authentication (L2):** **Partial / `NEEDS-HUMAN`** (Supabase Auth; MFA & breached-password check `NEEDS-HUMAN`).
- **V3 Session Management (L2):** **Partial (`OPEN` `SEC-008`)** (`localStorage` token due to `output: 'export'`; `signOut` invalidates session).
- **V4 Access Control (L1/L2):** **Pass** (Deny-by-default RLS + `requireServerAdmin`; live DB `NOT VERIFIED`).
- **V5 Validation, Sanitization & Encoding (L1):** **Pass** (`validators.js`, `url-safety.js`, `html-to-pdf.js`, `serializeJsonLd`).
- **V7 Error Handling & Logging (L1/L2):** **Pass** (`redactSensitiveData`, generic error messages, no stack traces).
- **V8 Data Protection (L2):** **Pass** (Client-side zero-upload PDFs, `Cache-Control: must-revalidate` on HTML, no PII in URLs).
- **V12 Files & Resources (L1):** **Pass** (`file-validator.js` magic bytes, 50 MB limit, `zip-budget.js`).
- **V14 Configuration (L1):** **Pass** (`validate-env.mjs`, `vercel.json` security headers, `productionBrowserSourceMaps: false`).
