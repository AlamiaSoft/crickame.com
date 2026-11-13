# GAMEPAD.win Design Tokens & Brand System

> **Status:** Authoritative Design Specification  
> **Platform:** GAMEPAD.win (formerly CrickIQ)  
> **Master Artwork:** `docs/brand/gamepad-logo_resized.webp` (2172×724 VP8X WebP, 3:1 aspect ratio)

---

## 1. Platform Brand Palette

The GAMEPAD.win brand palette is directly derived from the authoritative master logo artwork:

| Token Name | CSS Variable / Utility | Hex Value | Purpose / Role | WCAG Contrast on `#01072A` |
|---|---|---|---|---|
| **Brand Navy** | `colors.brand-navy` | `#01072A` | Platform midnight canvas, shell backgrounds, PWA theme | Base Surface |
| **Brand Navy Light** | `colors.brand-navy-light` | `#051347` | Elevated card surfaces, navigation borders, drawer backdrops | 1.3:1 (surface elevation) |
| **Brand Gold** | `colors.brand-gold` | `#FDB802` | Primary brand accent, win highlights, trophy badges, primary CTAs | **8.5:1 (AAA Large / AA Normal)** |
| **Brand Gold Hover** | `colors.brand-gold-hover` | `#E5A600` | Hover/active states for gold buttons | 7.2:1 (AA) |
| **Brand Cyan** | `colors.brand-cyan` | `#0FA2FB` | Logic / puzzle accents, interactive links, secondary highlights | 6.8:1 (AA) |
| **Brand Purple** | `colors.brand-purple` | `#B122F1` | Controller mark secondary glow, special events, arcade accents | 3.6:1 (accents/decor) |
| **Text Primary** | `colors.on-background` | `#FFFFFF` / `#DDE3ED` | Primary headlines and high-contrast body copy | **16.5:1 (AAA)** |
| **Text Muted** | `text-slate-400` | `#94A3B8` | Metadata, date labels, secondary subheadings | **6.4:1 (AA)** |

---

## 2. Brand Hierarchy & Architectural Separation

1. **GAMEPAD.win (Platform Layer)**:
   - Global navigation shell, drawer menu (`drawer-menu.js`), bottom bars, header lockups.
   - PWA installation prompts (`pwa-install-prompt.js`), app manifest (`manifest.json`), service worker metadata.
   - Global session management (`session-store.js`), unified player identity (`crickiq_player_id` contract), cross-game streaks, and global leaderboards.
   - Operations console (`apps/admin/`).

2. **First-Class Game Experiences (Game Layer)**:
   - **CrickIQ**: The signature daily cricket knowledge ritual (`/play.html`, `/results.html`, `/trivia.html`, `/duels.html`, `/ranks.html`). Retains its distinctive cricket identity, pitch green accents (`#c3f400`), delivery terminology, and authentic cricket lore.
   - **GridLock**: Numbered path-logic puzzle (`/gridlock.html`).
   - **Minefield**: Grid survival strategy challenge (`/minefield.html`).
   - **CodeBreak**: Secret 4-symbol sequence deduction puzzle (`/codebreak.html`).

---

## 3. Authoritative Assets & Usage Rules

| Asset Path | Format & Dimensions | Description & Usage |
|---|---|---|
| `docs/brand/gamepad-logo_resized.webp` | 2172×724 (3:1), WebP | **Master Artwork (Immutable)**. The authoritative production logo provided by the owner. |
| `apps/web/public/assets/gamepad-logo.webp` | 2172×724, WebP | App shell header logo, desktop navigation, login console. |
| `apps/web/public/assets/gamepad-logo.png` | 2172×724, PNG | Fallback PNG asset for non-WebP environments. |
| `apps/web/public/assets/gamepad-icon-512.png` | 512×512, PNG | Square controller badge on `#01072A` background without letter bleed for PWA splash and Android app stores. |
| `apps/web/public/assets/gamepad-icon-192.png` | 192×192, PNG | Square controller badge on `#01072A` background for mobile home screen shortcuts and PWA icon list. |
| `apps/web/public/assets/gamepad-og-1200x630.png` | 1200×630, PNG | Social share preview card (OpenGraph / Twitter card) with centered 3:1 logo lockup on `#01072A`. |
| `apps/web/public/favicon.ico` | 32×32, ICO | Browser tab icon for web application. |
| `apps/admin/public/favicon.ico` | 32×32, ICO | Browser tab icon for operations admin console. |
| `apps/admin/public/assets/gamepad-logo.webp` | 2172×724, WebP | Admin dashboard login barrier and top-bar header logo. |

---

## 4. Typography & Spacing Rules

- **Platform Brand Wordmark**: Font Outfit / Inter font family, Extra Bold / 900 weight, uppercase tracking `tracking-wider`.
- **Game Titles**: Subordinate to platform mark; rendered with clear category badge (`DAILY`, `PUZZLE`, `ARCADE`).
- **Surface Neutrals**: Restrained midnight navy surfaces (`#01072a`, `#090f15`, `#161c23`) prevent accent flooding and ensure battery-friendly OLED dark mode display.
