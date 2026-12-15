# Content & Icon Cleanup Report

## 1. Removed Words and Phrases

| Page | Before | After | Why |
| --- | --- | --- | --- |
| Home (`/`) | `Practical digital products built for students and professionals.` | `(removed)` | Restated heading and duplicated the Audience section subcopy. |
| Home (`/`) | `ParisarLekhan is just the first.` | `ParisarLekhan is the first.` | Removed filler word `"just"`. |
| Home (`/`) | `We build practical digital tools for students and professionals. Each product starts with an everyday task worth making easier. Our goal is simple: reduce unnecessary effort, save time, and make room for what matters.` | `We build practical digital tools for students and professionals. Each product starts with an everyday task worth making easier.` | Removed redundant 3rd sentence (`"Our goal is simple: ..."`) with filler and 3-part rhythm padding. |
| Home (`/`) | `Write directly to us.` (eyebrow above Contact heading) | `(removed)` | Repeated the primary contact button text. |
| Home (`/`) | `Do you want tool for your problem/questions or feedback?` | `Questions or feedback?` | Removed awkward lead-in words. |
| Home (`/`) | `We'd like to hear from you. Write directly to the DevSaathi Labs team.` | `(removed)` | Generic lead-in that repeated the button beside it. |
| Audience (`/#audience`) | `Our aim is to save your time!` | `Our aim is to save your time.` | Removed stylistic exclamation mark. |
| About (`/about`) | `ParisarLekhan uses standard client-side technologies—the HTML5 File API and browser canvas engines—to execute operations directly in your browser.` | `ParisarLekhan uses standard client-side technologies (the HTML5 File API and browser canvas engines) to execute operations directly in your browser.` | Replaced stylistic em dashes with parentheses. |
| Contact (`/contact`) | `— PDF tools and Smart Assignment support.` | `: PDF tools and Smart Assignment support.` | Replaced stylistic em dash with colon. |
| Contact (`/contact`) | `— Student offer listings and directory feedback.` | `: Student offer listings and directory feedback.` | Replaced stylistic em dash with colon. |
| ParisarLekhan (`/tools`) | `Tool Directory` (badge above `All PDF & Document Tools`) | `(removed)` | Redundant pill restating the page title. |
| ParisarLekhan (`/tools`) | `Browse the complete collection of privacy-first PDF utilities. Every tool executes directly on your machine.` | `Every tool executes directly on your machine.` | First sentence restated the heading. |
| ParisarLekhan (`/tools`) | `Search by name, capability, or file format...` | `Search by name, capability, or file format` | Removed decorative ellipsis in placeholder. |
| Protect PDF (`/tools/protect-pdf`) | `Password Protection Is Under development` | `Password protection is under development` | Fixed mixed capitalization to sentence case. |
| Protect PDF (`/tools/protect-pdf`) | `...to run native server software—exposing your data...` | `...to run native server software, exposing your data...` | Replaced stylistic em dash with comma. |

## 2. Removed Icons and Decorations

| Page | Component | Icon or element | Why |
| --- | --- | --- | --- |
| Home (`/`) | `ResponsiveHeroBanner` | `<Icon name="layers" size={16} />` on `"Meet ParisarLekhan"` button | Decorative icon next to text that already names the product. |
| ParisarLekhan (`/tools`) | `ToolsDirectoryClient` | `<Icon name="alert-circle" size={32} />` in empty search state | Decorative icon; `"No matching tools found"` already states the condition. |
| Tool pages (`/tools/[tool]`) | `ToolShell` | `<Icon name="alert-circle" size={14} />` next to `"Report Issue"` | Redundant icon next to explicit `"Report Issue"` text. |
| Tool pages (`/tools/[tool]`) | `ToolShell` | `<Icon name="alert-circle" size={32} />` above `"Under development"` | Redundant with `"Under development"` heading and badge. |
| Tool pages (`/tools/[tool]`) | `FileDropzone` | `<span className={styles.fileIcon}>📄</span>` | Emoji on every selected file row. |
| Protect PDF (`/tools/protect-pdf`) | `ProtectPdfNotice` | `<Icon name="shield" size={36} />` | Decorative icon above `"Under development"` badge and heading. |
| 404 (`/not-found`) | `NotFound` | `<Icon name="alert-circle" size={40} />` | Decorative icon above `"404"` and `"Page Not Found"`. |

