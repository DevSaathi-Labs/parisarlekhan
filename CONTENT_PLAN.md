# DevSaathi Labs Content Plan

## Editorial Guides (Publish Gradually, Only When Facts Are Ready)

| # | Guide Title | Target Question | Outline | Product |
| --- | --- | --- | --- | --- |
| 1 | How to get student discounts in India with your college ID | How do Indian students verify eligibility for software and SaaS discounts? | 1. Accepted ID types (.edu/.ac.in email, ID card, SheerID/UNiDAYS) 2. Common pitfalls (international cards, region limits) 3. Checking official terms | Studo |
| 2 | How to edit a PDF without installing software | How can I edit, merge, or reorder PDF pages safely in a browser? | 1. Browser-local processing vs server uploaders 2. Step-by-step workflow 3. Limits of browser engines | ParisarLekhan |
| 3 | How to compress a PDF without losing readable text | Why do some PDF compressors blur text and how to avoid it? | 1. Image recompression vs vector text 2. Checking byte savings 3. Verifying output | ParisarLekhan |
| 4 | How to prepare a college assignment PDF from photos and docs | How do I combine scanned notes and PDFs into one clean submission file? | 1. Importing images & PDFs 2. Reordering & orienting pages 3. Pre-submission checks | ParisarLekhan (Smart Assignment) |
| 5 | Student verification methods explained: SheerID vs UNiDAYS vs college email | What verification provider does each company use for student offers? | 1. Direct .edu/.ac.in verification 2. Third-party portals 3. What to do if your college isn't listed | Studo |
| 6 | Why we process PDFs in your browser instead of uploading them | Is it safe to upload sensitive IDs or bank statements to online PDF sites? | 1. Network/storage exposure 2. How HTML5 File API & WebAssembly work locally 3. Honest trade-offs (e.g., AES-256) | ParisarLekhan |
| 7 | How to convert PDF pages to JPG or PNG for forms and portals | What resolution and format should I use for Indian exam/scholarship portals? | 1. JPG vs PNG 2. DPI & file size limits 3. Exporting locally | ParisarLekhan |
| 8 | Free developer tools for students in India | Which developer tools offer verified free student tiers in India? | 1. Eligibility rules 2. Renewal terms 3. Official claim links | Studo |
| 9 | How to split and extract specific pages from a large PDF | How do I extract only the pages I need from a textbook or report? | 1. Page range syntax 2. Visual selection 3. Saving locally | ParisarLekhan |
| 10 | How Studo verifies student offers and handles expired deals | How do I know if a student discount is still active? | 1. Official primary sources 2. Verification states 3. Reporting changed terms | Studo |

## Guarded Programmatic SEO Design (Feature Flag: OFF by Default)
- **Feature Flag:** `NEXT_PUBLIC_ENABLE_OFFER_LANDING_PAGES=false` (default OFF).
- **Proposed Routes:** `/offers/[slug]` or `/offers/brand/[brand]` (currently `/offers/detail?slug=...` is `noindex, follow` and excluded from `sitemap.xml`).
- **Quality Gate (must pass before indexing):**
  1. Unique, verified offer details, eligibility criteria, verification method, and real `last_checked_at` date from Supabase.
  2. Official HTTPS claim URL verified working.
  3. No template-swapped filler prose; pages with incomplete fields stay `noindex` and out of `sitemap.xml`.
