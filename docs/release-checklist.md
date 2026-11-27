# ParisarLekhan Production Release Checklist

**Target Version**: v1.0.0 Public Release  
**Platform Architecture**: Static Single-Page & Pre-Rendered Next.js Application (100% Client-Side Processing)  
**Hosting Model**: Static Jamstack / Object Storage CDN (e.g. Vercel, Netlify, Cloudflare Pages, GitHub Pages)  

---

## 1. Pre-Deployment Verification

- [x] **Package Lock Integrity**: Verified clean install builds using standard lockfile without missing or floating dependencies.
- [x] **Unit & Integration Test Suite**: 56/56 passing tests across all 8 test suites.
- [x] **Linter Cleanliness**: Zero ESLint warnings or errors (`npm run lint`).
- [x] **Static Build Compilation**: 22/22 static HTML routes generated without build-time errors (`npm run build`).
- [x] **Zero Cloud Upload Code**: Audited codebase for absence of document upload endpoints, third-party tracking beacons, or file transfers.
- [x] **PDF Worker Asset**: Local pinned worker bundled under `public/workers/pdf.worker.min.mjs` (avoiding third-party CDN supply chain risks).
- [x] **SEO & Metadata**: Valid `sitemap.xml`, `robots.txt`, `favicon.svg`, Open Graph tags, and Twitter Cards configured.
- [x] **Truth in Capabilities**: Protect PDF clearly flagged as `unavailable` with cryptographic disclosure; Compress PDF honestly disclaims structural stream limits.

---

## 2. Hosting & Infrastructure Configuration

- [ ] **HTTPS Enforcement**: Ensure hosting provider mandates automatic TLS/HTTPS redirection.
- [ ] **Custom Domain / Canonical URL**: Update `canonicalUrl` in `src/config/site.js` and `next.config.js` with the real registered production domain before pointing DNS.
- [ ] **Free Tier Commercial Terms**: Confirm selected hosting platform terms permit public/commercial distribution (e.g., Cloudflare Pages, GitHub Pages, or appropriate Vercel/Netlify tier).
- [ ] **Security Headers (Recommended CDN Configuration)**:
  - `Content-Security-Policy`: `default-src 'self'; script-src 'self' 'unsafe-eval'; worker-src 'self' blob:; object-src 'none'; frame-ancestors 'none';`
  - `X-Content-Type-Options`: `nosniff`
  - `X-Frame-Options`: `DENY`
  - `Referrer-Policy`: `strict-origin-when-cross-origin`
- [ ] **MIME Types**: Ensure `.mjs` files (for `pdf.worker.min.mjs`) are served with `text/javascript` or `application/javascript`.

---

## 3. Post-Deployment Smoke Verification (Against Live Production URL)

Execute the following manual smoke tests once deployed to the live URL:

1. **Homepage & Tool Directory**:
   - Verify `/` and `/tools` load cleanly without console errors.
   - Verify favicon renders in browser tab.
2. **Local Worker & Canvas Initialization**:
   - Open `/tools/merge-pdf` and drop a sample 2-page PDF.
   - Confirm thumbnail preview renders via local worker without CDN fallbacks or CORS blocks.
3. **Core Operation Execution**:
   - Run a test Merge on 2 PDF files. Verify instant browser download.
   - Run a test Split on a multi-page PDF. Verify extracted pages open in independent viewer.
   - Run a test Images-to-PDF on a PNG. Verify aspect ratio is maintained.
4. **Defensive Boundaries**:
   - Try dropping a 0-byte or corrupted `.pdf` file. Confirm user-friendly error message (`ERR_EMPTY_FILE` or `ERR_INVALID_SIGNATURE`) displays gracefully.
   - Open `/tools/protect-pdf`. Confirm clear unavailable notice displays with educational rationale.
5. **Feedback & Contact**:
   - Open `/feedback`. Confirm form operates without error and clipboard copy works.
6. **404 Handling**:
   - Navigate to `/non-existent-route`. Verify custom branded 404 page loads with return button.

---

## 4. Rollback & Maintenance Plan

- Because ParisarLekhan is 100% static with zero database migrations or persistent server state, rollback is instantaneous: revert to the prior Git commit or re-deploy the previous static asset build.
