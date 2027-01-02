# convertonlinething — Release Checklist

**Date:** 2027-01-02

- [x] `pnpm -r typecheck` passed (`5/5` packages, `0` errors)
- [x] `pnpm test:unit` passed (`47/47` files, `172/172` tests)
- [x] `@convertonlinething/web` production build passed (`80/80` static routes)
- [x] Processor Docker image builds and runs on Render (`https://parisarlekhan.onrender.com`)
- [x] Live `/v1/health` returns `HTTP 200` (`ffmpeg`, `ffprobe`, `imagemagick`, `tempWritable` all `true`)
- [x] Live CORS allows `https://www.devsaathilabs.com`
- [x] `NEXT_PUBLIC_PROCESSOR_URL` set on Vercel `convertonlinething` project and redeployed (`READY`)
- [x] `sitemap.xml` includes only `/convertonlinething`, `/convertonlinething/tools`, and the `15` `available` tools
- [x] All `59` non-live tool pages return `robots: { index: false, follow: true }`
- [x] Download token preserved across SSE and polling fallback (`c4320e5`)
- [ ] Push local hardening fixes (`server.ts` global error handler & CORS `cb(null, false)`, `inspect.ts` video limit) and redeploy Render
- [ ] Run `tests/integration` inside Docker container with real FFmpeg/ImageMagick fixtures
- [ ] Smoke-test live conversion + download on mobile viewport on `https://www.devsaathilabs.com/convertonlinething`
- [ ] Submit `https://www.devsaathilabs.com/convertonlinething/sitemap.xml` in Google Search Console & Bing Webmaster Tools
