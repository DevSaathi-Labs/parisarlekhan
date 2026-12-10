# ParisarLekhan / DevSaathi Labs — Architecture Overview

## 1. Framework & Language
- **Framework:** Next.js `15.x` (`"next": "^15.1.7"`, observed build `15.5.29`) with App Router (`src/app/`)
- **UI Library:** React `19.0.0` (`react`, `react-dom`)
- **Language:** JavaScript / JSX (`jsconfig.json` with `@/*` -> `./src/*`, no TypeScript)
- **Styling:** CSS Modules (`*.module.css`) + global design tokens in `src/app/globals.css`

## 2. Bundler & Build Pipeline
- **Bundler:** Next.js built-in Webpack bundler (`next build` in `package.json`)
- **Output Mode:** Static HTML Export (`output: 'export'` in `next.config.js`), emitting 38 static routes to `out/`
- **Service Worker:** `workbox-build` (`scripts/generate-sw.mjs`) runs post-build to generate `out/sw.js` precaching the app shell and caching worker/engine chunks on first use
- **Client Engines:**
  - `pdf-lib` (`^1.17.1`) — PDF manipulation in `src/workers/pdf-lib.worker.js`
  - `pdfjs-dist` (`^4.10.38`) — PDF parsing & rendering with pinned worker `public/workers/pdf.worker.4.10.38.min.mjs` and `src/workers/pdfjs-office.worker.js`
  - `fflate` (`^0.8.4`) — Streaming ZIP packaging for DOCX/PPTX/XLSX and multi-file image downloads
  - `tesseract.js` (`^7.0.0`) — Lazy-loaded client-side OCR engine (`src/operations/office/ocr-engine.js`)

## 3. Hosting Platform & Caching Configuration
- **Static Hosting Targets:**
  - **Cloudflare Pages / Netlify:** Configured via `public/_headers` (`Cache-Control: public, max-age=31536000, immutable` for `/_next/static/*`, `/workers/*`, `/fonts/*`, `*.wasm`; `Content-Type: application/wasm` for `*.wasm`)
  - **Vercel:** Configured via `vercel.json` (`cleanUrls: true` and matching immutable/WASM headers)
- **Zero-Server Processing:** All document processing executes 100% locally in the browser; no backend API routes or file-upload servers exist.

## 4. Page Rendering Strategy
- **Static Site Generation (SSG / Static Export):**
  - Static pages (`/`, `/tools`, `/about`, `/contact`, `/feedback`, `/privacy`, `/terms`, `/smart-assignment`) are pre-rendered to static HTML at build time.
  - All 24 tool pages (`/tools/[tool]`) are statically generated via `generateStaticParams()` in `src/app/tools/[tool]/page.jsx` using `TOOLS_REGISTRY` from `src/config/tools.js`.
- **Client-Side Hydration & Lazy Loading:**
  - `src/components/operations/tool-workspace-loader.jsx` dynamically imports only the workspace and engine needed for the active `/tools/[tool]` route.

## 5. SEO, `robots.txt`, `sitemap.xml`, and Meta Tags
- **`robots.txt`:** Generated statically by `src/app/robots.js` (`export const dynamic = 'force-static'`), allowing `/` and referencing `https://devsaathilabs.com/sitemap.xml`.
- **`sitemap.xml`:** Generated statically by `src/app/sitemap.js` (`export const dynamic = 'force-static'`), listing all static routes and all 24 `/tools/<slug>` routes from `TOOLS_REGISTRY`.
- **Meta Tags:** Generated via `SITE_CONFIG` and `buildPageMetadata()` in `src/config/site.js`, root `metadata` in `src/app/layout.jsx` (`metadataBase: new URL('https://devsaathilabs.com')`), static `metadata` exports in `src/app/**/page.jsx`, and `generateMetadata()` in `src/app/tools/[tool]/page.jsx` (canonical, `og:url`, `og:title`, `og:description`, `og:image`, and Twitter cards).
