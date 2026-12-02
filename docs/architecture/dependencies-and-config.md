# Dependencies, Configuration, Security, and Privacy Architecture

This document inventories every project dependency, build setting, runtime requirement, and verified security/privacy boundary in ParisarLekhan.

---

## 1. Direct Dependency Inventory

Every package declared in [`package.json`](../../package.json) was audited against imports across `src/`:

| Package | Version | Type | Where Imported | Actual Purpose in Project | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`next`** | `^15.1.7` | Production | Core framework | App Router, static site generation, routing (`next/navigation`) | **Active** |
| **`react`** | `^19.0.0` | Production | Core framework | UI component rendering, state hooks (`useState`, `useEffect`, `useRef`, `useMemo`) | **Active** |
| **`react-dom`** | `^19.0.0` | Production | Core framework | Browser DOM mounting | **Active** |
| **`pdf-lib`** | `^1.17.1` | Production | `src/operations/*`, `src/components/operations/*` | Vector document composition, merging, splitting, page box manipulation (`CropBox`), page rotation, vector text & image stamping | **Active** |
| **`pdfjs-dist`** | `^4.10.38`| Production | `src/utils/pdf-loader.js`, `src/utils/file-validator.js`, `src/operations/office/*` | PDF parsing, thumbnail and canvas rasterization, text position and bounding box extraction for Office conversion | **Active** |
| **`jszip`** | `^3.10.2` | Production | `src/operations/pdf-to-images.js`, `src/operations/office/*` | Packages multiple rendered images into `.zip` archives; packages OpenXML XML parts into valid `.docx`, `.pptx`, and `.xlsx` files | **Active** |
| **`eslint`** | `^9.20.1` | Dev | CLI / Tooling | Code quality and linting | **Active** |
| **`eslint-config-next`**| `^15.1.7` | Dev | `eslint.config.mjs` | Standard Next.js linting rules | **Active** |
| **`vitest`** | `^3.2.7` | Dev | `vitest.config.js`, `package.json` | Unit and integration test runner | **Active** |

### Dependency Overlap Analysis
- **`pdf-lib` vs. `pdfjs-dist`**:
  These two libraries serve complementary, non-overlapping functions:
  - `pdfjs-dist` (by Mozilla) is an engine for **reading, parsing, and rendering** PDFs onto HTML5 Canvas, extracting text layouts, and generating thumbnails. It cannot write or modify PDF binary streams.
  - `pdf-lib` is an engine for **creating, modifying, and serializing** vector PDF binary streams. It cannot render PDF pages to pixels on an HTML5 canvas.
  Both are necessary and strictly partitioned in this architecture.

---

## 2. Configuration & Runtime Environment

### 2.1 Runtime & Browser Requirements
- **Node.js**: Minimum `v18.18.0` (required by Next.js 15). Tested and verified on `v22.19.0`.
- **Browsers**: Modern evergreen browsers supporting Web Workers, HTML5 Typed Arrays, and Canvas 2D:
  - Google Chrome / Chromium-based browsers (v90+)
  - Mozilla Firefox (v90+)
  - Microsoft Edge (v90+)
  - Apple Safari (v15+)

### 2.2 Package Manager & Lockfile
- **Package Manager**: `npm` (v10+).
- **Lockfile**: [`package-lock.json`](../../package-lock.json) (lockfileVersion 3).

### 2.3 Build Scripts
```bash
npm run dev     # Starts local development server on http://localhost:3000
npm run build   # Compiles Next.js application into static export directory (out/)
npm run start   # Attempts Next.js server start (Blocked: output: 'export' requires static host)
npm run lint    # Runs ESLint checks across src/
npm test        # Runs all 22 Vitest test suites (199 tests)
```

### 2.4 Styling & Design Tokens
- Pure **CSS Modules** (`*.module.css`) scoped per component.
- Central design tokens defined as CSS Custom Properties in [`src/app/globals.css`](../../src/app/globals.css):
  - Theme colors: `--color-primary` (`#2563eb`), `--color-bg-base`, `--color-bg-surface`, `--color-text-main`, `--color-border`.
  - Border radii: `--radius-sm` (4px), `--radius-md` (8px), `--radius-lg` (12px).
  - Responsive breakpoints managed via standard media queries (`@media (max-width: 768px)`).

### 2.5 Assets
- Icons: Rendered locally via inline SVGs in [`src/components/common/icon.jsx`](../../src/components/common/icon.jsx). Zero external font or icon stylesheets.
- PDF Worker: Static bundle pinned locally in [`public/workers/pdf.worker.min.mjs`](../../public/workers/pdf.worker.min.mjs).

### 2.6 Environment Variables
- **`NODE_ENV`**: Standard Node environment string (`'production'` vs `'development'`). Used in [`src/utils/logger.js`](../../src/utils/logger.js#L8) to silence console logging in production builds.
- **No private API keys, database credentials, or secret tokens exist in the repository.**

### 2.7 Deployment Configuration
- Configured in [`next.config.js`](../../next.config.js) with `output: 'export'`.
- Running `npm run build` compiles 37 self-contained HTML files and JavaScript chunks into the `/out` directory.
- Can be deployed to any static web host, object storage bucket, or CDN (GitHub Pages, Cloudflare Pages, AWS S3/CloudFront, Netlify, Vercel Static) without a Node.js server.

---

## 3. Verified Security, Privacy, and Reliability

### 3.1 Zero Server Uploads & Network Traffic
- **Network Calls**: Audit of network requests confirms that after static asset delivery, **zero outbound fetch, XMLHttpRequest, WebSocket, or Beacon requests are made.**
- **No Upload Endpoints**: The application has no `/api` routes, server actions, or backend receivers.

### 3.2 Telemetry & Analytics
- **Zero Third-Party Telemetry**: There is no Google Analytics, Segment, Sentry, Mixpanel, Facebook Pixel, or tracking script in the repository.
- **Feedback Submissions**: The Beta Feedback form (`/feedback`) utilizes a `mailto:` link or clipboard copy mechanism, preventing server logging.

### 3.3 File Validation & Memory Protection
- **Magic Bytes Verification**: Input files are verified against binary signatures (`%PDF-`, PNG, JPEG, WebP) in [`src/utils/file-validator.js`](../../src/utils/file-validator.js).
- **Concurrency Guard**: Limits concurrent heavy background jobs to **1 per tab** via [`src/utils/concurrency-guard.js`](../../src/utils/concurrency-guard.js) to prevent UI thread lockup.
- **Batch Ceilings**: Files over 50 MB or combined batches over 100 MB are rejected before loading into memory.
- **Object URL Revocation**: Blob URLs created for downloading are revoked within 200ms via `URL.revokeObjectURL` in [`src/utils/download-helper.js`](../../src/utils/download-helper.js).

### 3.4 Untrusted HTML Sanitization
In [`src/operations/html-to-pdf.js`](../../src/operations/html-to-pdf.js):
- User-supplied HTML is sanitized to strip `<script>`, `<iframe>`, `<object>`, `<embed>`, `<base>`, inline event handlers (`onclick`, `onload`, `onerror`), and pseudo-protocols (`javascript:`, `vbscript:`).
- HTML previews are rendered inside a sandboxed iframe with restricted permissions.

### 3.5 Password-Protected Document Handling
- In [`src/utils/file-validator.js`](../../src/utils/file-validator.js) (`inspectPdfStructure`) and [`src/operations/pdf-to-office.js`](../../src/operations/pdf-to-office.js), encrypted PDFs are detected immediately.
- The application raises an `AppError.unsupported('PDF is password-protected')` rather than hanging or attempting unverified cracking.
