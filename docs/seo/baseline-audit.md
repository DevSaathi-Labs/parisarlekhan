# Baseline SEO Audit — DevSaathi Labs

**Branch:** `chore/on-site-seo-foundation-v2` (branched from `dfb83f5`)  
**Target Domain:** `https://www.devsaathilabs.com`  
**Audit Scope:** DevSaathi Labs (`/` and `/about`), ParisarLekhan (`/tools`, `/smart-assignment`, `/tools/[tool]`), Studo (`/offers`, `/offers/all`, `/offers/category`, `/offers/how-we-verify`), and VidCompressor (`/vidcompressor`, `/vidcompressor/privacy`).

---

## 1. Baseline Command Results

All baseline checks were executed before any application or SEO edits:

| Check | Command | Result | Notes |
| --- | --- | --- | --- |
| Lint | `npm run lint` | Passed | 0 errors, 9 warnings (`eslint .`) |
| Typecheck | `npm run typecheck` | Passed | `tsc --noEmit` |
| Unit & Integration Tests | `npm test` | Passed | 59/59 test files, 444/444 tests (`vitest run`) |
| Production Build | `npm run build` | Passed | 52 static pages exported to `out/`; `[sw] Copied public/sw.js kill-switch to out/sw.js` |
| SEO Validator | `npm run seo:check` | Passed | 40 indexable pages + 4 `noindex` pages validated; emits `MODULE_TYPELESS_PACKAGE_JSON` warning |

---

## 2. Technical SEO & Static HTML Findings

Inspection of `src/lib/seo.js`, `src/config/site.js`, `src/config/products.js`, `src/app/sitemap.js`, `src/app/robots.js`, `public/llms.txt`, and the exported HTML in `out/` revealed the following concrete gaps:

### 2.1 VidCompressor Omissions Across Shared SEO Config & Machine-Readable Context
- `src/lib/seo.js`: `PRODUCT_FACTS` defines `parisarlekhan` and `studo`, but **omits `vidcompressor`**.
- `src/lib/seo.js`: `ROUTE_LAST_MODIFIED` omits `/vidcompressor` and `/vidcompressor/privacy`.
- `src/lib/seo.js`: `PAGE_SEO` has no entries for `/vidcompressor` or `/vidcompressor/privacy`, and `PAGE_SEO.about` describes DevSaathi Labs as *"building ParisarLekhan and Studo"* without mentioning VidCompressor.
- `src/app/about/page.jsx`: `COMPANY_FAQS` and the intro copy omit VidCompressor.
- `public/llms.txt`: Lists only ParisarLekhan and Studo, omitting VidCompressor (`/vidcompressor` and `/vidcompressor/privacy`).

### 2.2 Missing Structured Data & Thin Static HTML on VidCompressor Routes
- `out/vidcompressor.html`: `0` JSON-LD scripts (`ldTypes: []`) and only `57` words inside `<main>` in the initial static HTML.
- `out/vidcompressor/privacy.html`: `0` JSON-LD scripts (`ldTypes: []`).

### 2.3 Client-Only Initial HTML Shell on Studo Routes
- `out/offers.html`, `out/offers/all.html`, and `out/offers/category.html`: Wrap their client-side Supabase-powered components inside `<Suspense fallback=...>`, resulting in only `17–20` words in `<main>` in the initial static HTML before JavaScript executes.
- `/offers/all` and `/offers/category` have `0` JSON-LD scripts (`ldTypes: []`) and no server-rendered explanatory context describing Studo's India-first student offers directory, third-party verification, or eligibility rules.

### 2.4 Smart Assignment Metadata & Structured Data
- `out/smart-assignment.html`: `<title>Smart Assignment</title>` omits the `| DevSaathi Labs` suffix, and the page has `0` JSON-LD scripts (`ldTypes: []`, missing `BreadcrumbList` and `SoftwareApplication`).

---

## 3. Items Already Working Correctly (No Rework Needed)
- **Next.js Static Export (`output: 'export'`):** `next.config.js` has `reactStrictMode: true`, `poweredByHeader: false`, and `productionBrowserSourceMaps: false`.
- **Canonical & Social Metadata Helper:** `src/config/site.js` (`buildPageMetadata`) handles `IS_PREVIEW_DEPLOYMENT`, canonical URLs, `og:*`, and `twitter:card=summary_large_image` against `SITE_URL = 'https://www.devsaathilabs.com'`.
- **Robots & Sitemap:** `src/app/robots.js` disallows `/admin/`, `/api/`, and `/*?*q=`, allows `Googlebot`, `Bingbot`, and `AI_CRAWLERS`, and points to `https://www.devsaathilabs.com/sitemap.xml`. `src/app/sitemap.js` includes `/`, `/smart-assignment`, `/tools`, `/offers`, `/offers/all`, `/offers/category`, `/offers/how-we-verify`, `/about`, `/privacy`, `/terms`, `/contact`, `/tools/{privacy,terms,contact}`, `/offers/{privacy,terms,contact}`, `/vidcompressor`, `/vidcompressor/privacy`, `/feedback`, plus live `TOOLS_REGISTRY` routes, while excluding under-development tools, `/admin/offers`, `/offers/detail`, and `/offers/report`.
- **Noindex Hygiene:** `/admin/offers` (`robots: { index: false, follow: false }`), `/offers/detail`, and `/offers/report` are excluded from indexing and validated by `scripts/validate-seo.mjs`.
