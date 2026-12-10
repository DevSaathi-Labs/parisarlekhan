# Changelog

## Branch: `safety-net-baseline`

### Commit 1: Architecture & changelog safety-net docs
- **What changed:** Added `ARCHITECTURE.md` documenting framework, bundler, hosting targets, rendering strategy, and `robots.txt`/`sitemap.xml`/meta generation; added `CHANGELOG.md`.
- **Why:** Establish a factual architecture reference and rollback log before any further changes.
- **Verified by:** `npm run lint`, `npm test`, `npm run build`, `npm run smoke`.
- **How to roll back:** `git revert HEAD`

### Commit 2: 24-tool Playwright smoke suite & zero-upload network guard
- **What changed:** Added `scripts/smoke-test.mjs` and `"smoke"` script in `package.json`. Exercises all 24 `/tools/*` routes (uploads fixture, runs the 20 available tools, verifies downloadable output > 0 bytes, asserts 4 disabled tools show "Under development", asserts zero console/page/request errors, and fails on any external or non-empty upload request).
- **Why:** Provide an automated end-to-end safety net and privacy/zero-upload guarantee across every tool.
- **Verified by:** `npm run smoke` (24/24 tools passed, `zeroUploads: true`).
- **How to roll back:** `git revert HEAD`

### Commit 3: Lighthouse & Core Web Vitals baseline capture
- **What changed:** Added `scripts/capture-baseline.mjs` and generated `BASELINE.json` and `BASELINE.md` for `/`, `/tools`, `merge-pdf`, `split-pdf`, `compress-pdf`, `jpg-to-pdf`, `pdf-to-word`, and `pdf-to-jpg` (mobile, simulated 4G throttling).
- **Why:** Record reproducible performance, accessibility, best-practices, SEO, and Core Web Vitals baselines.
- **Verified by:** `node scripts/capture-baseline.mjs`, `npm test`, `npm run lint`, `npm run build`, `npm run smoke`.
- **How to roll back:** `git revert HEAD` (or `git checkout parisarlekhan-n` to leave `safety-net-baseline`)

