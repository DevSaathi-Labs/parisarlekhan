# Security Review — ParisarLekhan / DevSaathi Labs

**Scope:** Repository and locally available build/configuration, reviewed 11 December 2026. This is a code and configuration review; no live production host, CDN, external feedback receiver, or third-party assessment was tested.

## Architecture and data flow

- Next.js 15 App Router, React 19, JavaScript/JSX, static export (`output: 'export'`). Hosting rules are supplied for Vercel and Cloudflare Pages/Netlify. The site has no runtime application server.
- PDF/image processing, OCR, parsing, and conversion run in browser code and Web Workers using `pdf-lib`, `pdfjs-dist`, `fflate`/`jszip`, and `tesseract.js`. Selected document bytes are not sent to application endpoints. Static asset `fetch` calls (including WASM/worker loading) are expected.
- No API route handlers, server actions, account system, database/ORM, cloud storage bucket, administrative interface, payment integration, or incoming webhook was found. Related authorization, database policy, upload receiver, storage access, admin audit logging, and webhook-signature checks are **not applicable**.
- File selection is local. `src/utils/file-validator.js` checks extension, reported MIME where provided, size, and file signatures for supported PDF and image types; PDF parsing and operation-specific limits are also applied. Files are not stored in browser databases or web storage. User preferences and assignment profiles do use localStorage.
- The feedback form is an intentional exception to document-local data flow: the default Google Form is opened for a user-controlled submission, and the user may copy a generated report. A deployment may configure an HTTPS JSON endpoint, in which case the browser POSTs the feedback payload there. The payload contains form text, optional contact email, and limited diagnostics (browser/OS/device category, viewport, app version, route, timestamp); it does not include document bytes or filenames. The receiver is outside this repository's control. There is no app-owned rate limiter.

## Controls verified in source

- Static export, no powered-by header, strict React mode, and production browser source maps disabled: `next.config.js`.
- The Workbox service worker is generated into `out/sw.js` after production builds; registration now runs only in production, avoiding expected `/sw.js` 404 requests under `next dev`.
- Production and staging static-host rules set `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and a report-only CSP. This review added `X-Frame-Options: DENY` and `Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=(), usb=()` to both deployment header configurations. Camera access remains available to the first-party scanner; other listed device capabilities are denied.
- The CSP remains **report-only**: it is not an enforced boundary. It permits inline scripts/styles and `wasm-unsafe-eval` for current app behavior. A strict enforced policy needs deployment-specific validation, especially for Next.js bootstrap scripts, workers/WASM, the scanner, and optional external feedback endpoints.
- Feedback destinations reject non-HTTPS and malformed URLs. Feedback text is length-limited, stripped of control characters and angle brackets, and output is rendered as text. Duplicate submissions are guarded in the form. The configured HTTPS endpoint can still receive user-supplied form content by design.
- User-selected file checks and output safeguards exist client-side; because there is no server-side upload or processing endpoint, those checks protect product reliability and local processing rather than a server trust boundary.
- Validator console warnings no longer include user-selected filenames or reported MIME strings; filenames remain visible in the product UI and in user-actionable local validation messages where needed.
- No cookies or authentication credentials are used. Theme preference and assignment-profile localStorage use are unrelated to document content; profile storage has schema/version validation in `src/operations/smart-assignment-profiles.js`.

## Findings and disposition

1. **Missing anti-framing and device-permission response headers — fixed in repository.** Added `X-Frame-Options: DENY` and a restrictive Permissions Policy while preserving same-origin camera access. The existing Next-compatible CSP remains report-only pending functional validation and feedback-origin configuration.
2. **File validator included filenames/MIME values in development console warnings — fixed in repository.** Removed those values from the three validator warning payloads; the user-facing validation messages remain intact.
3. **CSP is not enforced — documented, not changed.** Enforcing the current policy is not safe without validating all route and deployment flows. `unsafe-inline` and `wasm-unsafe-eval` weaken its protective value; report-only mode primarily supports monitoring.
4. **Feedback endpoint is configurable to any HTTPS host — design/operational risk.** This is intended to support owner-selected receivers. Endpoint ownership, CORS behavior, retention, spam controls, and abuse limits must be verified by the deployment owner. Do not configure a receiver that is not trusted to process submitted feedback.
5. **Anonymous public feedback abuse protection is external/not verified.** The built-in default is a manually submitted Google Form; no app backend exists to rate-limit it. If a JSON receiver is configured, it must provide its own validation and abuse controls.
6. **Production response behavior is unverified.** Repository headers do not prove the live CDN/host emits them or that HTTPS redirects and HSTS are correctly configured. Verify after deployment.
7. **Dependency vulnerability status is unverified.** `npm audit --omit=dev --json` could not reach `registry.npmjs.org` in this environment. No dependency upgrades were attempted; installed dependency advisories therefore remain unassessed here.
8. **Development server integrity during builds — resolved for final verification.** Running `next build` while `next dev` was active caused the development `.next` output to be replaced and briefly produced a Next.js runtime overlay. The dev server was stopped during the final build and restarted successfully; this did not affect the production export.

## Endpoint, auth, database, and integration inventory

- Application API routes/server actions: none found.
- Public routes: static informational pages, tool pages, and feedback/contact pages. No server-side form receiver exists in this repository.
- Authentication/authorization/admin: absent; no protected resources or IDOR surface identified.
- External integrations: optional/default Google Forms feedback destination; optional owner-configured HTTPS feedback JSON receiver; mailto support links; local static asset hosting. No analytics SDK or third-party tracking integration was found in application source.
- File upload/storage: no server upload endpoint or cloud storage. Browser file inputs, local object URLs, workers, and downloads only.
- Webhooks: none found.

## Verification status

- **Automated checks:** `npm test` passed (32 files, 307 tests); `npm run lint` passed (Next.js emitted its existing `next lint` deprecation notice); `npm run build` passed, statically exporting 38 routes and generating the service worker; `npm run seo:check` passed (28 indexable pages and four noindex pages). `git diff --check` passed.
- **Browser smoke test:** `npm run smoke` was attempted, but both desktop and mobile passes were skipped because the Playwright Chromium executable is not installed. The command exited without running tool workflows; it is not counted as a pass.
- **Dependency audit:** `npm audit --omit=dev --json` was attempted but failed because the environment could not reach `registry.npmjs.org`; this does not establish whether installed packages have advisories.
- **Not exercised:** live form submission, browser camera permission, hostile framing against deployed hosts, actual response headers at the production CDN, and end-to-end browser workflows.
- **Already implemented and source-reviewed:** static-only architecture; client-side file signature/size checks; no application document upload route; output and browser-local processing; feedback HTTPS URL validation and payload minimization; source maps disabled; nosniff/referrer/CSP-report-only host rules.
- **Missing and implemented:** anti-framing and device-permission headers in Vercel and `_headers` deployment config; removal of user filenames/MIME strings from file-validator console warnings.
- **Issue found but not fixed:** CSP enforcement, external feedback receiver safeguards, live-host headers/HTTPS/HSTS, and dependency advisory status need environment/deployment access or compatibility validation.
- **Not applicable:** application authentication/authorization, IDOR, database/RLS, server file uploads/storage ACLs, backend CORS, app-owned rate limiting, webhook verification, and administrative action logs.
- **Third-party review:** none performed.
