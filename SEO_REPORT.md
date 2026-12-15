# SEO & Search Visibility Report — DevSaathi Labs

## Phase 0: Audit (Baseline & Findings)

### 1. Framework, Rendering & Hosting
- **Framework:** Next.js `16.5.1` (App Router, `output: 'export'` static HTML export in `next.config.js`).
- **Hosting:** Vercel (`Server: Vercel`, `X-Vercel-Cache: HIT`).
- **Product hosting architecture:** Products are hosted as paths on the main domain (`/tools` for ParisarLekhan, `/offers` for Studo), which concentrates domain authority on one site.
- **Rendering mode per page:**
  - `/` (Home), `/about`, `/contact`, `/feedback`, `/privacy`, `/terms`, `/tools`, `/tools/[tool]` (20 live + 4 `noindex` under-development), `/smart-assignment`, `/offers/how-we-verify`, `/offers/report`: Static HTML (`SSG`/`Static`) — main headings, body copy, links, and metadata are present in initial HTML.
  - `/offers`, `/offers/all`, `/offers/category`: Static HTML shell (`<Suspense fallback>`) renders the page `<h1>` and intro text in initial HTML, while offer cards load client-side from Supabase.
  - `/offers/detail` (**Critical**): Static shell for `?slug=...` only renders `"Retrieving offer details..."` in initial HTML because offer data is fetched client-side; currently listed in `sitemap.xml` even though `/offers/detail` without `?slug=` is not a standalone offer page.
  - `/admin/offers`: Client-side admin dashboard (`noindex`).

### 2. Current Technical & On-Page State
| Check | Current State | Severity |
| --- | --- | --- |
| Canonical host vs live redirect | Live Vercel `https://devsaathilabs.com` `308`-redirects to `https://www.devsaathilabs.com/`, but `SITE_CONFIG.canonicalUrl` is `https://devsaathilabs.com` (and `public/_redirects` redirects `www` -> apex). Every canonical, `og:url`, `robots.txt`, and `sitemap.xml` URL points to the redirecting apex host. | **Critical** |
| Single source of truth (`lib/seo.js`) | Does not exist; `SITE_CONFIG` in `src/config/site.js` is ParisarLekhan-centric (`name: 'ParisarLekhan'`), and metadata/JSON-LD are scattered. | **High** |
| `robots.txt` | Only `User-Agent: * / Allow: / / Disallow: /admin/`. Missing `?q=` / `/api/` rules and explicit AI crawler rules (`OAI-SearchBot`, `GPTBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`, `Applebot-Extended`). | **Medium** |
| `sitemap.xml` | Includes `/offers/detail` (parameterized shell) and `/offers/report`; uses static hardcoded `2026-12-10` `lastmod` and apex hostname. | **High** |
| Preview/staging `noindex` | No explicit `X-Robots-Tag: noindex` rule for preview hosts in `vercel.json` / `next.config.js` (relies on Vercel default). | **Medium** |
| Titles & descriptions | Several titles/descriptions use ParisarLekhan defaults or lack `"DevSaathi Labs"` brand consistency. | **Medium** |
| Favicons & Web Manifest | `favicon.ico`, `favicon.svg`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png` exist, but `manifest.webmanifest` is missing and no 48x48 / 192x192 / 512x512 manifest icons are declared. | **Medium** |
| Structured Data (JSON-LD) | Home `Organization` lacks `@id`, `alternateName` variants, `description`, `slogan`, `contactPoint`, and `512x512` `ImageObject` logo. `WebSite` lacks `alternateName`, `publisher`, and `inLanguage`. Inner pages lack `@id` entity graph links, `AboutPage`, `ContactPage`, `SoftwareApplication` for Studo, and `BreadcrumbList` on Studo/About/Contact. | **High** |
| Content / AEO / AI SEO | About page (`/about`) is ParisarLekhan-specific rather than company-wide DevSaathi Labs; no visible "What is DevSaathi Labs?" answer block, no company FAQ, no `/llms.txt`, no IndexNow key, and no `CONTENT_PLAN.md`. | **High** |

### 3. Lighthouse Baseline (from `BASELINE.json`, Mobile 4G Throttling)
| Route | Performance | Accessibility | Best Practices | SEO | LCP | CLS |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | 100 | 100 | 100 | 100 | 1066 ms (RUM 508 ms) | 0 |
| `/tools` | 100 | 99 | 100 | 100 | 1262 ms (RUM 248 ms) | 0 |
| `/tools/merge-pdf` | 100 | 98 | 100 | 100 | 1294 ms (RUM 128 ms) | 0 |

---

## Phase 1: Technical SEO (Foundation)

### Changes Applied
- Created [src/lib/seo.js](src/lib/seo.js) as the single source of truth for `SITE_URL` (`https://www.devsaathilabs.com`, matching Vercel's live `308` apex-to-`www` redirect), `IS_PREVIEW_DEPLOYMENT`, `COMPANY_FACTS`, `PRODUCT_FACTS`, `AI_CRAWLERS`, `ROUTE_LAST_MODIFIED`, `PAGE_SEO`, and JSON-LD builders.
- Updated [src/config/site.js](src/config/site.js) to derive `canonicalUrl`, `supportEmail`, `description`, `tagline`, and `buildPageMetadata` from `src/lib/seo.js`, including automatic `noindex, nofollow` on preview/staging (`VERCEL_ENV === 'preview'` or `NEXT_PUBLIC_NOINDEX === '1'`).
- Updated [public/_redirects](public/_redirects) so apex `devsaathilabs.com/*` redirects to `https://www.devsaathilabs.com/:splat` consistently across Cloudflare/Netlify and Vercel.
- Updated [src/app/robots.js](src/app/robots.js) to allow `/` for `*`, `Googlebot`, `Bingbot`, and AI crawlers (`OAI-SearchBot`, `GPTBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`, `Applebot-Extended`), disallow `/admin/`, `/api/`, and `/*?*q=`, and point `Sitemap` to `https://www.devsaathilabs.com/sitemap.xml`. *(Note: blocking AI crawlers reduces visibility in AI answers; defaulting to allow.)*
- Updated [src/app/sitemap.js](src/app/sitemap.js) to read `SITE_URL` and per-route `lastmod` dates from `src/lib/seo.js`, and excluded `/offers/detail` (parameterized client-only shell), `/offers/report`, `/admin/`, and under-development `noindex` tool pages.
- Marked `/offers/detail` and `/offers/report` as `noindex, follow` and added Studo URL hygiene in [src/components/offers/offers-directory-client.jsx](src/components/offers/offers-directory-client.jsx) (`noindex, follow` + base canonical for `?q=` or filtered views; self-canonical for `?page=2+`; base canonical for page 1).
- Updated [scripts/validate-seo.mjs](scripts/validate-seo.mjs) to read `SITE_URL` from `src/lib/seo.js`.
