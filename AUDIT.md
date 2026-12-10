# Performance & SEO Audit — `devsaathilabs.com` / ParisarLekhan

> **Scope:** Read-only audit of the built static export (`out/`), configuration (`public/_headers`, `vercel.json`), and Playwright runtime measurements. **Zero application code was modified.**

---

## 1. Performance Audit

### 1.1 JS & CSS Shipped Per Route (Raw / Gzip / Brotli)

| Route | Initial JS (Raw / Gzip / Brotli) | Initial CSS (Raw / Gzip / Brotli) | Heavy Engines in Initial `<script>`s |
| --- | ---: | ---: | --- |
| `/` (`index.html`) | 517.6 KB / 160.3 KB / 137.6 KB | 42.4 KB / 8.3 KB / 7.2 KB | None |
| `/tools` (`tools.html`) | 536.0 KB / 166.9 KB / 143.2 KB | 131.4 KB / 22.5 KB / 19.3 KB | Lazy-imported only (string refs in `prefetch-engine`) |
| `/tools/merge-pdf` | 521.2 KB / 161.6 KB / 138.7 KB | 131.2 KB / 22.4 KB / 19.2 KB | Lazy-imported only (`pdf-lib` loaded on action/worker) |
| `/tools/compress-pdf` | 521.2 KB / 161.6 KB / 138.7 KB | 131.2 KB / 22.4 KB / 19.2 KB | Lazy-imported only |
| `/tools/pdf-to-word` | 521.2 KB / 161.6 KB / 138.7 KB | 131.2 KB / 22.4 KB / 19.2 KB | Lazy-imported only (`tesseract.js` only on OCR click) |
| `/smart-assignment` | 1,089.8 KB / 384.8 KB / 335.7 KB | 138.7 KB / 24.0 KB / 20.6 KB | Eagerly bundles `pdf-lib` / `pdf.js` (`~228 KB` route chunk) |

### 1.2 Largest Built Chunks (`out/_next/static/`)

| Chunk | Raw | Gzip | Brotli | Role |
| --- | ---: | ---: | ---: | --- |
| `chunks/4977-d4ec34a962f13556.js` | 432.1 KB | 183.3 KB | 162.9 KB | `pdf-lib` (lazy-loaded on demand / worker) |
| `chunks/9b0008ae.211b4c0d5347072f.js` | 332.4 KB | 96.9 KB | 81.9 KB | `pdfjs-dist` (lazy-loaded on demand) |
| `chunks/framework-5991737ec854c1b5.js` | 219.0 KB | 68.9 KB | 58.4 KB | React 19 runtime |
| `chunks/1255-51c33fbca0985e67.js` | 174.9 KB | 46.5 KB | 38.4 KB | Shared Next.js app chunk |
| `chunks/4bd1b696-100b9d70ed4e49c1.js` | 173.0 KB | 54.4 KB | 46.8 KB | Shared React DOM / client chunk |
| `chunks/main-9c255e872361ed2b.js` | 122.6 KB | 35.8 KB | 30.4 KB | Next.js client router |
| `chunks/polyfills-42372ed130431b0a.js` | 112.6 KB | 39.6 KB | 35.2 KB | Legacy browser polyfills |
| `chunks/app/smart-assignment/page-*.js` | 107.9 KB | 29.3 KB | 24.9 KB | Smart Assignment workspace |
| `css/2ab86ec462e7443f.css` | 85.2 KB | 13.0 KB | 11.1 KB | Shared CSS module bundle |

### 1.3 Coverage, Render-Blocking Resources, Third-Party Requests, LCP & CLS
- **Third-Party Requests:** `0` across all audited routes (`/`, `/tools`, `/tools/merge-pdf`, `/tools/compress-pdf`, `/tools/pdf-to-word`).
- **CSS Coverage (Unused %):** `43%` unused on `/`, **`89–90%` unused** on `/tools` and `/tools/*` (caused by `css/2ab86ec462e7443f.css` aggregating styles across tool/workspace modules).
- **LCP & CLS (from `BASELINE.json`, mobile 4G throttled):**
  - `/` LCP = `1,066 ms`, CLS = `0`
  - `/tools` LCP = `1,262 ms`, CLS = `0`
  - `/tools/merge-pdf` LCP = `1,294 ms`, CLS = `0`
  - `/tools/compress-pdf` LCP = `1,412 ms`, CLS = `0`
  - All audited routes are below `2,000 ms` LCP and `0.1` CLS. No layout-shift sources (`CLS = 0`) were observed.

### 1.4 HTTP Response Headers, Compression, WASM, & Redirect Chains
- **Static Hosting Config (`public/_headers` & `vercel.json`):**
  - `/_next/static/*`, `/workers/*`, `/fonts/*`, `*.wasm`: configured with `Cache-Control: public, max-age=31536000, immutable`.
  - `*.wasm`: configured with `Content-Type: application/wasm`.
  - `/sw.js`: configured with `Cache-Control: no-cache, must-revalidate`.
- **Live Edge Verification Gap:** Because this audit ran in an offline sandbox against `out/`, live production HTTP/2–3 negotiation, edge TTFB, Brotli delivery on the CDN, and DNS/URL redirect chains (`http -> https`, `www -> non-www`, trailing slash) on `devsaathilabs.com` could not be probed and must be verified against the live host.