### Commit 4: Delivery headers, redirects, prefetch slow-connection guard, & DOM reduction
- **What changed:**
  - Updated `public/_headers`, `public/_redirects`, `vercel.json`, and `REDIRECTS.md` (Brotli/Gzip delivery, immutable caching for hashed/versioned JS/CSS/WASM/fonts, `max-age=0, must-revalidate` for HTML, `max-age=86400, stale-while-revalidate=604800` for un-hashed `logo.png`/favicons/images, `application/wasm`, single-hop `www -> apex` HTTPS redirect, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Content-Security-Policy-Report-Only`).
  - Added `isSlowConnection()` (`saveData` / `2g` / `slow-2g`) guard to `src/utils/prefetch-engine.js`.
  - Flattened `ToolCard` DOM (`src/components/common/tool-card.jsx`) removing 24 wrapper divs on `/tools` and fixing `h1 -> h2` heading order.
  - Explicitly disabled `productionBrowserSourceMaps` in `next.config.js`.
- **Why:** Faster delivery, smaller DOM, and zero-cost prefetching without changing tool behaviour.
- **Verified by:** `npm test`, `npm run lint`, `npm run build`, `npm run smoke`, `curl -I` header verification, and initial JS gzip check on `/tools/merge-pdf` (`119.2 KB` gzip excluding `nomodule` polyfills).
- **How to roll back:** `git revert HEAD`

### Commit 5: Images, 1200x630 OG image, font fallback, SVG sprite, & Workbox SW v2 + kill switch
- **What changed:**
  - Generated `public/og-image.jpg` (`1200x630`, `59.5 KB`), `public/logo.webp` (`64x64`, `1.7 KB`), and responsive `560w`/`1120w` WebP variants in `public/images/products/`.
  - Updated `ProductCard`, `Navbar`, and `ResponsiveHeroBanner` to use `<picture>` WebP + PNG fallback with `srcSet`/`sizes`, explicit `width`/`height`, `decoding="async"`, `loading="lazy"` below the fold, and `fetchPriority="high"` on the hero brand logo.
  - Updated `site.js`, `layout.jsx`, `page.jsx`, `tools/page.jsx`, `smart-assignment/page.jsx`, and `tools/[tool]/page.jsx` to reference valid `og:image` paths (`/og-image.jpg` and `/images/products/*.png`).
  - Added `Inter Fallback` (`size-adjust: 107%`) in `src/app/globals.css` to prevent font-swap CLS.
  - Converted `src/components/common/icon.jsx` to a single inline `<SvgSprite />` mounted in `RootLayout` with `<use href="#pl-icon-..." />`.
  - Upgraded `scripts/generate-sw.mjs` (`v2` versioned caches, `cleanupOutdatedCaches`, `StaleWhileRevalidate` on `GET` engines/workers/WASM, excluded `sitemap.xml`/`robots.txt`, `skipWaiting: false`) + visible `"New version available, Refresh"` prompt in `RuntimePerfBootstrap` + `/sw-kill.js` & `NEXT_PUBLIC_SW_KILL=1` documented in `ROLLBACK.md`.
- **Why:** Faster media/icon delivery, zero-CLS font fallback, valid OG previews, safe offline caching, and instant SW rollback.
- **Verified by:** `npm test` (31/31 files, 305/305 tests), `npm run lint`, `npm run build`, `npm run smoke` (24/24 tools), `verify-sw-offline.mjs` (first/repeat/offline/update/kill switch), and `npm run lhci` (LCP improved on `/tools`, `/tools/merge-pdf`, `/tools/compress-pdf`; CLS = `0`).
- **How to roll back:** `git revert HEAD` (or use `/sw-kill.js` / `NEXT_PUBLIC_SW_KILL=1` per `ROLLBACK.md`)

### Commit 6: Technical SEO unification (`DevSaathi Labs`), `noindex` for under-dev tools, related links, JSON-LD, & CI SEO gate
- **What changed:**
  - Standardized all `<title>`, `og:title`, and `og:site_name` metadata to `DevSaathi Labs` (removing duplicate brand suffixes and keeping `<title>` <= 60 chars and unique meta descriptions ~120-160 chars).
  - Added `robots: { index: false, follow: true }` to the 4 under-development tools (`word-to-pdf`, `powerpoint-to-pdf`, `excel-to-pdf`, `protect-pdf`) and `404` (`not-found.jsx`), and excluded them from `src/app/sitemap.js` (with real `<lastmod>` `'2026-12-10'`).
  - Added a "Related Tools" internal navigation section in `ToolShell` linking to 4 related live tools per page.
  - Added valid JSON-LD structured data: `Organization` + `WebSite` on `/` and `BreadcrumbList` + `WebApplication` (free `$0` offer) on live `/tools/[tool]` pages.
  - Added `scripts/validate-seo.mjs` (`npm run seo:check`) and wired it into `.github/workflows/ci.yml`.
- **Why:** Fix duplicate titles, prevent thin under-development pages from indexing, strengthen internal linking, and enforce technical SEO in CI without changing visible page copy.
- **Verified by:** `npm test`, `npm run lint`, `npm run build`, `npm run seo:check` (28 indexable + 4 noindex pages passed), `npm run smoke`, and `npm run lhci`.
- **How to roll back:** `git revert HEAD`

### Commit 7: Below-the-fold SEO guides, How-To steps, FAQs, & FAQPage JSON-LD for all 20 live tools
- **What changed:**
  - Created server-only `src/config/tool-seo-content.js` with unique titles, meta descriptions, 60-90 word intros, 3-5 UI-matched How-To steps, 3 Why-Use points, limits notes, and 4-question FAQs for all 20 live tools.
  - Rendered these sections below the tool UI in `src/components/common/tool-shell.jsx` (keeping tools above the fold with 0 KB added to client JS).
  - Added `FAQPage` JSON-LD matching the visible FAQs in `src/app/tools/[tool]/page.jsx`, updated `/` and `/tools` metadata to focus on private, browser-based PDF tools, and updated `scripts/validate-seo.mjs` thresholds.
- **Why:** Give every live tool page original, helpful static-HTML content and FAQPage schema to rank without changing tool behaviour.
- **Verified by:** `npm test` (31/31 files, 305/305 tests), `npm run lint`, `npm run build`, `npm run seo:check`, `npm run smoke`, and `npm run lhci`.
- **How to roll back:** `git revert HEAD`

### Commit 8: Output leanness, metadata stripping, NOTES.md, & pdf.js verification tests
- **What changed:**
  - Updated `stripMetadataAndThumbnails` in `src/utils/pdf-image-recompressor.js` to also delete `/Metadata` XMP stream from `pdfDoc.catalog`.
  - Added `NOTES.md` documenting why `pdf-lib` does not support Linearization (Fast Web View) and noting `qpdf-WASM` behind a lazy-loaded toggle as a future option.
  - Added `tests/unit/output-leanness.test.js` verifying Merge, Split, Organize, Rotate, Watermark, Page Numbers, JPG-to-PDF, and Compress PDF outputs open in `pdf.js`, preserve exact page count/order and selectable text, and never exceed input size on Compress.
- **Why:** Ensure lean, honest, verifiable PDF outputs without faking unsupported features.
- **Verified by:** `npm test`, `npm run lint`, `npm run build`, `npm run seo:check`, and `npm run smoke`.
- **How to roll back:** `git revert HEAD`

### Commit 9: Final CI gates (Lighthouse JS budget, RUM local logging), ROLLBACK.md, mobile smoke, & FINAL_REPORT.md
- **What changed:**
  - Updated `lighthouserc.json` and `scripts/lhci-check.mjs` to enforce `Performance >= 90`, `LCP <= 2500 ms`, `Max FID <= 200 ms`, `CLS <= 0.1`, and initial JS gzip <= `AUDIT.md` budget across `/`, `/tools`, and tool pages.
  - Added local aggregate `[web-vitals]` logging in `src/components/common/runtime-perf-bootstrap.jsx` (no external endpoint, no file info, no IP).
  - Updated `scripts/smoke-test.mjs` and `.github/workflows/ci.yml` for multi-browser (`chromium,firefox,webkit`) + mobile (`390x844`) smoke testing.
  - Expanded `ROLLBACK.md` with per-commit revert SHAs, Cloudflare/Vercel CDN cache purge steps, and SW kill switch.
  - Generated `FINAL_REPORT.md` with before/after tables for all 8 `BASELINE.md` routes.
- **Why:** Lock in performance, SEO, and zero-upload guarantees in CI and document full verification and rollback procedures.
- **Verified by:** `npm test` (32/32 files, 307/307 tests), `npm run lint`, `npm run build`, `npm run seo:check`, `npm run lhci`, `npm run smoke` (48/48 runs: Chromium desktop + mobile), and `scripts/capture-baseline.mjs`.
- **How to roll back:** `git revert HEAD` (or `git checkout parisarlekhan-n`)
