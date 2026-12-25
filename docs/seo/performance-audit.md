# Performance & Core Web Vitals Audit — DevSaathi Labs

**Branch:** `chore/on-site-seo-foundation-v2`  
**Measurement Tool:** Local `npm run lhci` (`node scripts/lhci-check.mjs`) serving the production static export (`out/`) with Brotli/Gzip compression, security headers, and Lighthouse mobile 4G throttling.

> **Note:** These are **local lab measurements** against `out/` on `127.0.0.1`, not real-user CrUX field data.

---

## 1. Lighthouse Mobile 4G Throttled Results (Post-Change)

| Route | Perf Score | SEO Score | LCP (ms) | CLS | Max Potential FID (ms) | JS Gzip (KB) | Budget (KB) | Pass |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `/` | 100 | 100 | 1127 | 0 | 80 | 156.4 | 165 | Yes |
| `/tools` | 100 | 100 | 1214 | 0 | 75 | 161.2 | 170 | Yes |
| `/tools/merge-pdf` | 100 | 100 | 1243 | 0 | 85 | 160.4 | 165 | Yes |
| `/tools/compress-pdf` | 100 | 100 | 1280 | 0 | 66 | 160.4 | 165 | Yes |
| `/tools/pdf-to-word` | 100 | 100 | 1233 | 0 | 62 | 160.4 | 165 | Yes |

## 2. Web Vitals & Canonical Probe (`lhci-check.mjs`)

| Route | Canonical | `seoOk` | LCP (ms) | CLS | INP (ms) |
| --- | --- | --- | ---: | ---: | --- |
| `/` | `https://www.devsaathilabs.com` | `true` | 1032 | 0 | `n/a` |
| `/tools` | `https://www.devsaathilabs.com/tools` | `true` | 400 | 0 | `n/a` |
| `/tools/merge-pdf` | `https://www.devsaathilabs.com/tools/merge-pdf` | `true` | 248 | 0 | `n/a` |
| `/tools/compress-pdf` | `https://www.devsaathilabs.com/tools/compress-pdf` | `true` | 200 | 0 | `n/a` |
| `/tools/pdf-to-word` | `https://www.devsaathilabs.com/tools/pdf-to-word` | `true` | 296 | 0 | `n/a` |

## 3. SEO & Content Changes' Impact on Performance
- All server-rendered SEO additions (JSON-LD blocks on `/smart-assignment`, `/vidcompressor`, `/vidcompressor/privacy`, `/offers/all`, `/offers/category`, and the static `<StudoStaticGuide />` / VidCompressor explanation sections) are pure static HTML/CSS with zero additional third-party scripts or runtime client bundle bloat.
- `lhci-check.mjs` also verified `[SW] Kill-switch status on /tools: { killSwitchStatus: 200, swRegistered: false }`.

## 4. Remaining Limitations
- `lhci-check.mjs` currently benchmarks `/`, `/tools`, `/tools/merge-pdf`, `/tools/compress-pdf`, and `/tools/pdf-to-word`. It does not yet include `/offers` or `/vidcompressor` in its automated Lighthouse route list.
- Real-user field data (CrUX / Search Console Core Web Vitals) can only be observed after deployment and live traffic.