### 1.5 Fonts & Images
- **Fonts:** Self-hosted `Inter Variable` (`/fonts/inter-latin.v1.woff2`, `48,256 B`) with `font-display: swap` and `<link rel="preload" as="font" type="font/woff2" crossOrigin="anonymous">`. Zero external Google Fonts requests.
- **Images:**
  - `/logo.png`: `96x96` (`10,321 B`), rendered at `30x30` / `32x32` with explicit `width` and `height` attributes.
  - `/images/products/tools-directory.png` (`53,106 B`) & `/images/products/smart-assignment.png` (`56,743 B`): `1280x820` natural dimensions rendered at `280x179` on `/` (`~4.5x` wider than display size, `loading="lazy"`, explicit `width`/`height`).

---

## 2. SEO Audit (All 33 Built HTML Pages in `out/`)

### 2.1 Findings Confirmed & Newly Discovered
1. **Broken `og:image` / `twitter:image` Paths (HIGH):**
   - `site.js`, `layout.jsx`, `tools/[tool]/page.jsx`, and `smart-assignment/page.jsx` reference `/previews/tools-directory.png`, `/previews/merge-pdf-tool.png`, `/previews/compress-pdf-tool.png`, `/previews/pdf-to-word-tool.png`, and `/previews/smart-assignment.png`.
   - **`out/previews/` does not exist** — the actual files live in `out/images/products/*.png`. Every `og:image` and `twitter:image` URL currently 404s.
2. **Duplicate `<title>` Suffix (`— ParisarLekhan | ParisarLekhan`) (HIGH):**
   - `layout.jsx` sets `title.template: '%s | ParisarLekhan'`, while page `metadata` titles already append `— ParisarLekhan`, producing `<title>Merge PDF — ParisarLekhan | ParisarLekhan</title>` on 31 pages.
3. **"Under Development" Pages Are Indexable & in `sitemap.xml` (MEDIUM):**
   - `tools/word-to-pdf.html`, `tools/powerpoint-to-pdf.html`, `tools/excel-to-pdf.html`, and `tools/protect-pdf.html` have **no** `<meta name="robots" content="noindex">` (`robots: null`) and are listed in `out/sitemap.xml` (thin content).
4. **Canonical & `og:url` Placeholder Status (RESOLVED):**
   - Verified across all pages: `canonical` and `og:url` now use `https://devsaathilabs.com/...` (zero `example.com/parisar-lekhan` placeholders remain), except `404.html` which has `canonical: null` and inherits `og:url: https://devsaathilabs.com`.
5. **Heading Hierarchy Skips (`h1 -> h3`) (LOW):**
   - `tools.html` (`1,3,3,3...`) and `404.html` (`1,3,3,3`) skip `<h2>`.
6. **Zero Structured Data (`application/ld+json`) (LOW):**
   - All 33 HTML pages lack JSON-LD (`SoftwareApplication` / `Organization` / `BreadcrumbList`).
7. **Brand Naming Consistency (LOW):**
   - Root `/` uses `DevSaathi Labs — with you, with your dreams.` (`siteName: 'DevSaathi Labs'`), while `/tools/*` uses `ParisarLekhan` in `<title>` and `og:title`.
8. **`robots.txt` & `sitemap.xml`:**
   - `out/robots.txt` and `out/sitemap.xml` are present and valid (`Allow: /`, `Sitemap: https://devsaathilabs.com/sitemap.xml`).

---

## 3. Prioritised Fix List (Ranked by Impact & Risk)

| Priority | Finding | Expected Gain | Risk |
| :---: | --- | --- | :---: |
| **1** | Fix `og:image` / `twitter:image` paths from `/previews/*.png` to `/images/products/*.png` | Fixes broken social preview cards on all 33 pages | **Low** |
| **2** | Remove redundant `— ParisarLekhan` from per-page `title` strings (let `layout.jsx` template append `| ParisarLekhan` once) | Cleaner SERP titles & CTR across 31 pages | **Low** |
| **3** | Add `robots: { index: false, follow: true }` to the 4 "Under development" tool pages and exclude them from `sitemap.js` | Prevents thin-content indexing penalty | **Low** |
| **4** | Lazy-load `pdf-lib` / `pdf.js` inside `/smart-assignment` (match `/tools/[tool]` architecture) | Cuts `/smart-assignment` initial JS by `~220 KB` gzip | **Medium** |
| **5** | Resize/serve WebP/AVIF for `public/images/products/*.png` (`1280x820` -> `560x359` 2x) | Saves `~70%` image bytes on `/` | **Low** |
| **6** | Fix `h1 -> h3` heading skip on `/tools` (`ToolCard` `h3` -> `h2` or add section `h2`) and `404.html` | Accessibility `100` on `/tools` & semantic HTML | **Low** |
| **7** | Split shared CSS module bundle (`2ab86ec462e7443f.css`, `89–90%` unused on tool routes) | Saves `~10–15 KB` CSS gzip on initial tool load | **Medium** |
| **8** | Add JSON-LD (`Organization` on `/`, `SoftwareApplication` on `/tools/[tool]`) | Rich snippets eligibility | **Low** |
| **9** | Verify live `devsaathilabs.com` edge headers, Brotli, TTFB, and `http->https` / `www` redirect chains | Confirms production caching & zero redirect hops | **Low** |
