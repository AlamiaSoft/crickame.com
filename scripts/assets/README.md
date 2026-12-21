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

## Local GPU (GTX 1080 Ti · Legacy `cu126` · SD 1.5) & Spiffy Asset Studio

> **Pascal `sm_61` Compatibility Note:** On NVIDIA GTX 10-series GPUs (such as the GTX 1080 Ti 11 GB), use the **ComfyUI Windows Portable NVIDIA Legacy `cu126` build** rather than modern CUDA 12.8+ wheels, and start with **SD 1.5 FP16 checkpoints (`dreamshaper_8.safetensors`, `batch_size = 1`)**. Delegate heavy autotile packing, BiRefNet RGBA cutouts, normal-map lighting, and sprite-sheet slicing to **Spiffy Asset Studio** (`https://github.com/JaySpiffy/GameAssetStudio`, MCP server `studio_mcp/server.py`).

### `setup-local-gpu-tools.ps1`

Diagnoses GPU/ComfyUI/Spiffy readiness, optionally extracts a downloaded `cu126` archive, downloads `DreamShaper 8`, clones Spiffy Asset Studio, and prints the Antigravity MCP snippet:

```powershell
.\scripts\assets\setup-local-gpu-tools.ps1 -CheckOnly
.\scripts\assets\setup-local-gpu-tools.ps1 -InstallRoot E:\AI-Tools -CloneSpiffy
```

### `generate-local-gpu.mjs`

Zero-dependency Node 20+ CLI bridge from GamePad Visual Identity Art Bibles (`critterlink`, `orbitlink`, `brickit`, `cat-jump`) to local ComfyUI (`http://127.0.0.1:8188`):

```bash
node scripts/assets/generate-local-gpu.mjs --check
node scripts/assets/generate-local-gpu.mjs --game critterlink --recipe tileset_modular_platformer --subject "Mossy Woodland Cliffs" --dry-run
node scripts/assets/generate-local-gpu.mjs --game critterlink --recipe environment_tile --subject "Red-spotted toadstool spring pad" --out tmp/toadstool.png
```

### `import-spiffy-pack.mjs`

Imports PNG/JPG exports from Spiffy Asset Studio or ComfyUI, resizes and compresses them strictly under the `150 KB` CI asset budget (`apps/web/tests/perf-budget.test.ts`), and emits ready-to-paste `ApprovedAssetRef` JSON:

```bash
node scripts/assets/import-spiffy-pack.mjs --game critterlink --input tmp/toadstool.png --name toadstool-spring --recipe environment_tile
node scripts/assets/import-spiffy-pack.mjs --game woodland-trail --input-dir E:\AI-Tools\exports\woodland --manifest-out tmp/woodland-manifest.json
```
