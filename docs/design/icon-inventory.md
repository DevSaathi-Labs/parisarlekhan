# Cross-Product Icon Inventory — DevSaathi Labs

**Branch:** `feat/cross-product-icon-button-system`  
**Workspace Coverage:** Single Next.js 16 repository containing **DevSaathi Labs** (`/`), **ParisarLekhan** (`/tools`, `/smart-assignment`), **Studo** (`/offers*`), and **VidCompressor** (`/vidcompressor*`).

---

## 1. Selected Icon System
- **Library / Architecture:** Unified local Lucide-compatible 24×24 outline SVG component (`src/components/common/icon.jsx`, `SvgSprite` + `<Icon>`), using `stroke="currentColor"`, `strokeWidth="1.9"`, `strokeLinecap="round"`, and `strokeLinejoin="round"`.
- **Rationale:** Already used consistently across DevSaathi Labs navigation, theme switcher, ParisarLekhan tools, and Smart Assignment with zero external icon-library bundle overhead. No third-party icon package was installed.
- **Licensing:** First-party Lucide-compatible SVG paths authored in-repo (zero third-party attribution or licence burden).

---

## 2. Icon Audit Inventory

| Location | Current Implementation | Source | Intended Meaning | Action | Notes |
| --- | --- | --- | --- | --- | --- |
| `src/components/common/navbar.jsx` | `<Icon name="menu" />`, `<Icon name="close" />` | `icon.jsx` | Mobile drawer toggle | **Retain** | 22px, `44×44px` hit target |
| `src/components/ui/theme-switcher.jsx` | `<Icon name="monitor" />`, `"sun"`, `"moon"` | `icon.jsx` | System/Light/Dark theme toggle | **Retain** | Uniform 24×24 outline stroke |
| `src/components/tools/*`, `src/components/operations/*` | `<ToolIcon>`, `<Icon>` (`merge`, `split`, `compress`, `alert-circle`, `check`, etc.) | `icon.jsx` | Tool actions, status, file types | **Retain** | Consistent 1.9px stroke |
| `src/components/offers/offer-card.jsx` | 2 inline `<svg>` (`strokeWidth="2"`) | Ad-hoc inline SVG | Verification status (`circle-check`, `shield-check`) | **Replace** | Migrate to `<Icon name="circle-check" />` and `<Icon name="shield-check" />` |
| `src/components/offers/offers-directory-client.jsx` | 2 inline `<svg>` (`strokeWidth="2"`) | Ad-hoc inline SVG | Horizontal category rail scroll (`chevron-left`, `chevron-right`) | **Replace** | Migrate to `<Icon name="chevron-left" />` and `<Icon name="chevron-right" />` |
| `src/components/offers/offers-pagination.jsx` | 4 inline `<svg>` (`strokeWidth="2"`) | Ad-hoc inline SVG | Pagination prev/next (`chevron-left`, `chevron-right`) | **Replace** | Migrate to `<Icon name="chevron-left" />` and `<Icon name="chevron-right" />` |
| `public/logo.png`, `public/logo.webp`, `src/app/page.jsx` (`moleculeGraphic`), `src/components/home/*` | Brand logo & hero/network artwork | Custom brand assets | Company & hero identity | **Preserve** | Brand assets, not UI icons |
