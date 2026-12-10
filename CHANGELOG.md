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
