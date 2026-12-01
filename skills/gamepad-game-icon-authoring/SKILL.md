---
name: gamepad-game-icon-authoring
description: Create or redesign bespoke Luminous 3D Isometric SVG game icons for GAMEPAD.win aligned to the platform's marketing artwork. Use when adding a new game to the catalog, replacing flat Material glyphs with studio 3D icons, or updating existing game icon art in apps/web/src/assets/game-icons.ts and /labs.
---

# GAMEPAD Game Icon Authoring Skill

Author zero-network, marketing-aligned **Luminous 3D Isometric SVG** game icons in [game-icons.ts](file:///e:/Alamia/crickame.com/apps/web/src/assets/game-icons.ts) that render crisply from `26px` chips to `128px` hero cards on both Obsidian Dark and Daylight Paper surfaces.

For shared SVG helper signatures, 30° isometric math, bloom filters, and color ramp recipes, read [`references/svg-primitives.md`](references/svg-primitives.md).

## Art Direction Standard (Marketing-Aligned Luminous 3D)

Every GAMEPAD game icon shares one studio visual language anchored to:
- `apps/web/public/assets/marketing/Game_marketing_artwork_with_puzz_optimized.webp`
- `apps/web/public/assets/marketing/Gaming_emblem_badges_set_optimized.webp`
- `apps/web/public/assets/marketing/GamePad_marketing_artwork_design_optimized (3).webp`

Design every icon to satisfy all six invariants:
1. **Outline-free sculpted depth:** Build form with 3-face isometric shading and luminous specular rim strokes (`0.9–1.5px`) rather than thick dark comic/emoji borders.
2. **Mechanic storytelling:** Depict the game's core action (e.g., a locking cube dropping along a light beam for GridLock, colliding numbered tiles on an energy wave for Merge Rush, holographic fanned cards with a split-platinum spade for Bhabi Thulla) in a distinct outer silhouette.
3. **Neon rim bloom:** Use lightweight SVG `<feGaussianBlur>` glow filters (`studioDefs(prefix)`) with a unique 2–3 character prefix per icon so gradient and filter IDs never collide.
4. **Signature kinetic accents:** Anchor the composition with a sweeping `cyan → violet → molten-gold` energy ribbon, a 4-point golden star flare (`star4()`), and 1–2 subtle crystal micro-shards.
5. **Cross-theme legibility:** Include the radial dark-indigo backdrop aura (`url(#<prefix>Bg)`) behind the focal object so bright neon rims stay crisp on Obsidian Dark, vibrant gradient cards, and Daylight Paper.
6. **Tight framing:** Use `viewBox="6 8 116 112"` (`width="128" height="128"`) to trim outer blur margin and maximize presence inside `64px` card slots and `28px–38px` small pills.

## Execution Workflow

### 1. Discover & design the silhouette
- Inspect `ALL_GAME_ICON_META` in [game-icons.ts](file:///e:/Alamia/crickame.com/apps/web/src/assets/game-icons.ts) to ensure the new game's silhouette, dominant hue pair, and focal metaphor are visually distinct from all existing games.
- **Done when:** You have a one-line focal concept (silhouette + primary/secondary luminous hues + mechanic cue) that does not duplicate an existing game icon.

### 2. Author the parametric SVG & register metadata
- Add the new slug to `GameIconId` and its metadata entry (`id`, `title`, `subtitle`, `cardGradient`, `motifId`, `hrefMatchers`) to `ALL_GAME_ICON_META` in [game-icons.ts](file:///e:/Alamia/crickame.com/apps/web/src/assets/game-icons.ts).
- Implement `build<Game>IconSvg()` reusing `studioDefs(prefix)`, `isoCube(...)`, and `star4(...)`, and wire it in `getGameIconSvg()`.
- Verify every `url(#...)` inside the new function references only IDs defined inside that same `<defs>` block.
- **Done when:** The icon compiles cleanly, uses a unique ID prefix, and is reachable via `getGameIconDataUri(id)`.

### 3. Wire into the Skin Engine & `/labs`
- Add the game's route selector to `gameRoutes` inside `buildGameIconPackCss()` in [skin-engine.ts](file:///e:/Alamia/crickame.com/apps/web/src/labs/skin-engine.ts).
- Use exact `a[href="/route"]` matching whenever a route is a prefix of other routes (for example, `a[href="/kids"]` vs `a[href*="number-steps"]`).
- **Done when:** Home (`/`), Today's Dailies, Puzzles (`/puzzles`), and `/labs` live previews automatically display the icon when `gameIconStyle === 'studio-3d-svg'`.

### 4. Visual multi-scale QA gate (mandatory)
- Render the 2×-DPR multi-scale contact sheet using the repo QA tool:
  ```bash
  node scripts/assets/preview-game-icons.mjs --out /tmp/game_icons_qa.png
  ```
- Visually inspect the generated PNG with `read_file` across all three bands:
  1. **Obsidian Dark (`92px`)** — check smooth gradients, glowing rims, zero broken filter references, zero emoji-like flat strokes.
  2. **In-context Home Hub Card (`64px`)** — check contrast and focal balance over the card's gradient + 3D SVG cover motif.
  3. **Daylight Paper (`38px`)** — check silhouette readability and zero faded/washed-out edges on light surfaces.
- Refine coordinates, contrast, or framing and re-render until every check passes cleanly.
- **Done when:** You have visually inspected the rendered PNG and confirmed all 3 scale/theme bands pass.

### 5. Automated verification
- Assert the new game's route selector in [skin-engine.test.ts](file:///e:/Alamia/crickame.com/apps/web/tests/skin-engine.test.ts).
- Run:
  ```bash
  pnpm typecheck
  pnpm vitest run apps/web/tests/skin-engine.test.ts
  ```
- **Done when:** Both commands exit `0` with all tests passing.

## Known Gotchas
- **Broken filter IDs silently hide elements:** A copy-pasted `filter="url(#glB)"` inside an icon whose `<defs>` defines `mrB` causes Chromium to omit that `<path>` completely. Always verify every `url(#...)` matches the icon's own prefix during Step 4 visual QA.
- **Heavy `<text>` at `38px`:** Keep embedded numerals/letters to 1–2 bold characters (`6`, `16`, `A`, `W`, `Z`) with strong dark-on-gold or white-on-deep-color contrast so small chips stay crisp.
