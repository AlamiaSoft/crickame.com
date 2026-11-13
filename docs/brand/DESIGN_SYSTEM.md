# GAMEPAD.win Design System

> **Status:** Initial design-system specification for the owner-approved Logo Option 2.  
> **Platform:** GAMEPAD.win  
> **Approved logo master:** `docs/brand/gamepad-logo_resized.webp`  
> **Positioning:** Daily Games & Quick-Play Challenges  
> **Scope:** Platform UI, shared components, and game surfaces; not a game-engine redesign.

## 1. Authority and design intent

Logo Option 2 is the approved identity: a clean controller mark paired with the GAMEPAD.win wordmark. The optimized WebP at `docs/brand/gamepad-logo_resized.webp` is the production master supplied by the owner.

This document defines how the application should translate that identity into a coherent interface. The logo file is the visual source of truth for brand color extraction. Do not sample colors from screenshots, previews, browser rendering, or recolored derivatives when the master asset is available.

**Important color-integrity rule:** exact HEX/RGB values are intentionally not fabricated in this initial specification. They must be sampled from the committed WebP and recorded in the palette table below by the implementation agent before theme implementation. A guessed palette is worse than a clearly marked pending value.

Brand hierarchy:
- GAMEPAD.win is the platform brand and shared application shell.
- CrickIQ remains the cricket game within the platform.
- GridLock, Minefield, and CodeBreak remain distinct game experiences.
- The brand should communicate daily play, quick challenges, friendly competition, and approachability—not gambling, cash prizes, or esports-only positioning.

## 2. Mandatory logo inspection and palette extraction

Before choosing or implementing color tokens:

1. Open `docs/brand/gamepad-logo_resized.webp` directly and inspect the actual pixels.
2. Record image dimensions, aspect ratio, color mode, alpha-channel presence, and whether the background is transparent or opaque.
3. If transparent, inspect visible artwork separately from transparent pixels. Do not treat transparent pixels as a background color.
4. Extract the dominant non-neutral brand colors from the controller mark and wordmark. Ignore anti-aliased edge pixels and isolated compression/noise colors. Identify the primary brand color, secondary brand color, and any genuine accent color only where the artwork supports those roles.
5. Record exact HEX values (and RGB equivalents) in Section 3, together with a short note describing which logo element each color comes from.
6. Check whether the logo contains distinct light/dark variants or whether its contrast depends on a particular background. Do not assume the same logo file works on every surface.
7. Use a perceptual color tool or image editor for sampling; verify each selected value against the actual file. Do not eyeball or approximate values.
8. If a role cannot be grounded in the artwork, mark it “not present in logo” and choose a restrained supporting UI color separately, clearly labelling it as a UI support color rather than a logo-derived brand color.

The master logo must remain unchanged. Any contrast-safe adjustments belong in application tokens or separately derived assets, never by editing or overwriting the approved source.

## 3. Approved logo-derived palette

**Implementation gate:** replace every “PENDING — sample from master” entry below with a verified value and provenance note before using the palette in production UI. Do not ship placeholder values.

| Token | Value | Source / intended role |
|---|---|---|
| Brand primary | PENDING — sample from master | Most prominent saturated brand color in Option 2 artwork; primary actions and key brand emphasis |
| Brand secondary | PENDING — sample from master | Second distinct brand color, if present; secondary emphasis and selected states |
| Brand accent | PENDING — sample from master or mark “not present” | A genuine additional logo accent, if present; use sparingly |
| Logo dark / ink | PENDING — sample from master | Dark wordmark/controller detail, if present; reference only, not automatically a UI text color |
| Logo light | PENDING — sample from master or mark “not present” | Light artwork, if present; reference only |
| Logo background | PENDING — inspect master | Record transparent / exact opaque background color |

For each populated row, add:
- HEX and RGB.
- Which logo element was sampled.
- Whether it is a direct pixel sample or a representative dominant-color value.
- Any constraints caused by transparency or background.

### Supporting neutrals

Neutrals are interface-support colors, not automatically logo colors. Choose them to keep the UI calm and readable and document their values in the actual implementation token file. Prefer a neutral-first interface rather than filling large panels with saturated brand colors.

## 4. Token architecture

Implement the palette centrally using the repository's existing styling/token conventions. Do not introduce a second competing theme system.

