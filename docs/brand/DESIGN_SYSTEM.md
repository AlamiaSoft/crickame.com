> [!CAUTION]
> **ARCHIVED & MARKED FOR REMOVAL:** Superseded by the canonical Play Platform SSOT at [`docs/design/VISUAL-DIRECTION.md`](../design/VISUAL-DIRECTION.md) (archived copy tracked in [`docs/archive/legacy-design/REMOVAL-CANDIDATES.md`](../archive/legacy-design/REMOVAL-CANDIDATES.md)).

# GAMEPAD.win Design System

> **Brand direction:** Approved Logo Option 2  
> **Platform:** GAMEPAD.win  
> **Positioning:** Daily Games & Quick-Play Challenges  
> **Master artwork:** `docs/brand/gamepad-logo_resized.webp`  
> **Status:** Initial visual specification based on direct inspection of the committed logo. HEX swatches below are representative design tokens, not a claim of forensic pixel sampling; refine from source pixels if exact brand reproduction is required.

## 1. Brand character

Option 2 combines a clean white game controller, a multicolor energy/ribbon sweep, a yellow spark/lightning motif, and a bold GAMEPAD.win wordmark. The wordmark is predominantly white; “.win” is golden yellow. The controller includes familiar green, blue, red, and yellow face buttons.

The identity should feel:
- Energetic, modern, playful, and competitive without feeling aggressive.
- Digital-first, game-centric, and welcoming to casual daily players.
- Bright and expressive against a deep midnight-navy foundation.
- Credible as a multi-game platform, not a cricket-only or puzzle-only product.

**Brand hierarchy:** GAMEPAD.win is the platform. CrickIQ remains its cricket game; GridLock, Minefield, and CodeBreak remain distinct games.

## 2. Logo-derived visual palette

The following values are practical representative tokens selected from the visible colors in the committed master artwork. They are intentionally rounded to usable design values. They should be treated as the initial brand palette, not as laboratory-exact pixel samples.

| Name | HEX | Intended use |
|---|---|---|
| Midnight Navy | `#050B2B` | Core brand background; dark hero areas and dark theme foundation |
| Deep Navy | `#0B1742` | Raised dark surfaces, panels, navigation |
| Electric Cyan | `#08BCEB` | Primary energetic accent, links, focus/active details |
| Vivid Blue | `#1769F5` | Blue segment of controller sweep; interactive accent |
| Electric Violet | `#7928E8` | Gradient endpoint and secondary energetic accent |
| Signal Yellow | `#FFC21C` | “.win”, spark, high-value highlights |
| Energy Orange | `#FF9417` | Lightning/energy transition and warm accent |
| Controller Green | `#18B957` | Small gamepad-button accent only |
| Controller Red | `#F33B43` | Small gamepad-button accent only |
| Logo White | `#F8F8FF` | Wordmark/controller artwork; dark-background foreground |

### Gradient identity

The controller's surrounding energy stroke transitions through cyan, blue, and violet, with a warm yellow/orange lightning element. Use a restrained gradient inspired by that sequence:

`linear-gradient(110deg, #08BCEB 0%, #1769F5 48%, #7928E8 100%)`

The gradient is a signature accent, not a default fill for every button, card, or page. The yellow/orange energy accent should remain distinct from the cool gradient.

### Color roles

- **Primary platform foundation:** Midnight Navy.
- **Primary interaction accent:** Electric Cyan / Vivid Blue. Choose the specific token based on contrast and interaction context.
- **Secondary brand accent:** Electric Violet.
- **Warm signature accent:** Signal Yellow, with Energy Orange used sparingly.
- **Logo foreground:** Logo White.
- **Controller button colors:** Green, red, blue, and yellow are illustrative micro-accents. Do not turn them into broad page-level colors.

Do not use all logo colors at equal intensity. Navy and neutrals should dominate; cyan/blue/violet provide energy; yellow/orange provide memorable emphasis.

## 3. Supporting UI palette

These are supporting interface colors, not logo-derived brand colors.

| Token | HEX | Use |
|---|---|---|
| Light canvas | `#F5F7FC` | Light-mode page background |
| Light surface | `#FFFFFF` | Cards, dialogs, menus |
| Light surface subtle | `#EAF0FA` | Secondary panels and selected neutral surfaces |
| Light border | `#D8E0EF` | Dividers and component boundaries |
| Light text | `#111A33` | Main light-mode text |
| Light muted text | `#59647D` | Secondary copy |
| Dark canvas | `#050B2B` | Dark-mode page background |
| Dark surface | `#0B1742` | Cards and panels |
| Dark raised surface | `#12224F` | Elevated cards, popovers, menus |
| Dark border | `#26365F` | Dark-mode component boundaries |
| Dark text | `#F8FAFF` | Main dark-mode text |
| Dark muted text | `#AAB7D4` | Secondary dark-mode copy |

