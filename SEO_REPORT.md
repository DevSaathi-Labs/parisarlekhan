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

---

## Phase 2 & 3: On-Page SEO, Entity Definition & Structured Data (JSON-LD)

### Changes Applied
- **Titles & Descriptions:** Updated Home (`/`), ParisarLekhan (`/tools`), Studo (`/offers`), About (`/about`), and Contact (`/contact`) to read from `PAGE_SEO` in [src/lib/seo.js](src/lib/seo.js).
- **Product Name in `<h1>`:**
  - `/tools`: `All PDF & Document Tools` -> `ParisarLekhan PDF & Document Tools` ([src/components/tools/tools-directory-client.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/tools/tools-directory-client.jsx))
  - `/offers`: `Find offers worth claiming.` -> `Studo: Find student offers worth claiming.` ([src/app/offers/page.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/app/offers/page.jsx), [src/components/offers/offers-directory-client.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/offers/offers-directory-client.jsx))
- **Favicons, Brand Assets & Web Manifest:** Added [public/manifest.webmanifest](file:///d:/OneDrive/Desktop/parisarlekhan/public/manifest.webmanifest) (`name: "DevSaathi Labs"`, `short_name: "DevSaathi Labs"`, `theme_color: "#000000"`, `48x48`, `180x180`, `512x512` icons), linked in [src/app/layout.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/app/layout.jsx), and added [public/logo-512.png](file:///d:/OneDrive/Desktop/parisarlekhan/public/logo-512.png).
- **JSON-LD Entity Graph:**
  - Home (`/`): `Organization` (`@id: https://www.devsaathilabs.com/#organization`, `alternateName` variants, `slogan`, `contactPoint`, `512x512` `ImageObject` logo) + `WebSite` (`@id: https://www.devsaathilabs.com/#website`, `publisher: { '@id': ... }`, `inLanguage: "en"`).
  - `/tools` & `/offers`: `SoftwareApplication` (`price: "0"`, `priceCurrency: "INR"`, `publisher: { '@id': ... }`, no fake ratings) + `BreadcrumbList`.
  - `/about` & `/contact`: `AboutPage` / `ContactPage` referencing `ORG_ENTITY_ID` + `BreadcrumbList`.

---

## Phase 4 & 5: Content SEO, AEO & AI Discovery

### Changes Applied
- Updated [src/app/about/page.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/app/about/page.jsx) with a visible **"What is DevSaathi Labs?"** standalone answer block, links to ParisarLekhan (`/tools`) and Studo (`/offers`), contact email (`feedback.devsaathilabs@gmail.com`), and a 6-question company **FAQ** with matching `FAQPage` JSON-LD. *(Note: Google limits `FAQPage` rich results to select authoritative domains; this markup improves machine readability.)*
- Created [CONTENT_PLAN.md](file:///d:/OneDrive/Desktop/parisarlekhan/CONTENT_PLAN.md) with 10 editorial guide outlines and a guarded programmatic SEO design (`NEXT_PUBLIC_ENABLE_OFFER_LANDING_PAGES=false` by default).
- Created [public/llms.txt](file:///d:/OneDrive/Desktop/parisarlekhan/public/llms.txt) summarizing DevSaathi Labs, ParisarLekhan, Studo, and canonical URLs. *(Note: no major search engine has confirmed `llms.txt` as a ranking factor.)*

---

## Phase 6–11: Mobile, International, Images, Off-Page, Non-Applicable Sections & Guardrails

### Intentionally Not Implemented (Phase 10)
- **E-commerce SEO:** No checkout or retail product catalogue; offer data is modeled via `SoftwareApplication` and guarded programmatic design.
- **News SEO:** DevSaathi Labs is not a news publisher.
- **Local SEO:** No physical storefront open to the public (`[TO CONFIRM]` if an office address is added later).
- **Enterprise SEO:** Not at enterprise scale; `src/lib/seo.js` + `npm run seo:check` provide single-source governance.

### Open Decisions & `[TO CONFIRM]` Facts for Owner
- **Unknown facts (left out, not invented):** Founding date, founder names, physical office address, social profile URLs (`sameAs` omitted until real URLs exist).
- **AI Crawler Policy:** Currently defaulting to **Allow** for `OAI-SearchBot`, `GPTBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`, `Applebot-Extended` in `src/app/robots.js` (blocking them reduces AI answer visibility).
- **IndexNow & Bing Webmaster Tools:** Register `https://www.devsaathilabs.com` in Bing Webmaster Tools and add an IndexNow key file if instant Bing/AI indexing is desired.
- **VideoObject recommendation:** If a product demo video is published later, embed it with `VideoObject` JSON-LD, a visible transcript, and a video sitemap entry.
- **Subdomain vs Path Hosting:** Products remain on paths (`/tools`, `/offers`), concentrating authority on one domain.

### Guardrails & Validation
- Updated [lighthouserc.json](file:///d:/OneDrive/Desktop/parisarlekhan/lighthouserc.json) to enforce `categories:seo >= 1.0` and `categories:accessibility >= 0.95`.
- Created [SEO.md](file:///d:/OneDrive/Desktop/parisarlekhan/SEO.md) developer guide.
- **Validations:** `npm run build` (50 static pages + `out/sw.js (v3)`), `npm run seo:check` (`PASSED: 38 indexable pages + 4 noindex pages validated`), `npm run lint` (0 errors), `npx vitest run tests/unit/chunk-error.test.js tests/unit/home-landing.test.js` (17/17 passed).
