# Keyword & Page Strategy — DevSaathi Labs

This document maps user search intent to existing public routes across **DevSaathi Labs**, **ParisarLekhan**, **Studo**, and **VidCompressor**. Seed topics represent observed product capabilities and user needs, not fabricated search-volume or competition metrics.

---

## 1. DevSaathi Labs (Brand & Company)

| Route | Primary Search Intent | Main Topic | Supporting Topics | Target Audience | Key Internal Links | Notes / Constraints |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | Brand & multi-product discovery | DevSaathi Labs | Technology tools for everyday work, browser-based PDF tools, student offers India, browser video compressor | Students, professionals, educators | `/about`, `/tools`, `/offers/all`, `/vidcompressor`, `/privacy`, `/terms` | Preserve "Technology should serve people." positioning; avoid generic SaaS filler. |
| `/about` | Company & product credibility | About DevSaathi Labs | Mission, ParisarLekhan, Studo, VidCompressor, privacy-first browser tools | Journalists, users evaluating trust, search crawlers | `/tools`, `/offers`, `/vidcompressor`, `/contact`, `/privacy` | Must represent all 3 products accurately without fabricating team size, awards, or user counts. |

---

## 2. ParisarLekhan (Browser-Based PDF & Document Toolkit)

| Route | Primary Search Intent | Main Topic | Supporting Topics | Target Audience | Key Internal Links | Notes / Constraints |
| --- | --- | --- | --- | --- | --- | --- |
| `/tools` | Suite-level PDF utility discovery | Online PDF tools | Browser-based PDF tools, PDF editor online, PDF tools for assignments, merge/split/compress PDF | Students, office workers, researchers | `/tools/[tool]`, `/smart-assignment`, `/tools/privacy`, `/tools/terms`, `/tools/contact` | Keep live tools clearly separated from under-development tools. |
| `/smart-assignment` | Assignment-focused PDF workflow | Smart Assignment PDF workflow | Format assignment PDFs, PDF tools for students | College & university students | `/tools`, `/tools/merge-pdf`, `/tools/compress-pdf`, `/tools/jpg-to-pdf` | Ensure title includes `\| DevSaathi Labs` and structured data (`BreadcrumbList`, `SoftwareApplication`). |
| `/tools/[tool]` (live tools) | Task-specific PDF action | Specific tool intent (e.g. Merge PDF, Split PDF, Compress PDF, JPG to PDF, PDF to Word/JPG/PNG/PPT/Excel, Rotate, Crop, Watermark, Page Numbers, Edit, Scan, HTML to PDF) | Browser processing, no file uploads, format/size limits | Users with an immediate single-task PDF need | `/tools`, related `/tools/[tool]` routes, `/smart-assignment` | Unique copy per tool; do not promote under-development tools as live. |

---

## 3. Studo (Student Offer Discovery Platform)

| Route | Primary Search Intent | Main Topic | Supporting Topics | Target Audience | Key Internal Links | Notes / Constraints |
| --- | --- | --- | --- | --- | --- | --- |
| `/offers` | Student offers hub | Student offers India | Student discounts, software benefits, student plans and credits | College & university students in India (with global discoverability) | `/offers/all`, `/offers/category`, `/offers/how-we-verify`, `/offers/privacy`, `/offers/terms` | Do not claim all offers are free or globally available; provider controls eligibility & redemption. |
| `/offers/all` | Browse complete offer directory | All student offers | Software discounts, developer offers for students, cloud credits | Students browsing across categories | `/offers`, `/offers/category`, `/offers/how-we-verify` | Needs server-rendered static HTML context below `<Suspense>` so crawlers see meaningful directory copy before hydration. |
| `/offers/category` | Category-based offer discovery | Student offer categories | Developer tools, cloud, design, productivity, learning benefits | Students filtering by discipline or category | `/offers`, `/offers/all`, `/offers/how-we-verify` | Avoid creating empty keyword-only category pages; add server-rendered context below `<Suspense>`. |
| `/offers/how-we-verify` | Eligibility & trust transparency | Student offer verification | Third-party verification, eligibility rules, redemption process | Students checking how offers are verified | `/offers`, `/offers/all`, `/offers/contact` | Clarify that third-party providers control verification and redemption. |

---

## 4. VidCompressor (Browser-Based Video Compressor)

| Route | Primary Search Intent | Main Topic | Supporting Topics | Target Audience | Key Internal Links | Notes / Constraints |
| --- | --- | --- | --- | --- | --- | --- |
| `/vidcompressor` | Online video compression | Browser-based video compressor | Compress video online, reduce video file size, WebCodecs video compression, MP4/WebM compression | Desktop Chromium users needing local video compression without uploads | `/vidcompressor/privacy`, `/about`, `/` | Must state verified scope honestly: beta, desktop Chromium, WebCodecs + Mediabunny, 8-bit SDR up to 250 MiB, presets (`smaller-file`, `balanced`, `higher-quality`) and resolutions (`Original`, `1080p`, `720p`, `480p`). |
| `/vidcompressor/privacy` | Privacy & local processing details | VidCompressor privacy | Local WebCodecs processing, direct-to-disk vs in-memory handling, zero video uploads | Privacy-conscious users | `/vidcompressor`, `/privacy`, `/about` | Explain actual browser processing and memory/codec limitations without unsupported guarantees. |

---

## 5. Anti-Cannibalisation & Accuracy Guardrails
1. **No duplicate primary targets:** `/` targets DevSaathi Labs as a company; `/tools`, `/offers`, and `/vidcompressor` each own their respective product intent.
2. **No thin landing pages:** Do not spin up separate pages for every video format or empty student offer category.
3. **No unverified claims:** Never claim universal codec/device support for VidCompressor, guaranteed free/global availability for Studo, or completed status for under-development PDF tools.
