# Architecture Map — DevSaathi Labs / ParisarLekhan

## 1. Tech Stack & Runtime
- **Framework:** Next.js `16.5.1` (App Router, `output: 'export'` static HTML export in `next.config.js`), React `19.3.1`.
- **Language:** JavaScript/JSX (frontend & build scripts), TypeScript/Deno (Supabase Edge Functions), PostgreSQL SQL (Supabase migrations).
- **PDF / Document Processing (100% Client-Side):** `pdf-lib` `1.17.1`, `pdfjs-dist` `4.10.38` (pinned worker `/workers/pdf.worker.4.10.38.min.mjs`), `tesseract.js` `7.0.0`, `fflate` `0.8.4`, `jszip` `3.10.2`.
- **Backend / Database / Auth:** Supabase (`@supabase/supabase-js` `2.120.0`) — Postgres with Row Level Security (RLS), Supabase Auth (email/password for admins), and 3 Deno Edge Functions.
- **Hosting & CDN:** Vercel (`vercel.json` headers/CSP, apex `devsaathilabs.com` 308-redirects to `www.devsaathilabs.com`), with fallback `public/_headers` and `public/_redirects`.
- **Service Worker:** Self-unregistering kill-switch at `public/sw.js` (copied to `out/sw.js` by `scripts/generate-sw.mjs`).

---

## 2. Entry Points & Pages (`src/app/`)
- **Company Site:** `/` (`page.jsx`), `/about`, `/contact`, `/feedback`, `/privacy`, `/terms`, `/not-found`
- **ParisarLekhan:** `/tools`, `/tools/[tool]` (20 live tools + 4 `noindex` under-development tools via `generateStaticParams`), `/smart-assignment`, `/tools/contact`, `/tools/privacy`, `/tools/terms`
- **Studo:** `/offers`, `/offers/all`, `/offers/category`, `/offers/detail` (`noindex`), `/offers/how-we-verify`, `/offers/report` (`noindex`), `/offers/contact`, `/offers/privacy`, `/offers/terms`
- **Admin:** `/admin/offers` (`AdminAuthGate` -> `AdminOffersDashboard`, `noindex`)
- **Metadata / Machine Files:** `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/manifest.webmanifest`, `/sw.js`

---

## 3. Endpoint Inventory Table

| Method | Path / Function | Auth Required? | Authorization Check? | Input Validation? | Rate Limited? | Touches Which Data | Flags |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `POST` | `supabase/functions/admin-offers` (`create_brand`, `update_brand`, `create_category`, `update_category`, `create_offer`, `update_offer`, `add_source`, `verify_offer`, `set_publication_status`, `resolve_report`) | Yes (Bearer JWT via `requireServerAdmin`) | Yes (`public.admin_roles` `is_active=true`, role check `EDITOR_ROLES` vs `ALL_ADMIN_ROLES`) | Yes (UUID, slug, HTTPS URL, enum allowlists, `validateSourceDomainTrust`, `validateChecklistFindings`) | Yes (`MAX_ADMIN_WRITES_PER_MINUTE = 30` via `admin_audit_logs` count) | `brands`, `categories`, `offers`, `offer_sources`, `offer_verification_logs`, `offer_reports`, `admin_audit_logs` | None |
| `POST` | `supabase/functions/submit-offer-report` | No (public anonymous) | N/A (only allows reporting `published`, non-archived offers) | Yes (UUID `offer_id`, `VALID_REASONS` allowlist, `sanitizeText(details, 1000)`) | Yes (`MAX_REPORTS_PER_HOUR = 5` per daily salted IP hash) | `offers` (read check), `offer_reports` (insert) | Fixed `SEC-003` (`FIXED-UNVERIFIED`: IP header priority & salt fallback) |
| `POST` | `supabase/functions/scheduled-recheck` | Yes (`x-cron-secret` constant-time OR Bearer JWT `super_admin`/`admin`) | Yes (`requireServerAdmin(req, ['super_admin', 'admin'])` or `RECHECK_CRON_SECRET`) | Yes (`validateStrictHttpsUrl` + `fetchWithValidatedRedirects`) | Yes (`MAX_BATCH_SIZE = 8`, `MIN_INTER_REQUEST_MS = 2000ms`, `MAX_RETRIES = 1`) | `offers`, `offer_sources`, `offer_verification_logs` | Fixed `SEC-001` & `SEC-002` (`FIXED-UNVERIFIED` locally) |
| `GET` | Supabase PostgREST public views (`public_offers_view`, `public_categories_view`, `public_offer_sources_view`, `public_offer_verifications_view`) | No (`anon` key) | Yes (Postgres RLS + `SECURITY INVOKER` / view filters `publication_status = 'published'`) | Yes (client `validators.js` + PostgREST parameterized queries) | Supabase platform rate limits | Read-only public offer catalog | — |
| `GET/POST` | Direct Next.js API routes (`src/app/api/**`) | — | — | — | — | None (static export `output: 'export'` has zero Next.js server API routes) | N/A |

