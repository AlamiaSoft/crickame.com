# ADR-007: Parametric SVG-First Strategy for In-Game UI Elements & Emblems

- **Status:** Accepted
- **Date:** 2026-12-01
- **Applies To:** GAMEPAD Platform (`apps/web`, `/labs` Skin Engine, Puzzle/Arcade/Card/Kids UI kits)

## Context

GAMEPAD supports live brand skinning across 25+ screens and games via `/labs` (`apps/web/src/labs/skin-engine.ts`), where administrators customize core palettes, category accents, gold CTAs, typography, and in-game 3D cells/boards in real time.

Generating per-color raster `.webp` sprites (e.g., 7 separate glossy cubes for emerald, sky, orange, gold, ruby, lilac, and pearl) introduces structural drawbacks:
1. **Color lock-in:** Baked raster hues ignore `/labs` palette and category-accent changes, breaking platform-wide skin cohesion.
2. **Aspect-ratio distortion:** Square raster tiles stretch awkwardly on non-square cells (e.g., Word Ladder letter rows, Target Six tiles, virtual keyboard keys).
3. **Asset & generation bloat:** Every new theme color, state variant, or badge hue requires fresh image generation, slicing, QA, and extra bytes (~50–70 KB per color family).

## Decision

Adopt a **Parametric SVG-First, Hybrid Raster** asset strategy for all in-game UI components, tiles, slot wells, and badges:

1. **Default to Parametric SVG + CSS for geometric & recolorable UI elements:**
   - Glossy 3D game cells, recessed board slot wells, keycaps, pills, rank badges, streak flames, and simple geometric emblems MUST be authored as parametric SVGs rather than per-color raster image sets.
   - One vector geometry template replaces N color-variant image files, keeping payload under ~1–2 KB and guaranteeing crisp rendering at every DPI and aspect ratio.
2. **Use the right SVG coloring mechanism for each rendering surface:**
   - **Browser invariant (critical failure mode):** External SVGs referenced via CSS `background-image: url('/assets/foo.svg')` are isolated by the browser and **cannot read host CSS custom properties (`var(--gp-accent)`)**.
   - **Pattern A — Dynamic SVG Data-URIs in `compileSkinCss(skin)`:** When compiling skin CSS in JavaScript, stamp resolved hex tokens (`skin.accent`, `skin.gold`, `darkenHex(...)`) directly into compact `data:image/svg+xml` strings for tile states and 9-slice board bezels. Zero external network requests, 100% live `/labs` color sync.
   - **Pattern B — Monochrome Gloss/Bevel SVG Overlay + CSS `background-color`:** When individual games assign dynamic per-tile tier colors via CSS classes (e.g., Merge Rush tiers, GridLock states), apply the color via CSS `background-color` and layer a single transparent monochrome SVG (dark outer contour + top-left specular crescent + inner bottom bevel shade) on top.
   - **Pattern C — Inline `<svg>` / `<symbol>` Sprites:** For markup-owned emblems, trophies, and icons, render inline `<svg>` so `fill="var(--gp-*)"` works natively.
3. **Reserve raster `.webp` strictly for painterly / multi-material art:**
   - Use generated & extracted `.webp` assets (via `scripts/assets/extract-ui-sprites.mjs`) only when photorealistic/painterly detail, complex multi-stop metallic corner chamfers, illustrated mascots, or textured marketing/game covers cannot be economically expressed as compact vector paths.
   - Prefer a **hybrid composition** when ornate framing is desired: a single neutral/metallic 9-slice `.webp` board bezel paired with parametric SVG/CSS cells inside.

## Decision Matrix

| Asset Type | Preferred Format | Rationale |
|---|---|---|
| 3D puzzle cells, keycaps, slot wells | **Parametric SVG + CSS** | Infinite `/labs` skin sync, any aspect ratio, <2 KB total |
| Badges, shields, streak icons, HUD emblems | **Inline `<svg>` / `<symbol>`** | Native `var(--gp-*)` theming, crisp at all sizes |
| Simple beveled board frames | **SVG 9-slice (`border-image`)** | Adapts to active skin border/accent palette |
| Ornate painterly crests, mascots, textured covers | **Single `.webp` (extracted/optimized)** | Painterly richness where SVG paths become bloated |

## Consequences & Invariants

- **Economical by default:** Eliminates repeated image-generation cycles and keeps PWA offline cache budgets lean.
- **No per-color raster proliferation:** Do not check in N-color raster sets of identical geometry when one parametric SVG or monochrome gloss overlay achieves the same visual look.
- **Zero visual regression on non-square grids:** Vector tiles and CSS/SVG overlays must remain undistorted on 1:1 square cells as well as rectangular letter/number keys.
- **Keep `scripts/assets/extract-ui-sprites.mjs` available** for legitimate painterly raster assets (illustrated banners, ornate metallic bezels, character/mascot art).
