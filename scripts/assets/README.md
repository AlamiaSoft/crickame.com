# GamePad UI Asset & Sprite Extraction Tooling

Reusable CLI utilities for slicing, alpha-keying, normalizing, and QA-checking generated or painted UI sprite sheets into lightweight transparent `.webp` assets.

> **Before generating raster sprites, read [ADR-007: Parametric SVG-First Strategy](../../.ai/permanent/adr/ADR-007-parametric-svg-first-game-ui-assets.md).**
> For recolorable 3D puzzle cells, slot wells, and geometric emblems, prefer **parametric SVG + CSS** (dynamic SVG data-URIs in `skin-engine.ts`, monochrome gloss SVG overlays over CSS `background-color`, or inline `<svg>`) so assets dynamically follow `/labs` skins at ~1–2 KB. Use `extract-ui-sprites.mjs` specifically for **painterly / multi-material raster art** (ornate metallic bezels, illustrated crests, mascots, textured banners).

## Prerequisites

- Node.js 20+
- Workspace dependencies installed (`pnpm install` — uses the Playwright package already installed in `apps/web/package.json`, with automatic fallback to system Edge/Chrome if bundled Chromium is absent).
- Zero native image bindings (`sharp`, `ImageMagick`, `Pillow`) required.

## Usage: `extract-ui-sprites.mjs`

```bash
node scripts/assets/extract-ui-sprites.mjs --help
```

### Example: Re-extract the Emblem 3D Sprite Kit

```bash
node scripts/assets/extract-ui-sprites.mjs \
  --cells path/to/validation_3d_puzzle_cells.jpg \
  --board path/to/validation_3d_board_frame.jpg \
  --out-dir apps/web/public/assets/ui/emblem-3d \
  --qa-out /tmp/emblem_3d_qa.png
```

### Example: Slice a Custom 4×2 Badge Sheet

```bash
node scripts/assets/extract-ui-sprites.mjs \
  --cells path/to/badges_sheet.png \
  --grid 4x2 \
  --margin 0.05 \
  --cells-map "badge-fire:0:0,badge-trophy:0:1,badge-star:0:2,badge-crown:0:3" \
  --cell-size 192 \
  --cell-tolerance 16 \
  --out-dir apps/web/public/assets/ui/badges
```

## Notes & Limitations

- Flood-fill background stripping expects a reasonably uniform outer background behind each sprite (`--cell-tolerance` and `--board-tolerance` tune the Euclidean RGB distance threshold).
- Always visually inspect the `--qa-out` light/dark checkerboard PNG after extraction to verify zero dark/light fringe halos or clipped contours before committing sprites to `apps/web/public/assets/ui/`.

## Usage: `preview-emblem-svg.mjs`

Renders a 2×-DPR visual QA contact sheet of the zero-network **Parametric Emblem 3D SVG Kit** (`apps/web/src/labs/emblem-3d-svg.ts`) including all 6 board frame silhouettes and all 8 game card cover motifs:

```bash
node scripts/assets/preview-emblem-svg.mjs --out /tmp/emblem_svg_qa.png
```

## Usage: `preview-game-icons.mjs`

Renders a 2×-DPR multi-scale visual QA contact sheet (`112px` hero dark, `66px` live Home Hub cards, `44px` + `26px` Daylight Paper legibility strip) of the bespoke 3D SVG game icons in `apps/web/src/assets/game-icons.ts`:

```bash
node scripts/assets/preview-game-icons.mjs --out /tmp/game_icons_qa.png
```
