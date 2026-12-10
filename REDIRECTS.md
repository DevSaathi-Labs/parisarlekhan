# Redirects

Canonical host: `https://devsaathilabs.com` (apex, HTTPS, no trailing slash).

| Source | Target | Status | Configured In |
| --- | --- | :---: | --- |
| `http://devsaathilabs.com/*` | `https://devsaathilabs.com/:splat` | `301` | `public/_redirects` (Cloudflare/Netlify) |
| `http://www.devsaathilabs.com/*` | `https://devsaathilabs.com/:splat` | `301` | `public/_redirects` (Cloudflare/Netlify) |
| `https://www.devsaathilabs.com/*` | `https://devsaathilabs.com/:splat` | `301` | `public/_redirects`, `vercel.json` |
| Trailing slash `/tools/` | `/tools` | `308` | `vercel.json` (`trailingSlash: false`, `cleanUrls: true`) |
