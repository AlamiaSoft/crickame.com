> [!CAUTION]
> **ARCHIVED & MARKED FOR REMOVAL:** Superseded by [`docs/design/VISUAL-DIRECTION.md`](../design/VISUAL-DIRECTION.md) and executable `--gp-*` tokens in `apps/web/src/labs/skin-engine.ts` (see [`docs/archive/legacy-design/REMOVAL-CANDIDATES.md`](../archive/legacy-design/REMOVAL-CANDIDATES.md)).

# GAMEPAD.win Design Tokens & Brand System

> **Status:** Authoritative Design Specification (Option 2 Design System)  
> **Platform:** GAMEPAD.win  
> **Positioning:** Daily Games & Quick-Play Challenges  
> **Master Artwork:** `docs/brand/gamepad-logo_resized.webp` (2172×724 VP8X WebP, 3:1 aspect ratio, `#050B2B` midnight navy field)  
> **Companion Document:** `docs/brand/DESIGN_SYSTEM.md`

---

## 1. Authoritative Option 2 Brand Palette

The GAMEPAD.win brand palette is directly derived from the committed Option 2 master artwork:

| Token Name | CSS Custom Property / Tailwind Token | Hex Value | Purpose & Architectural Role | WCAG Contrast on `#050B2B` |
|---|---|---|---|---|
| **Midnight Navy** | `--brand-midnight` / `colors.brand-midnight` | `#050B2B` | Core brand canvas, dark page backgrounds, PWA base theme | Base Canvas |
| **Deep Navy** | `--brand-navy` / `colors.brand-navy` | `#0B1742` | Raised dark surfaces, card backgrounds, panels, navigation | 1.4:1 (elevation) |
| **Deep Navy Raised** | `--brand-navy-raised` / `colors.brand-navy-raised` | `#12224F` | Elevated popovers, modal dialogues, input fields, active rows | 2.1:1 (elevation) |
| **Brand Border** | `--brand-border` / `colors.brand-border` | `#26365F` | Card and component boundaries, dividers | 3.5:1 (UI boundary) |
| **Electric Cyan** | `--brand-cyan` / `colors.brand-cyan` | `#08BCEB` | Primary energetic accent, interactive focus rings, game card highlights | **8.8:1 (AAA Large / AA Normal)** |
| **Vivid Blue** | `--brand-blue` / `colors.brand-blue` | `#1769F5` | Primary interaction accent, primary button gradients, active states | 4.6:1 (AA) |
| **Electric Violet** | `--brand-violet` / `colors.brand-violet` | `#7928E8` | Secondary energetic accent, gradient endpoints, arcade highlights | 3.2:1 (accent) |
| **Signal Yellow** | `--brand-yellow` / `colors.brand-yellow` | `#FFC21C` | Warm signature accent (".win" spark, streak count, badges, trophies) | **13.2:1 (AAA)** |
| **Energy Orange** | `--brand-orange` / `colors.brand-orange` | `#FF9417` | Lightning/energy transition, warm highlights | 9.4:1 (AAA) |
| **Logo White** | `--brand-white` / `colors.brand-white` | `#F8F8FF` | Primary headlines, wordmark copy, high-contrast text | **19.1:1 (AAA)** |
| **Muted Blue-Grey** | `--brand-muted` / `colors.brand-muted` | `#AAB7D4` | Secondary copy, metadata, date labels, subtitle text | **8.2:1 (AAA)** |
| **Controller Green** | `colors.brand-green` | `#18B957` | Gamepad face button micro-accent only | 7.9:1 (AA) |
| **Controller Red** | `colors.brand-red` | `#F33B43` | Gamepad face button micro-accent only | 4.8:1 (AA) |

### Signature Gradient Identity

`linear-gradient(110deg, #08BCEB 0%, #1769F5 48%, #7928E8 100%)`

Used deliberately for signature focal points:
- Home page hero glow and ambient lighting.
- High-intent primary CTAs ("PLAY TODAY", "GOT IT").
- Hero headings text-clip gradient (`.brand-gradient-text`).

---

## 2. Logo Sizing & Display Hierarchy

The master logo `docs/brand/gamepad-logo_resized.webp` has a **3:1 aspect ratio (2172×724)**. Because it contains both the controller glyph, the bold GAMEPAD.win wordmark, and the supporting positioning subtitle ("Daily Games & Quick-Play Challenges"), proper height sizing is essential for legibility:

| Context / Placement | Recommended Height | Effective Width | Styling & Usage |
|---|---|---|---|
| **Home Page Hero Banner** | `h-24 sm:h-28` (`6.5rem` / `104px–112px`) | ~312px–336px | Centered prominent brand showcase with ambient cyan/blue/violet glow; subtitle crisply readable. |
| **Games Lobby Hero** | `h-14 sm:h-16` (`3.5rem`–`4rem` / `56px–64px`) | ~168px–192px | Featured brand mark above lobby headline with subtle drop shadow. |
| **Navigation Drawer Header** | `h-14` (`3.5rem` / `56px`) | ~168px | Top of navigation drawer (`#nav-drawer`); provides immediate brand authority. |
| **Header Top-Bar (All Pages)** | `h-10 sm:h-11` (`2.5rem`–`2.75rem` / `40px–44px`) | ~120px–132px | Persistent top navigation bar; balanced alongside menu button and user streak badge without layout overflow. |
| **Admin Login Barrier** | `h-24 sm:h-28` (`6rem`–`7rem` / `96px–112px`) | ~288px–336px | Centered above administrative credentials input. |
| **Admin Authenticated Header** | `h-10 sm:h-11` (`2.5rem`–`2.75rem` / `40px–44px`) | ~120px–132px | Top-left operational bar. |

---

## 3. Brand Hierarchy & Architectural Separation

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

## 4. Authoritative Assets & Usage Rules

| Asset Path | Format & Dimensions | Description & Usage |
|---|---|---|
| `docs/brand/gamepad-logo_resized.webp` | 2172×724 (3:1), WebP | **Master Artwork (Immutable)**. The authoritative production logo provided by the owner. |
| `apps/web/public/assets/gamepad-logo.webp` | 2172×724, WebP | App shell header logo, desktop navigation, login console. |
| `apps/web/public/assets/gamepad-logo.png` | 2172×724, PNG | Fallback PNG asset for non-WebP environments. |
| `apps/web/public/assets/gamepad-icon-512.png` | 512×512, PNG | Square controller badge on `#050B2B` background without letter bleed for PWA splash and stores. |
| `apps/web/public/assets/gamepad-icon-192.png` | 192×192, PNG | Square controller badge on `#050B2B` background for mobile home screen shortcuts and PWA icon list. |
| `apps/web/public/assets/gamepad-og-1200x630.png` | 1200×630, PNG | Social share preview card (OpenGraph / Twitter card) with centered 3:1 logo lockup on `#050B2B`. |
| `apps/web/public/favicon.ico` | 32×32, ICO | Browser tab icon for web application. |
| `apps/admin/public/favicon.ico` | 32×32, ICO | Browser tab icon for operations admin console. |
| `apps/admin/public/assets/gamepad-logo.webp` | 2172×724, WebP | Admin dashboard login barrier and top-bar header logo. |