---

## 4. Auth Flow, Database Access Layer & File Upload Paths
- **Auth Flow:** Public pages use the Supabase `anon`/`publishable` key (`src/lib/supabase/client.js`, which explicitly rejects `service_role` and `sb_secret_` tokens). Admin login at `/admin/offers` uses `supabase.auth.signInWithPassword`, checked client-side by `AdminAuthGate` and enforced server-side on every Edge Function call via `requireServerAdmin()` (`auth.getUser(jwt)` + `admin_roles` lookup) and Postgres RLS (`is_offer_admin()`, `is_offer_editor()`, `is_offer_super_admin()`).
- **Database Access Layer:** All public reads go through `src/lib/offers/repository.js` against safe public views; all admin writes go through the `admin-offers` Edge Function (using `SUPABASE_SERVICE_ROLE_KEY` server-side) and write immutable `admin_audit_logs`.
- **File Upload Paths:** Zero server-side file uploads. All PDF/image/HTML inputs in ParisarLekhan are read via browser `File` / `ArrayBuffer` APIs (`src/components/common/file-dropzone.jsx`, `src/utils/file-validator.js`) and processed locally in browser memory and Web Workers (`src/workers/pdf-lib.worker.js`, `pdfjs-office.worker.js`, `scanner.worker.js`).

---

## 5. Third-Party Integrations, Webhooks, Background Jobs & Env Vars
- **Third-Party Integrations:** Supabase (Auth, PostgREST, Edge Functions), Google Form fallback (`https://forms.gle/YDdbKAoACJeVnjWbA`) for anonymous beta feedback (`NEXT_PUBLIC_BETA_FEEDBACK_URL`).
- **Webhooks / Background Jobs:** `scheduled-recheck` Edge Function (cron-triggered via `x-cron-secret` or admin trigger).
- **Environment Variables:**
  - Client (`NEXT_PUBLIC_*`): `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_NOINDEX`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_BETA_FEEDBACK_URL`, `NEXT_PUBLIC_PILOT_FEEDBACK_URL`, `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_STUDO_URL`, `NEXT_PUBLIC_LABHSETU_URL`.
  - Server (Supabase Edge Function secrets): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `REPORT_HASH_SALT`, `RECHECK_CRON_SECRET`.
  - Build/CI: `VERCEL_ENV`, `VERCEL_DEPLOYMENT_ID`, `VERCEL_GIT_COMMIT_SHA`, `GITHUB_SHA`.

---

## 6. Client-Trust Inventory (Where Code Trusts Client)
1. **`src/components/offers/admin/admin-auth-gate.jsx:42-60`:** Checks `supabase.auth.getUser()` + `getCurrentAdminRole()` in the browser to gate the `/admin/offers` UI. **Mitigated server-side** by `requireServerAdmin()` in `admin-offers` and Postgres RLS (`is_offer_admin()`).
2. **`src/components/offers/offers-directory-client.jsx:476-517`:** Client-side `useEffect` updates `<meta name="robots">` and `<link rel="canonical">` for Studo `?q=` and filters. (Search crawlers that execute JS see it; initial static HTML has base canonical.)
3. **`src/utils/chunk-error.js:46-54`:** Reads/writes `window.sessionStorage['chunk-reload-at']` for the 30-second reload loop guard. (Client-only UX guard; no security impact.)
4. **`src/utils/file-validator.js`:** Client-side MIME, extension, size, and `%PDF-` magic-byte checks. (All processing is local in the user's own browser, so no server trust boundary is crossed.)
5. **`supabase/functions/submit-offer-report/index.ts` (before `590732a`):** Trusted leftmost `X-Forwarded-For` header for rate-limit IP fingerprinting. Fixed in `590732a` (`FIXED-UNVERIFIED`).
