# Button & Interaction Design System — DevSaathi Labs

**Branch:** `feat/cross-product-icon-button-system`  
**Target Standard:** WCAG 2.2 AA

---

## 1. Shared Button Primitive (`src/components/common/button.jsx` & `button.module.css`)
- **Variants:**
  - `primary`: Solid product primary fill (`--ds-primary`), inverse text (`--ds-primary-text`), hover (`--ds-primary-hover`), active (`--ds-primary-active`).
  - `secondary`: Surface fill (`--ds-surface`), accent border and text (`--ds-accent-ink`), subtle blue hover (`--ds-surface-blue`).
  - `outline`: Surface fill (`--ds-surface`), neutral border (`--ds-border`), hover border (`--ds-control-outline`) and soft background (`--ds-surface-soft`).
  - `accent`: Momentum Orange (`--ds-accent-energy` / `#FA500F`) for selective high-emphasis accent controls.
  - `subtle` (ghost): Transparent background, muted text (`--ds-text-secondary`), soft hover fill.
- **Sizes:**
  - `sm`: `min-height: 36px`, `padding: 0.375rem 0.875rem`, `font-size: 0.8125rem`
  - `md`: `min-height: 44px`, `padding: 0.5rem 1.125rem`, `font-size: 0.9375rem`
  - `lg`: `min-height: 48px`, `padding: 0.6875rem 1.5rem`, `font-size: 1rem`
- **Interaction States:**
  - `cursor: pointer` on enabled buttons; `opacity: 0.48; cursor: not-allowed` when disabled.
  - Subtle `:active:not(:disabled)` press feedback (`transform: translateY(1px)`) disabled under `prefers-reduced-motion: reduce`.
  - Visible `2px solid var(--ds-focus-ring)` (`outline-offset: 2px`) on `:focus-visible`.

---

## 2. Product-Specific Palette Preservation
- **DevSaathi Labs:** Cobalt Blue `#0042FF` primary CTA, `#FFFFFF` / `#000000` surfaces, `#FA500F` / `#DE7356` accents.
- **ParisarLekhan & Smart Assignment:** Preserves Smart Assignment's neutral workspace cards and Momentum Orange (`#FA500F`) document-type selection & upload dropzone states alongside Cobalt Blue primary workflow actions (`Continue →`, `Smart Assignment` navbar highlight).
- **Studo:** Preserves Studo's offer-card, verification badge, and category filter tokens.
- **VidCompressor:** Preserves `#0042FF` / `#FFFFFF` / `#000000` workspace tokens while aligning `.primaryButton` / `.secondaryButton` (`min-height: 44px`) and `.choiceButton` (`min-height: 36px`) with shared heights, active feedback, and reduced-motion rules.
