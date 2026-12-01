# Luminous 3D SVG Primitives & Palette Recipes

Reference for authoring icons inside [game-icons.ts](file:///e:/Alamia/crickame.com/apps/web/src/assets/game-icons.ts).

## Shared Helpers in `game-icons.ts`

### 1. `studioDefs(prefix: string)`
Emits four reusable `<defs>` entries scoped to `prefix`:
- `#<prefix>B` — Tight neon bloom filter (`feGaussianBlur stdDeviation="2.6"` + `feMerge`) for glowing rims, ribbons, cubes, and stars.
- `#<prefix>S` — Soft ambient drop-shadow blur (`stdDeviation="4.5"`) for board/slab floor shadows.
- `#<prefix>Bg` — Radial dark-indigo backdrop aura (`#09102A` → `#1A1744` → transparent) that guarantees strong contrast on both dark and light themes.
- `#<prefix>St` — Molten gold star gradient (`#FFFBEB` → `#FDE047` → `#F59E0B`).

Always render the backdrop aura first inside `<svg>`:
```xml
<circle cx="64" cy="66" r="53" fill="url(#<prefix>Bg)"/>
```

### 2. `isoCube(cx, cy, w, d, h, topFill, leftFill, rightFill, edgeColor)`
Generates a mathematically aligned 30° isometric 3D cube centered at `(cx, cy)`:
- `w`: horizontal half-width (e.g., `13.5` for 3×3 grid cells, `20–22` for hero cubes)
- `d`: isometric half-depth (`≈ w * 0.57`, e.g., `7.6` when `w = 13.5`)
- `h`: vertical extruded height (`11.5–17` for tiles, `20–50` for pillars)
- Uses 3 shaded faces + crisp `0.95–1.2px` luminous edge strokes (zero black outlines).

### 3. `star4(cx, cy, r, fill)`
Generates a sharp 4-point marketing-style star flare centered at `(cx, cy)` with outer radius `r`. Wrap primary stars (`r = 8–11`) in `<g filter="url(#<prefix>B)">` and use unblurred secondary sparkles (`r = 5–6.5`) in `#67E8F9` or `#E879F9`.

## Proven Luminous Color Ramps

| Material | Top Lit Face | Left Saturated Face | Right Shadow Face | Luminous Edge |
|---|---|---|---|---|
| **Neon Cyan** | `#B8FAFF` → `#22D3EE` | `#0EA5E9` → `#1D4ED8` | `#0284C7` → `#1E3A8A` | `#A5F3FC` / `#FFFFFF` |
| **Violet-Magenta** | `#F7B3FF` → `#C026D3` | `#A855F7` → `#581C87` | `#7E22CE` → `#3B0764` | `#F5D0FE` |
| **Radiant Gold** | `#FFF7B2` → `#FBBF24` | `#F59E0B` → `#B45309` | `#EA580C` → `#7C2D12` | `#FFFBEB` |
| **Emerald Jade** | `#A7F3D0` → `#10B981` | `#059669` → `#064E3B` | `#047857` → `#022C22` | `#A7F3D0` |
| **Electric Cobalt** | `#93C5FD` → `#3B82F6` | `#2563EB` → `#1E3A8A` | `#1D4ED8` → `#172554` | `#BFDBFE` |
| **Crimson Ruby** | `#FF7A8A` → `#F43F5E` | `#E11D48` → `#881337` | `#9F1239` → `#4C0519` | `#FFE4E6` |

## Signature Sweeping Ribbon Curve
Use a tapered dual-curve ribbon behind or in front of the hero object to tie the icon directly to `Gaming_emblem_badges_set_optimized.webp`:
```xml
<path d="M22 86C40 112 88 112 110 82 117 72 119 56 114 44 115 58 109 73 98 83 77 102 44 102 25 84Z"
      fill="url(#<prefix>Swirl)" filter="url(#<prefix>B)"/>
```

## QA Renderer Command
```bash
node scripts/assets/preview-game-icons.mjs --out /tmp/game_icons_qa.png
```
Uses the repo's Playwright + TypeScript dependencies (`apps/web/package.json`) with automatic fallback to system Edge/Chrome — zero native image packages required.