## 4. Theme direction

### Dark theme — signature GAMEPAD.win experience

Dark mode should express the logo most directly:
- Midnight Navy canvas with layered Deep Navy / raised-navy surfaces.
- White primary text and muted blue-grey secondary text.
- Cyan/blue for primary interactive emphasis.
- Violet as a secondary highlight, never as a competing primary.
- Yellow/orange reserved for featured moments, streak highlights, selected achievements, and brand accents.
- Avoid large uninterrupted saturated gradients. Use gradients in small areas such as hero accents, progress details, or featured game artwork.

### Light theme — clean and accessible

Light mode should retain the same brand personality without inverting the logo:
- Soft cool-white canvas and white cards.
- Dark navy text and borders with sufficient contrast.
- Use deeper blue/navy variants for text links and button fills where bright cyan would fail contrast.
- Use violet and yellow/orange as restrained accents.
- Keep the overall interface airy, clear, and readable.

The supplied logo is designed on a dark navy field. Do not place the unmodified lockup on a white/light surface unless its contrast and background treatment are verified. Do not recolor the master logo.

## 5. Semantic token system

Map these semantic roles into the project's existing CSS variables/theme configuration. Keep literal color values centralized.

### Brand tokens

```css
:root {
  --brand-midnight: #050B2B;
  --brand-navy: #0B1742;
  --brand-cyan: #08BCEB;
  --brand-blue: #1769F5;
  --brand-violet: #7928E8;
  --brand-yellow: #FFC21C;
  --brand-orange: #FF9417;
  --brand-white: #F8F8FF;

  --color-brand-primary: var(--brand-blue);
  --color-brand-secondary: var(--brand-violet);
  --color-brand-accent: var(--brand-yellow);
  --color-brand-link: var(--brand-cyan);
  --color-brand-gradient: linear-gradient(110deg, #08BCEB 0%, #1769F5 48%, #7928E8 100%);
}
```

### Semantic roles

Provide theme-specific mappings for:
- Page canvas, surface, raised surface, subtle surface.
- Main text, muted text, subtle text.
- Default border and strong border.
- Primary action, hover, active, and on-primary foreground.
- Secondary action and on-secondary foreground.
- Link, focus ring, selection, and disabled states.
- Success, warning, danger, and informational states.

Semantic status colors must remain semantically consistent and must not be replaced by brand colors. For example, green success and red danger should not be confused with controller-button decoration.

## 6. Typography

The current owner-approved typography decision is documented in `docs/product/GAMEPAD-PLATFORM-DIRECTION.md` and supersedes this section's earlier generic font guidance.