## 3. Kept After Review
- **Hero primary CTA icon (`arrow-up-right`)** in `ResponsiveHeroBanner`: kept per rules (external/primary CTA affordance).
- **Geometric network `<svg>`** in `src/app/page.jsx`: subtle brand illustration balanced against the Products header, not an icon-in-circle or sparkle/rocket.
- **Studo icons** (`search`, `close` clear-search, category rail chevrons, and `OfferCard` check-circle verification icon): all carry functional meaning.
- **Navbar & ThemeSwitcher icons** (`menu`/`close` mobile drawer toggle, theme toggle): functional UI controls.
- **`Landscape` orientation option** in `html-to-pdf-workspace.jsx`, `images-to-pdf-workspace.jsx`, `resize-workspace.jsx`: technical page orientation, not filler.

## 4. Needs the Owner's Decision
1. **Placeholder text:**
   - [src/app/contact/page.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/app/contact/page.jsx#L30): `"Response times vary depending on inquiry volume. [TO CONFIRM: expected support response time]"`
   - [src/components/home/product-card.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/home/product-card.jsx#L70): `"In Development — Coming soon"` (currently untriggered while both products are `live`, has no date).
2. **Terminology inconsistency:**
   - `"ParisarLekhan"` (one word) is used in [src/config/products.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/config/products.js), [src/app/page.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/app/page.jsx), and [src/components/ui/responsive-hero-banner.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/ui/responsive-hero-banner.jsx), while `"Parisar Lekhan"` (two words) is used in [src/components/common/site-footer.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/common/site-footer.jsx), [src/app/contact/page.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/app/contact/page.jsx), and `/tools/privacy|terms|contact`.
3. **Redundant `aria-label` (left untouched):**
   - [src/components/home/product-card.jsx](file:///d:/OneDrive/Desktop/parisarlekhan/src/components/home/product-card.jsx#L60): `aria-label={`${ctaText} — ${product.name}`}` on a button whose visible text is already `"Explore ParisarLekhan"` / `"Explore Studo"`.
4. **Suggested SEO meta shortenings (left untouched):**
   - `/about`: `"Learn about DevSaathi Labs engineering principles..."` -> `"DevSaathi Labs engineering principles, zero-upload local PDF architecture, and browser-first utilities."`
   - `/offers/how-we-verify`: `"Learn how Studo by DevSaathi Labs checks official provider pages..."` -> `"How Studo checks official provider pages, records verification logs, and handles issue reports."`
   - `/offers` & `/offers/how-we-verify`: replace `—` in `title` with `|` or `-`.
5. **Legal pages (left untouched):**
   - `/privacy`, `/terms`, `/tools/privacy`, `/tools/terms`, `/offers/privacy`, `/offers/terms` all contain `{/* TODO: legal review */}` and stylistic em dashes (`—`).

## 5. Totals Per Area

| Area | Commit | Words Removed | Sentences Removed | Icons Removed | Files Changed |
| --- | --- | --- | --- | --- | --- |
| Company Site | `ff38c65` | 43 | 4 | 1 | 5 |
| ParisarLekhan | `b4d54ba` | 10 | 1 | 2 | 2 |
| Shared Components | `e072ace` | 0 | 0 | 4 | 3 |
| Studo | — | 0 | 0 | 0 | 0 |
| **Total** | **3 commits** | **53** | **5** | **7** | **10** |

## 6. Before and After Screenshots
Headless browser launch (`msedge`/`chrome`) is blocked in the Windows AppContainer sandbox (`TransactNamedPipe: The pipe has been ended (0x6D)`), so automated before/after screenshots at 390px, 768px, and 1440px could not be captured from this environment.