Recommended semantic token roles (map these names to the project's actual convention):

### Brand
- `--color-brand-primary`
- `--color-brand-primary-hover`
- `--color-brand-primary-active`
- `--color-brand-secondary`
- `--color-brand-accent`
- `--color-brand-on-primary`
- `--color-brand-on-secondary`

### Surfaces and content
- `--color-bg`
- `--color-surface`
- `--color-surface-raised`
- `--color-surface-subtle`
- `--color-border`
- `--color-border-strong`
- `--color-text`
- `--color-text-muted`
- `--color-text-subtle`

### Interaction
- `--color-focus-ring`
- `--color-link`
- `--color-selection`
- `--color-disabled-bg`
- `--color-disabled-text`

### Semantic status colors
- `--color-success`
- `--color-warning`
- `--color-danger`
- `--color-info`

Semantic status colors communicate meaning and must not be overwritten with brand colors. Brand colors must not be used to imply success, failure, warning, or error.

## 5. Light and dark themes

Create deliberate light and dark mappings for all semantic tokens. Do not generate dark mode by blindly inverting light-mode values.

### Light theme principles
- Use a light neutral page background with clear surface elevation.
- Use dark, high-legibility body text.
- Reserve saturated brand colors for primary actions, active navigation, selected controls, and concise highlights.
- Ensure borders and muted text remain visible without making the interface visually heavy.

### Dark theme principles
- Use deep neutral backgrounds and distinct raised surfaces; avoid pure black as the default unless the existing product already uses it intentionally.
- Recalculate brand foreground/background combinations for contrast. A logo color that works on white may not work on a dark surface.
- Use a lighter accessible brand tint for text or small controls when the sampled brand color is too dark.
- Do not recolor the master logo. Select an appropriate background or a separately approved derivative if required.

For both themes, define tokens by semantic role rather than scattering literal HEX values through components.

## 6. Logo usage

- Use `docs/brand/gamepad-logo_resized.webp` as the primary supplied logo master.
- Preserve its intrinsic aspect ratio. Never stretch, crop, recolor, distort, or overwrite it.
- Inspect dimensions and transparency before deciding where it can be used.
- Keep sufficient clear space around the logo; do not crowd it with navigation, controls, or container edges.
- Do not place it on a background that reduces wordmark or controller-mark legibility.
- Do not treat the complete lockup as a favicon or tiny app icon if its wordmark/tagline becomes unreadable.
- Derive favicon/PWA/social assets only when needed. Record each derivative's dimensions, format, background, and source. A simplified controller mark may require a separately approved source asset if it cannot be cleanly extracted from the master.
- Never substitute a different logo concept or generic gamepad icon for the approved brand mark.

## 7. Typography and hierarchy

- Inspect the logo lettering and existing brand guidance before selecting application typography. The logo's wordmark lettering does not automatically dictate the UI typeface.
- Prefer the existing readable UI typeface if it remains suitable; avoid adding a font dependency without a clear benefit.
- Use a compact, confident heading hierarchy and highly legible body text.
- Keep button labels, scores, timers, streak counts, and leaderboard values easy to scan.
- Use tabular numerals for scores, timers, rankings, and other changing numeric values where supported.
- Do not use novelty display fonts for body copy or dense game instructions.

## 8. Component and interaction guidance

- **Primary button:** brand primary fill with a verified accessible foreground; clear hover, active, disabled, and focus states.
- **Secondary button:** neutral or outlined treatment; brand color used as a restrained border/text accent.
- **Links:** visually identifiable without relying on color alone.
- **Navigation:** clear current-page/selected state; avoid painting the entire navigation bar in a saturated brand color.
- **Cards and panels:** neutral surfaces, subtle borders/elevation, consistent radii and spacing.
- **Inputs:** visible labels, clear boundaries, error text, and keyboard focus.
- **Game states:** use shape, text, iconography, or patterns in addition to color; do not rely on color alone.
- **Streaks, scores, leaderboards:** use brand emphasis sparingly; keep status and ranking semantics clear.
- **Motion:** short, purposeful transitions; respect reduced-motion preferences.
- **Responsive behavior:** design mobile-first, with touch targets and readable game controls.

## 9. Game-specific identity

The shared GAMEPAD.win shell should provide consistent navigation, typography, surfaces, and interaction behavior. Individual games may retain their own accent colors where that helps recognition, but:
- game accents must not compete with the platform's primary brand;
- all game accents must pass contrast and accessibility checks;
- semantic status colors remain consistent across games;
- game-specific styling must be implemented through named tokens/configuration, not scattered one-off literals.

Do not make CrickIQ's existing cricket identity the default palette for the whole platform.

## 10. Accessibility and verification

Verify the implemented combinations, not just the raw brand swatches.

- Meet WCAG 2.2 AA contrast targets: 4.5:1 for normal text and 3:1 for large text; non-text controls and meaningful graphical boundaries should generally meet 3:1 against adjacent colors.
- Check primary/secondary buttons, links, focus rings, selected navigation, badges, disabled states, form errors, scoreboards, and game boards in both themes.
- Do not rely on hue alone to communicate state.
- Ensure keyboard focus is visible and not obscured.
- Respect `prefers-reduced-motion`.
- Test at mobile and desktop breakpoints.
- Record contrast failures and the token adjustments made to resolve them.

A brand color failing contrast is not permission to alter the logo. Adjust the UI tint, background, or foreground pairing while preserving the approved artwork.

## 11. Implementation acceptance checklist

- [ ] Inspected the actual approved WebP master and recorded its dimensions, aspect ratio, color mode, and background/transparency.
- [ ] Sampled and documented exact logo-derived HEX/RGB values with provenance; no guessed values remain.
- [ ] Distinguished logo-derived colors from supporting UI neutrals and semantic status colors.
- [ ] Defined centralized semantic tokens for brand, surfaces, content, interaction, and status.
- [ ] Implemented coherent light and dark mappings.
- [ ] Applied tokens to shared components and the GAMEPAD.win application shell.
- [ ] Preserved game-specific accents only where appropriate and accessible.
- [ ] Verified logo legibility, clear space, and aspect ratio in actual UI placements.
- [ ] Documented all derived favicon/PWA/social assets and their dimensions.
- [ ] Tested key color combinations for WCAG 2.2 AA contrast in both themes.
- [ ] Added or updated automated checks where practical to prevent accidental hard-coded brand colors.
- [ ] Confirmed no game rules, scoring, challenge cadence, persisted identifiers, or data contracts changed as a side effect.

## 12. Maintenance

When the logo or brand direction changes, update this document and the central token definitions together. Any palette change must identify whether it is a new owner-approved logo-derived color or a supporting UI adjustment. Do not silently drift from the selected Option 2 identity.