- **Space Grotesk** is the platform display and heading family: platform/page headings, game titles, and prominent scores.
- **Nunito Sans** is the default interface family: navigation, buttons, labels, body copy, instructions, and help text.
- **Nunito** may be scoped to the Kids experience where its rounded, friendly forms improve approachability. Do not load it globally without need.
- Google Fonts sources: [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk), [Nunito Sans](https://fonts.google.com/specimen/Nunito+Sans), and [Nunito](https://fonts.google.com/specimen/Nunito).
- These are open-source Google Fonts. Verify and retain their upstream licence files (typically SIL Open Font License) when self-hosting or redistributing font files. Do not introduce paid, proprietary, or unlicensed font dependencies.
- Prefer variable WOFF2 files where available; subset scripts and load only the weights actually used.
- Define font-family, weight, line-height, letter-spacing, and fluid type scales centrally. Use fluid sizing such as `clamp()` with sensible minimum and maximum sizes.
- Use tabular numerals for scores, timers, streak counts, and leaderboard ranks where supported.
- Body copy and game instructions must prioritize legibility over stylistic novelty. Do not use display fonts for paragraphs or long instructions.
- Do not use sci-fi/esports display fonts such as Orbitron, Oxanium, or Rajdhani as the platform's primary typography. Pixel fonts such as Silkscreen are permitted only as a deliberate, limited treatment inside an individual retro-styled game, never as global UI typography.
- Keep labels concise and action-oriented.

## 7. Components and interaction

- **Primary CTA:** blue/navy fill with a verified readable foreground. Cyan may be used for a secondary primary treatment where contrast permits.
- **Secondary CTA:** neutral/outlined treatment with blue or cyan emphasis.
- **Featured CTA:** occasional cool gradient treatment; never use it for every button.
- **Cards:** neutral layered surfaces, subtle borders, restrained shadows.
- **Navigation:** navy/neutral shell; selected state indicated by a clear accent, underline, or filled compact marker.
- **Links:** visible through both color and interaction styling; do not rely on hue alone.
- **Focus:** clear high-contrast focus ring, preferably cyan with an offset against dark surfaces.
- **Badges:** use yellow for featured/highlighted brand moments, not for warnings by default.
- **Game boards:** prioritize game-specific readability and clear state communication; platform colors should not compromise game mechanics.
- **Motion:** short, purposeful feedback; respect reduced-motion preferences.
- **Touch:** mobile-first controls with comfortable target sizes and spacing.

## 8. Game identity within the platform

GAMEPAD.win provides the shared shell, navigation, player identity, daily challenge framing, streaks, and leaderboards. The current active product focus is daily board games and the Kids experience. See `docs/product/GAMEPAD-PLATFORM-DIRECTION.md` for the authoritative current portfolio and candidate roadmap.

- Cricket-related games and quizzes have been archived by the owner; do not present them as active experiences or reactivate them without explicit approval.
- Audit the current game registry before describing any individual game as active. Older game names and lists may be historical or archived.
- Active games may retain controlled game-specific accents appropriate to their mechanics.
- Game accents must be subordinate to the platform shell and must pass contrast checks.
- Never mechanically recolor every game with the same gradient.
- Do not make a former individual game's palette the default platform theme.

## 9. Logo usage and asset rules

- Use `docs/brand/gamepad-logo_resized.webp` as the approved primary lockup.
- Preserve the source file unchanged and preserve its aspect ratio.
- Its navy background and white/yellow wordmark treatment are part of the current visual presentation; inspect the actual image before choosing a placement background.
- Do not crop, stretch, recolor, redraw, or substitute the logo.
- Keep clear space around the controller mark and wordmark.
- Do not use the full wordmark lockup as a tiny favicon or app icon where the text becomes illegible. Derive a mark-only asset only if the existing source supports a clean extraction; otherwise request/create a separately approved icon asset.
- Document all derived assets, including dimensions, formats, background treatment, and source.

## 10. Accessibility and contrast

The palette is expressive, but accessibility takes priority over decorative fidelity.

- Meet WCAG 2.2 AA: at least 4.5:1 for normal text and 3:1 for large text.
- Meaningful component boundaries and non-text controls should generally meet 3:1 against adjacent colors.
- Bright cyan, yellow, and orange are not automatically suitable for small text on white or navy. Verify actual foreground/background pairs.
- Use darker blue/navy variants for text on light surfaces where needed.
- Use white or near-white text on sufficiently dark blue surfaces; verify the contrast ratio.
- Never communicate success, failure, selected state, or game outcome through color alone.
- Test keyboard focus, disabled states, form errors, scoreboards, and game boards in both themes.
- Respect `prefers-reduced-motion`.

## 11. Implementation acceptance checklist

- [ ] Use the approved Option 2 master logo without modification.
- [ ] Establish the navy-first platform foundation and cool cyan/blue/violet accent hierarchy.
- [ ] Preserve the yellow/orange lightning and “.win” signature as a warm accent.
- [ ] Keep controller green/red/blue/yellow details as small accents, not broad UI colors.
- [ ] Implement centralized semantic tokens using the existing project theme architecture.
- [ ] Implement coherent light and dark themes.
- [ ] Apply consistent styles to shared shell/components while preserving appropriate game-specific identity.
- [ ] Verify all key foreground/background pairs against WCAG 2.2 AA.
- [ ] Document favicon/PWA/social derivatives and their dimensions.
- [ ] Ensure no game rules, scoring, challenge cadence, persisted identifiers, or data contracts change as a side effect.

## 12. Maintenance

When the owner approves a new logo or palette direction, update this document and the central theme tokens together. Do not silently drift from the Option 2 navy/cyan/blue/violet/yellow identity. If exact brand reproduction is required, sample the source WebP pixels and update the representative values above with verified values and provenance.

## 13. Brand Icon Pack v3 (Dark-First Vector Icons)

The official vector icon pack is cataloged in `docs/brand/gamepad-brand-icon-pack-v3`:
- **Default Dark Icons:** `docs/brand/gamepad-brand-icon-pack-v3/icons/*.svg` (near-white `#F7F7FB` structural strokes against dark surfaces)
- **Explicit Dark Variants:** `icons/dark/*.svg`
- **Light Theme Alternatives:** `icons/light/*.svg`
- **Platform Symbols:** `gamepad-symbol-dark.svg`, `gamepad-symbol-light.svg`
- **Token Specifications:** `brand-tokens.json`

### Directives:
1. **No Provisional Emojis:** Individual games and category hubs must transition away from provisional emoji icons. Replace them with the unified SVG brand icon pack.
2. **Unified Icon Component:** Integrate icons through a shared `GameIcon` component with a strict name registry (`trophy`, `cards`, `puzzle`, `kids`, `flame`, `brain`, `medal`, `coin`, `shield`, `timer`, etc.).
3. **Task Tracking:** Tracked under DAG task `P11-13` (Brand & Game Icon Integration).
