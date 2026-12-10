# Final Verification & Performance Report

- **Branch:** `safety-net-baseline`
- **Baseline Captured:** 2026-12-10T15:42:39.040Z
- **Final Captured:** 2026-12-10T17:22:49.759Z
- **Profile:** Playwright Chromium + Lighthouse (mobile, simulated 4G throttling)

## 1. Before / After Metrics (All 8 `BASELINE.md` Routes)

| Route | Perf (Before -> After) | A11y (Before -> After) | SEO (Before -> After) | LH LCP ms (Before -> After) | LH TBT ms (Before -> After) | LH Max FID ms (Before -> After) | LH CLS (Before -> After) |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` | 100 -> **100** | 100 -> **100** | 100 -> **100** | 1066 -> **1061** | 55 -> **84** | 157 -> **147** | 0 -> **0** |
| `/tools` | 100 -> **100** | 99 -> **100** | 100 -> **100** | 1262 -> **1239** | 39 -> **70** | 122 -> **119** | 0 -> **0** |
| `/tools/merge-pdf` | 100 -> **100** | 98 -> **98** | 100 -> **100** | 1294 -> **1290** | 70 -> **51** | 119 -> **101** | 0 -> **0** |
| `/tools/split-pdf` | 100 -> **100** | 98 -> **98** | 100 -> **100** | 1263 -> **1284** | 46 -> **68** | 96 -> **118** | 0 -> **0** |
| `/tools/compress-pdf` | 99 -> **99** | 98 -> **98** | 100 -> **100** | 1412 -> **1487** | 89 -> **77** | 112 -> **107** | 0 -> **0** |
| `/tools/jpg-to-pdf` | 100 -> **100** | 98 -> **98** | 100 -> **100** | 1289 -> **1277** | 53 -> **47** | 103 -> **97** | 0 -> **0** |
| `/tools/pdf-to-word` | 100 -> **99** | 98 -> **98** | 100 -> **100** | 1300 -> **1382** | 61 -> **89** | 111 -> **137** | 0 -> **0** |
| `/tools/pdf-to-jpg` | 100 -> **100** | 98 -> **98** | 100 -> **100** | 1282 -> **1269** | 50 -> **52** | 100 -> **102** | 0 -> **0** |

## 2. Core Web Vitals (`web-vitals` RUM Local Capture)

| Route | WV LCP ms (Before -> After) | WV FCP ms (Before -> After) | WV CLS (Before -> After) |
| --- | :---: | :---: | :---: |
| `/` | 508 -> **544** | 508 -> **544** | 0 -> **0** |
| `/tools` | 248 -> **264** | 248 -> **264** | 0 -> **0** |
| `/tools/merge-pdf` | 128 -> **228** | 128 -> **228** | 0 -> **0** |
| `/tools/split-pdf` | 128 -> **176** | 128 -> **176** | 0 -> **0** |
| `/tools/compress-pdf` | 96 -> **160** | 96 -> **160** | 0 -> **0** |
| `/tools/jpg-to-pdf` | 124 -> **180** | 124 -> **180** | 0 -> **0** |
| `/tools/pdf-to-word` | 172 -> **264** | 172 -> **264** | 0 -> **0** |
| `/tools/pdf-to-jpg` | 96 -> **200** | 96 -> **200** | 0 -> **0** |

## 3. Verification Gates & Coverage

- **Unit Tests (`npm test`):** 32/32 test files passed, 307/307 tests passed.
- **Lint (`npm run lint`):** Passed with 0 ESLint warnings or errors.
- **Static Export + Workbox SW v2 (`npm run build`):** 38/38 static pages exported; `out/sw.js` generated (`v2` versioned caches + `/sw-kill.js` kill switch).
- **Technical SEO Gate (`npm run seo:check`):** Passed (28 indexable pages + 4 `noindex` under-development pages validated, `robots.txt`, `sitemap.xml`, `Organization`/`WebSite`/`BreadcrumbList`/`WebApplication`/`FAQPage` JSON-LD).
- **Lighthouse CI Gate (`npm run lhci`):** Passed across `/`, `/tools`, `/tools/merge-pdf`, `/tools/compress-pdf`, `/tools/pdf-to-word` (`Performance >= 90`, `LCP <= 2500 ms`, `Max FID <= 200 ms`, `CLS <= 0.1`, initial JS gzip within `AUDIT.md` budget).
- **24-Tool Smoke + Zero-Upload Guard (`npm run smoke`):**
  - **Chromium Desktop:** 24/24 passed (`20` `downloaded`, `4` `expected-disabled`, `zeroUploads: true`).
  - **Chromium Mobile (`390x844`):** 24/24 passed (`20` `downloaded`, `4` `expected-disabled`, `zeroUploads: true`).
  - **Firefox & WebKit:** Skipped locally (binaries not installed in offline sandbox); configured and enabled in `.github/workflows/ci.yml` (`SMOKE_BROWSERS=chromium,firefox,webkit`).

## 4. Rollback
- See `ROLLBACK.md` for per-commit revert commands, CDN cache purge steps, and the `/sw-kill.js` / `NEXT_PUBLIC_SW_KILL=1` Service Worker kill switch.
