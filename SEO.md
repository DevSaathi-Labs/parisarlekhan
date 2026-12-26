# Developer SEO Guide (`SEO.md`)

## Single Source of Truth
All brand facts, canonical URLs, product facts, route `lastmod` dates, metadata defaults, and JSON-LD builders live in `src/lib/seo.js`.
- **Never** hard-code `devsaathilabs.com`, company descriptions, or duplicate JSON-LD schemas in individual page files.
- `src/config/site.js` (`buildPageMetadata`) reads `SITE_URL` and `IS_PREVIEW_DEPLOYMENT` from `src/lib/seo.js`.

## Adding a New Page
1. Add route metadata (`title`, `description`, `path`) to `PAGE_SEO` and a real `lastmod` date (`YYYY-MM-DD`) to `ROUTE_LAST_MODIFIED` in `src/lib/seo.js`.
2. Export `metadata` using `buildPageMetadata(...)` in the page file.
3. Ensure the page renders **exactly one `<h1>`**, has no skipped heading levels (`h1` -> `h3`), and includes its main content in the static HTML.
4. Add the route to `src/app/sitemap.js` (only if indexable; never add `noindex` or parameterized `?` routes).
5. Run `npm run build && npm run seo:check` before committing.

## Ground Rules
- White-hat only: no keyword stuffing, no hidden text, no fake ratings/reviews, no unverified claims.
- Keep `alternateName` spelling variants strictly inside JSON-LD (`buildOrganizationJsonLd` / `buildWebSiteJsonLd`), never stuffed into visible copy.
- Outbound third-party offer links must use `rel="noopener noreferrer"` (plus `rel="sponsored"` if commercial/affiliate in the future). Never `nofollow` internal links.
- Preview/staging builds must set `VERCEL_ENV=preview` or `NEXT_PUBLIC_NOINDEX=1` so they remain `noindex, nofollow`.
