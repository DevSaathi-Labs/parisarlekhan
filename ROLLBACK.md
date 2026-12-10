# Rollback & Service Worker Kill Switch

## 1. Emergency Service Worker Kill Switch

If returning users ever experience stale assets or broken pages due to a cached Service Worker:

### Option A — Build-time Kill Switch (`NEXT_PUBLIC_SW_KILL=1`)
Rebuild and redeploy with `NEXT_PUBLIC_SW_KILL=1`:
```bash
NEXT_PUBLIC_SW_KILL=1 npm run build
```
`scripts/generate-sw.mjs` replaces `out/sw.js` with a self-unregistering worker that:
1. Calls `self.skipWaiting()` on install.
2. Deletes every `CacheStorage` entry (`caches.keys()`).
3. Calls `self.registration.unregister()` and reloads controlled tabs.

### Option B — Standalone `/sw-kill.js`
Serve or load `/sw-kill.js` (`public/sw-kill.js`), or register `/sw-kill.js` at scope `/` to immediately unregister all active Service Workers and clear all caches.

## 2. Git Rollback Commands

To roll back the entire `safety-net-baseline` branch:
```bash
git checkout parisarlekhan-n
```
To revert a specific commit on `safety-net-baseline`:
```bash
git revert <commit-sha>
```
