# Threat Model (STRIDE) — DevSaathi Labs / ParisarLekhan

## 1. Assets
1. **Studo Offer Catalog & Verification Integrity** (`offers`, `offer_sources`, `offer_verification_logs`, `admin_audit_logs` in Supabase Postgres).
2. **Admin Credentials & Sessions** (`admin_roles`, Supabase Auth JWTs, `SUPABASE_SERVICE_ROLE_KEY`, `RECHECK_CRON_SECRET`).
3. **User Documents (Client-Side)** (PDFs, images, HTML processed locally in browser memory).
4. **Site Availability & Integrity** (`www.devsaathilabs.com` static export, `/_next/static/*` chunks, `/sw.js`).
5. **Reporter Privacy** (IP addresses hashed in `offer_reports.reporter_fingerprint`).

## 2. Trust Boundaries
1. **Browser <-> Vercel Edge / Static CDN:** Untrusted user requests & responses (`public/*`, `out/*`, CSP, `Cache-Control`).
2. **Browser <-> Local Document Parsing:** Untrusted user-selected PDFs/images/HTML parsed by `pdf-lib`, `pdfjs-dist`, `tesseract.js`, `DOMParser`.
3. **Browser <-> Supabase PostgREST (`anon`):** Untrusted query/filter parameters against Postgres RLS & public views.
4. **Browser / Cron <-> Supabase Edge Functions:** Untrusted HTTP requests (`submit-offer-report`, `admin-offers`, `scheduled-recheck`) crossing into `SUPABASE_SERVICE_ROLE_KEY` execution.
5. **Edge Function (`scheduled-recheck`) <-> External Provider URLs:** Outbound `fetch()` from Supabase infrastructure to third-party domains.

## 3. Threat Actors
- **Unauthenticated Internet Attacker:** Probes public Edge Functions, attempts XSS/CSRF, abuses `submit-offer-report` rate limits, or crafts malicious PDFs/HTML.
- **Malicious / Compromised Admin or Reviewer:** Attempts privilege escalation (`reviewer` -> `super_admin`) or SSRF via `scheduled-recheck`.
- **Cache / Version-Skew Condition:** Stale Service Worker or CDN-cached 404s causing availability failure (`ChunkLoadError`).

## 4. Top 10 Realistic Attack Scenarios

| # | STRIDE | Scenario | Target | Existing Control / Gap |
| --- | --- | --- | --- | --- |
| 1 | **Tampering / EoP** | SSRF via IPv6 / CGNAT / redirect in `scheduled-recheck` (`https://[::ffff:169.254.169.254]/` or `302` redirect to internal IP) | Supabase Edge network | Fixed in `11e7527` (`SEC-001`) and `107dda1` (`SEC-002`); `FIXED-UNVERIFIED` locally (no Deno). |
| 2 | **Repudiation / DoS** | Spoofing `X-Forwarded-For` to bypass `submit-offer-report` 5/hr rate limit and flood `offer_reports` | `submit-offer-report` | Fixed in `590732a` (`SEC-003`); `FIXED-UNVERIFIED` locally (no Deno). |
| 3 | **DoS (Availability)** | Version skew + CDN caching `404` on `/_next/static/*` as `immutable` for 1 year (`SEC-005`) | `/tools`, `/_next/static/*` | `public/sw.js` kill-switch + `chunk-error.js` recovery added; Vercel Skew Protection + cache purge `NEEDS-HUMAN`. |
| 4 | **Tampering (XSS)** | Malicious HTML/CSS payload passed to `html-to-pdf` (`wrapHtmlWithPrintStyles` CSS injection) | Browser PDF export | `wrapHtmlWithPrintStyles` allowlisted in `45df576` (`SEC-004`, `FIXED-VERIFIED`); `parseHtmlContentBlocks` uses `DOMParser` textContent only. |
| 5 | **Information Disclosure** | Direct `anon` query to base `offers` or `admin_audit_logs` tables bypassing public views | Supabase Postgres | Mitigated by RLS (`0002_student_offers_rls.sql`) revoking `anon` access to base tables; views filter `publication_status = 'published'`. |
| 6 | **Elevation of Privilege** | `reviewer` role calling `create_offer` / `set_publication_status` or forging `admin_roles` | `admin-offers` Edge Function | Mitigated by `requireServerAdmin(req, EDITOR_ROLES)` server-side JWT + `admin_roles` check. |
| 7 | **Tampering (XSS)** | Script breakout in JSON-LD `<script type="application/ld+json">` via offer/tool strings | All SSR/SSG pages | Mitigated by `serializeJsonLd()` escaping `<`, `>`, `&`, U+2028, U+2029 (`security-hardening.test.js` verified). |
| 8 | **Tampering (Open Redirect / XSS)** | `javascript:` or `data:` URI in Studo `brand_logo_url` or provider `claim_url` | `OfferCard`, `OfferDetailClient` | Mitigated by `validateAndNormalizeHttpsUrl()` enforcing `https:` only + `rel="noopener noreferrer"`. |
| 9 | **DoS (Browser Memory)** | Maliciously crafted PDF / zip bomb exhausting browser RAM | ParisarLekhan tools | Mitigated by `file-validator.js`, `zip-budget.js`, `memory-guard.js`, and `concurrency-guard.js`. |
| 10 | **Tampering (XSS)** | Lack of nonce-based CSP (`'unsafe-inline'` in `script-src`) | All pages (`vercel.json`) | `OPEN` (`SEC-007`) — architectural constraint of Next.js `output: 'export'`. |
