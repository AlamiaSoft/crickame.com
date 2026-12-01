> [!CAUTION]
> **ARCHIVED & MARKED FOR REMOVAL:** This legacy CrickIQ Stadium Night spec is superseded by [`docs/design/VISUAL-DIRECTION.md`](./VISUAL-DIRECTION.md) (see [`docs/archive/legacy-design/REMOVAL-CANDIDATES.md`](../archive/legacy-design/REMOVAL-CANDIDATES.md)). Do not use `#c3f400` or legacy CrickIQ tokens for GAMEPAD Play Platform work.

# CrickIQ — Design System & Visual Standards

> **Status**: Permanent Architectural Standard  
> **Source**: `docs/audits/product-wide-ux-design-content-antislop.md` & `Alamia-Skills-System/vendor/impeccable`

---

## 1. Visual World & Theme Definition

CrickIQ is built on the **Stadium Night** aesthetic: the electric focus of a floodlit international cricket arena at night. 

### Core Palette & Tokens

```css
:root {
  /* Ground Surfaces */
  --surface-base: #0e141b;             /* Deep night stadium lacquer */
  --surface-container: #161c23;        /* Standard elevated card surface */
  --surface-container-high: #1a2027;   /* Interactive input, hover states */
  --surface-border: rgba(68, 73, 51, 0.4); /* Crisp grass-lacquer border */

  /* Brand Accents */
  --primary-pitch: #c3f400;            /* Electric pitch lime - Primary action */
  --primary-pitch-dark: #161e00;       /* High-contrast ink on lime */
  --secondary-mint: #99d3b2;           /* Floodlight mint - Secondary accent */
  --warning-amber: #e5a93c;            /* Caution / impending strike */
  --error-crimson: #ff5f56;            /* Out / Wicket fallen */

  /* Typography Colors (WCAG AA Compliant) */
  --text-headline: #ffffff;            /* Pure white for major display titles */
  --text-body: #dde3ed;                /* Neutral near-white for high legibility */
  --text-secondary: #c4c9ac;           /* Warm tint, ≥4.8:1 contrast on surface */
  --text-muted: #8e9379;               /* Micro-copy and meta, ≥4.5:1 on base */
}
```

---

## 2. Typography Hierarchy

| Role | Font Family | Weight | Size / Line Height | Usage |
|---|---|---|---|---|
| **Display Title** | `Barlow Condensed` | 800 (Extrabold) | `26px–32px` / `1.1` | Screen titles, victory banners |
| **Section Heading** | `Barlow Condensed` | 700 (Bold) | `18px–22px` / `1.2` | Card headings, major section titles |
| **Interactive CTA** | `Barlow Condensed` | 700 (Bold) | `16px–18px` / `1.0` | Primary buttons (`PLAY TODAY'S WICKET`) |
| **Body Primary** | `Outfit` | 500 (Medium) | `14px–15px` / `1.5` | Question prompts, hint descriptions |
| **Body Secondary** | `Outfit` | 400 (Regular) | `12px–13px` / `1.4` | Explanations, subtitles, tooltips |
| **Data & Stats** | `JetBrains Mono` | 600 (Semibold) | `11px–14px` / `1.0` | Guess counters, countdowns, scores |

---

## 3. Elevation & Depth Rules (Impeccable Craft Floor)

### The Absolute Bans
1. **No zero-offset colored neon halos**:
   - *Banned*: `box-shadow: 0 0 24px rgba(195, 244, 0, 0.45);`
   - *Allowed*: Shadows must carry an offset and a soft blur: `box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);`
2. **Declare elevation once**:
   - A card carries either a crisp `1px border` OR a soft `ambient drop shadow`. Never combine a heavy border with a glowing halo ("ghost card").
3. **No nested cards**:
   - Never nest cards inside cards inside cards. Use clean dividers, whitespace, or subtle surface tint shifts instead of wrapping every 2 lines of text in a distinct bordered card.
4. **No section eyebrows as decoration**:
   - Do not slap an uppercase tracking-widest label above every single heading. Let headings speak for themselves.

---

## 4. Layout & Responsive Constraints

* **Canonical Max Width**: The application renders as an authentic mobile-first PWA centered at `max-w-md` (`448px`) on tablet and desktop viewports, with deep dark ground framing the experience.
* **Narrow Viewport (360px) Safety**:
  - All interactive elements must fit without horizontal scrolling (`scrollWidth === clientWidth`).
  - Text grids must wrap gracefully or truncate with tooltips.
* **Touch Targets**:
  - Every button, tab, and clickable icon must have a minimum interactive tap target of **44 × 44px**.
* **RTL Support**:
  - Full bidirectional mirroring for Urdu and Arabic layouts (`dir="rtl"`).
  - Navigation icons (e.g. `chevron_right`, `arrow_forward`) flip horizontally in RTL.
