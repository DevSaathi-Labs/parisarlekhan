# Rollback & Emergency Recovery Guide

## 1. Reverting Commits on `safety-net-baseline`

Each step on `safety-net-baseline` was committed cleanly and can be reverted individually or as a range without touching `main` or `parisarlekhan-n`:

| Commit | Scope | Exact Revert Command |
| --- | --- | --- |
| `3752327` | Lean PDF outputs, metadata stripping, `NOTES.md`, & `pdf.js` tests | `git revert 3752327` |
| `d345f13` | Below-the-fold tool guides, FAQs, & `FAQPage` JSON-LD | `git revert d345f13` |
| `c218d17` | Unified `DevSaathi Labs` brand, `noindex` for under-dev tools, related links, JSON-LD, & SEO CI gate | `git revert c218d17` |
| `cc4abfb` | Delivery headers, WebP/OG assets, SVG sprite, & Workbox SW v2 | `git revert cc4abfb` |
| `c228257` | Lighthouse & Core Web Vitals baseline (`BASELINE.json`, `BASELINE.md`) | `git revert c228257` |
| `b2070c7` | 24-tool Playwright smoke suite & zero-upload network guard | `git revert b2070c7` |
| `4ec65be` | `ARCHITECTURE.md` & `CHANGELOG.md` | `git revert 4ec65be` |

To roll back the entire `safety-net-baseline` branch at once:
```bash
git checkout parisarlekhan-n
```

---

## 2. Purging the CDN Cache

### Cloudflare Pages
1. Open **Cloudflare Dashboard -> Caching -> Configuration -> Purge Cache**.
2. Click **Purge Everything** (or purge `/`, `/tools`, `/tools/*`, `/sw.js`, `/sitemap.xml`).
3. Because HTML uses `Cache-Control: public, max-age=0, must-revalidate` and `/_next/static/*` uses content hashes, purging HTML + `/sw.js` takes effect immediately.

### Vercel
1. Trigger a redeploy of the previous known-good deployment in **Vercel Dashboard -> Deployments -> Promote to Production**, or run:
   ```bash
   vercel rollback <deployment-url>
   ```
2. Vercel automatically invalidates edge cache for the promoted deployment.

---

## 3. Disabling the Service Worker (Kill Switch)

If returning users ever experience stale cached assets:

### Option A — Build-time Kill Switch (`NEXT_PUBLIC_SW_KILL=1`)
```bash
NEXT_PUBLIC_SW_KILL=1 npm run build
```
`scripts/generate-sw.mjs` replaces `out/sw.js` with a self-unregistering worker that calls `self.skipWaiting()`, deletes every `CacheStorage` entry, calls `self.registration.unregister()`, and reloads controlled windows.

### Option B — Standalone `/sw-kill.js`
Serve or load `/sw-kill.js` (`public/sw-kill.js`) to immediately unregister all active Service Workers and clear all caches on the client.
