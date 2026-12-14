# Luminous 3D Materials, Lighting & Reusable Primitives Specification

Reference module for [`skills/gamepad-game-designer/SKILL.md`](../SKILL.md). Defines the shared lighting, bevel, depth, and glow specifications for **both DOM/CSS and HTML5 Canvas 2D**, SVG gradient hygiene rules, and the exact API contract for the Phase 2 **`luminous-primitives`** module (designed to live alongside `apps/web/src/labs/emblem-3d-svg.ts`).

---

## 1. Studio Lighting, Bevel, Depth & Glow Physics

All GAMEPAD games share one consistent virtual light rig matching `apps/web/src/assets/game-icons.ts`:

| Property | Canonical Specification |
|---|---|
| **Key Light Direction** | Top-left (`132deg–148deg`), producing a crisp upper specular catch-light and soft lower-right bevel depth |
| **Outer Stroke Rule** | **Zero thick dark cartoon strokes** (`0px` `#090E22` / `#000` outline). Edges are defined by `1px` translucent rim borders (`rgba(255,255,255,0.28–0.85)`) |
| **Inner Specular Lip** | Top edge `inset 0 1.5px 0 rgba(255,255,255,0.48–0.88)`; bottom depth `inset 0 -3px 8px rgba(4,10,32,0.48)` |
| **Inner Hairline Frame** | `5px` inset (`4px` on compact 5×5/6×6 grids) with `1px solid rgba(255,255,255,0.22–0.36)` and diagonal `132deg` glass sheen |
| **Elevation Hierarchy** | Strictly 3 optical planes: (0) Atmospheric page canvas, (1) Recessed board well + translucent glass HUD (`1` card elevation max), (2) Sculpted interactive pieces |
| **Glow Budget** | Ambient bloom capped at `<= 24px` blur radius and `<= 0.45` alpha on active pieces (`<= 0.16` on resting board halos) so surfaces never wash out into blurry neon fog |
| **Nested Radius Math** | `r_inner = max(6px, r_outer - padding)` (e.g., `24px` board frame → `16px–18px` tile → `11px–12px` inner sheen) |

---

## 2. DOM / CSS Canonical Recipes

### A. Atmospheric Dual-Theme Page Canvas
```css
/* Cosmic Sapphire Dark (Default) */
body.gp-luminous-arena {
  background-color: var(--gp-bg, #070B1E);
  background-image:
    radial-gradient(62% 52% at 18% 28%, rgba(34, 211, 238, 0.14) 0%, transparent 70%),
    radial-gradient(56% 52% at 86% 12%, rgba(255, 194, 28, 0.14) 0%, transparent 68%),
    radial-gradient(60% 55% at 62% 92%, rgba(124, 58, 237, 0.14) 0%, transparent 72%);
  color: var(--gp-text, #F8FAFF);
  font-family: var(--gp-font-body, 'Plus Jakarta Sans', system-ui, sans-serif);
}

/* Daylight Paper Light Mode */
html[data-gamepad-mode="light"] body.gp-luminous-arena,
html:not(.dark) body.gp-luminous-arena {
  background-color: var(--gp-bg, #F4F2EC);
  background-image:
    radial-gradient(60% 50% at 16% 24%, rgba(37, 99, 235, 0.08) 0%, transparent 68%),
    radial-gradient(52% 48% at 86% 14%, rgba(245, 181, 28, 0.11) 0%, transparent 66%);
  color: var(--gp-text, #14161F);
}
```

### B. 2px Razor-Sharp Luminous Board Bezel (`data-luminous-stage="true"`)
```css
.gp-luminous-board[data-luminous-stage="true"] {
  position: relative;
  border-radius: 24px;
  background:
    radial-gradient(75% 65% at 22% 20%, rgba(34, 211, 238, 0.08) 0%, transparent 65%),
    radial-gradient(70% 60% at 84% 82%, rgba(255, 200, 61, 0.08) 0%, transparent 65%),
    linear-gradient(160deg, rgba(12, 20, 48, 0.94) 0%, rgba(7, 12, 31, 0.98) 100%);
  box-shadow:
    inset 0 2px 18px rgba(0, 0, 0, 0.6),
    -12px 0 36px rgba(34, 242, 255, 0.14),
    12px 0 36px rgba(255, 200, 61, 0.14),
    0 24px 56px rgba(2, 6, 20, 0.72);
  isolation: isolate;
}

.gp-luminous-board[data-luminous-stage="true"]::before {
  content: '';
  position: absolute;
  inset: 0;
  padding: 2px;
  border-radius: inherit;
  background: var(--gp-bezel-gradient, linear-gradient(125deg, #22F2FF 0%, #4F8DFF 38%, #A855F7 68%, #FFC83D 100%));
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  pointer-events: none;
  z-index: 3;
}
```

### C. Board Frame Archetype Variants
| Frame Archetype | Signature Geometry & Rim Gradient | Primary Games |
|---|---|---|
| `chamfered-sapphire` | Crisper `18px` radius + subtle inner corner tick bevels; `#22F2FF → #4F8DFF → #A855F7` | GridLock, Circuit Run |
| `luminous-soft-glass` | Pillowy `26px` radius + dual cyan/gold side halo; `#22F2FF → #4F8DFF → #A855F7 → #FFC83D` | Daily Flip, Prism Pulse |
| `emerald-prism-tray` | Recessed `22px` numeric tray; `#34D399 → #22D3EE → #FFC83D` | Merge Rush, Target Six |
| `recessed-cosmic-viewport` | `16px–20px` full-viewport arcade frame staying deep cosmic dark inside both themes; `#38F2FF → #A855F7 → #F43F5E` | BrickIt, Cosmic Dash, Galaxy Invaders |
| `emerald-felt-oval` | Sculpted emerald velvet oval with subtle brushed-gold inner rail | Bhaabi, Rung |

### D. Four Canonical Piece Materials (Outline-Free)
```css
/* 1. Recessed Empty Well */
.gp-well {
  background: linear-gradient(180deg, rgba(6, 11, 28, 0.85) 0%, rgba(13, 21, 49, 0.72) 100%);
  border: 1px solid rgba(112, 148, 255, 0.16);
  box-shadow: inset 0 3px 10px rgba(0, 0, 0, 0.55), inset 0 -1px 0 rgba(147, 197, 253, 0.14);
}

/* 2. Idle / Dormant / Covered (Sapphire-Violet Beveled Foil) */
.gp-tile-sapphire {
  background:
    radial-gradient(85% 65% at 24% 14%, rgba(125, 211, 252, 0.42) 0%, transparent 58%),
    linear-gradient(148deg, #38BDF8 0%, #2D64F0 44%, #5B21B6 100%);
  border: 1px solid rgba(186, 230, 253, 0.52);
  box-shadow:
    inset 0 1.5px 0 rgba(255, 255, 255, 0.55),
    inset 0 -3px 8px rgba(17, 12, 54, 0.48),
    0 8px 18px rgba(4, 10, 32, 0.48);
}

/* 3. Active / Selected / Revealed (Molten-Gold Holographic Glass) */
.gp-tile-gold {
  background:
    radial-gradient(85% 65% at 24% 16%, rgba(255, 251, 235, 0.55) 0%, transparent 56%),
    linear-gradient(148deg, #FFF7B2 0%, #FFC83D 46%, #EA580C 100%);
  border: 1px solid rgba(255, 251, 235, 0.85);
  box-shadow:
    inset 0 1.5px 0 rgba(255, 255, 255, 0.86),
    inset 0 -3px 10px rgba(154, 52, 18, 0.45),
    0 0 22px rgba(255, 200, 61, 0.42);
}

/* 4. Locked / Matched / Solved (Emerald-Teal Crystal) */
.gp-tile-emerald {
  background:
    radial-gradient(85% 65% at 25% 18%, rgba(153, 246, 228, 0.42) 0%, transparent 58%),
    linear-gradient(148deg, #34D399 0%, #0D9488 52%, #065F46 100%);
  border: 1px solid rgba(153, 246, 228, 0.72);
  box-shadow:
    inset 0 1.5px 0 rgba(255, 255, 255, 0.62),
    inset 0 -3px 10px rgba(4, 47, 46, 0.52),
    0 0 18px rgba(45, 212, 191, 0.34);
}
```

---

## 3. HTML5 Canvas 2D Luminous Material Recipes (Arcade & Action Games)

When rendering on `<canvas>`, NEVER draw flat `fillRect` boxes or thick black `strokeRect` outlines. Follow these Canvas 2D luminous recipes:

1. **Retina DPR Scaling**:
   ```ts
   const dpr = Math.min(window.devicePixelRatio || 1, 2);
   canvas.width = Math.floor(rect.width * dpr);
   canvas.height = Math.floor(rect.height * dpr);
   ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
   ```
2. **Outline-Free Sculpted Glass Brick / Block / Paddle (`drawLuminousBlock`)**:
   - Step 1: Rounded path (`ctx.roundRect(x, y, w, h, r)`) filled with a `148deg` `createLinearGradient` (bright top-left stop → rich core → deep lower-right bevel).
   - Step 2: Top specular crescent / diagonal gloss overlay (`rgba(255,255,255,0.34)` → `transparent` across upper 45%).
   - Step 3: Crisp `1px` luminous rim stroke (`rgba(255,255,255,0.55)` — NEVER black).
   - Step 4: Optional controlled glow (`ctx.shadowColor`, `ctx.shadowBlur <= 14`) strictly on hero entities (ball, laser, active power-up, player ship) — reset `ctx.shadowBlur = 0` immediately after drawing to protect 60fps mobile frame budgets.
3. **Luminous Energy Orb / Ball / Projectile (`drawLuminousOrb`)**:
   - Off-center radial gradient (`cx - r*0.3, cy - r*0.3`) transitioning `#FFFFFF → accent → deep rim`, plus a soft additive outer halo (`globalCompositeOperation = 'lighter'` at `0.28` alpha, restored to `'source-over'`).
4. **Energy Path / Polyline Conduit (`drawLuminousEnergyPath`) & Paddle Beam (`drawLuminousBeam`)**:
   - `drawLuminousEnergyPath(ctx, { points, width, coreColor, glowColor })`: Three-pass outline-free polyline stroke connecting path coordinates — wide soft bloom (`width * 2.4`, `0.24` alpha) → vibrant cyan-cobalt core (`width`, `0.95` alpha) → crisp white inner filament (`width * 0.34`, `0.9` alpha).
   - `drawLuminousBeam(ctx, { x, y, width, height, stops, glowColor })`: Horizontal/capsule glowing paddle bar or rail.
5. **Kinetic Star Flares (`drawLuminousStarFlare`) & Branded Ribbon Sweep (`drawLuminousRibbonSweep`)**:
   - Four-point diamond starbursts (`star4` geometry) and cyan→violet→gold kinetic arcs rendered on `<canvas>` via `LuminousParticleSystem` (capped at `< 60` particles, `1.5s` celebratory decay, automatically skipped under reduced motion).
6. **Sprite Baking for Dense Scenes**:
   - If a canvas draws `> 25` glowing pieces per frame (e.g., BrickIt bricks, asteroid fields), pre-render each material variant onto an offscreen `<canvas>` once on resize/theme change and stamp via `drawImage()` for rock-solid 60fps performance.

---

## 4. Inline SVG Gradient Hygiene

When rendering N repeated tiles, cards, or stars in the DOM:
- **BANNED**: Repeating `<defs><linearGradient id="sameId">` inside every tile (breaks SVG rendering in Safari/Firefox when a tile is hidden or removed).
- **ALLOWED**:
  1. Auto-incremented unique SVG `<defs>` IDs via `nextSvgUid(prefix)` (as used by `renderLuminousRatingStars` and `renderFacetedEmblemSvg`), OR
  2. Pure faceted polygons using `currentColor` + translucent white/tint highlight polygons (`fill="#FFFFFF" fill-opacity="0.42"`).

---

## 5. Canonical `luminous-primitives` Public Interface Contract

> **Architectural Decision (Confirmed)**: `src/ui/luminous-primitives/` (`apps/web/src/ui/luminous-primitives/` in prod) is the single source of truth alongside legacy `emblem-3d-svg.ts`. All material role names and function signatures below match the TypeScript exports 1:1.

```ts
export type LuminousMaterialRole =
  | 'recessed-well'
  | 'sapphire'
  | 'cyan'
  | 'gold'
  | 'emerald'
  | 'amethyst'
  | 'ruby';

export type LuminousFrameArchetype =
  | 'chamfered-sapphire'
  | 'luminous-soft-glass'
  | 'emerald-prism-tray'
  | 'recessed-cosmic-viewport'
  | 'emerald-felt-oval'
  | 'kids-soft-cloud';

export interface GameChoreographyContract {
  onMove: string;
  onCheckpointOrMatch: string;
  onInvalid: string;
  onWin: string;
  onLose: string;
}

// DOM & SVG Primitive Helpers (`dom.ts`)
export function createLuminousBoardFrame(options: LuminousBoardFrameOptions): {
  frameEl: HTMLDivElement;
  innerEl: HTMLDivElement;
};
export function renderLuminousRatingStars(earned: number, total?: number, idPrefix?: string): string;
export function renderFacetedEmblemSvg(shape: FacetedEmblemShape, role?: LuminousMaterialRole, size?: number, idPrefix?: string): string;
export function renderLuminousTileMarkup(options: LuminousTilePreviewOptions): string;
export function renderLuminousEnergyConduitSvg(options: LuminousConduitSvgOptions): string;
export function renderLuminousStarFlareSvg(size?: number, color?: string, idPrefix?: string): string;
export function renderLuminousKineticRibbonSvg(idPrefix?: string): string;

// Canvas 2D & Particle FX Helpers (`canvas.ts`)
export function drawLuminousViewportGrid(ctx: CanvasRenderingContext2D, width: number, height: number, step?: number, lineColor?: string): void;
export function drawLuminousBlock(ctx: CanvasRenderingContext2D, opts: LuminousBlockOptions): void;
export function drawLuminousBeam(ctx: CanvasRenderingContext2D, opts: LuminousBeamOptions): void;
export function drawLuminousOrb(ctx: CanvasRenderingContext2D, opts: LuminousOrbOptions): void;
export function drawLuminousEnergyPath(ctx: CanvasRenderingContext2D, opts: LuminousEnergyPathOptions): void;
export function drawLuminousStarFlare(ctx: CanvasRenderingContext2D, opts: LuminousStarFlareOptions): void;
export function drawLuminousRibbonSweep(ctx: CanvasRenderingContext2D, opts: LuminousRibbonSweepOptions): void;
export class LuminousParticleSystem { /* 60fps <60-particle star-flare & win celebration engine */ }
```

All helpers in `luminous-primitives` MUST guarantee:
- Zero thick black outer strokes (`#090E22` / `#000` strokes strictly prohibited).
- Sculpted 2.5D depth (extruded lower lip, inner glass hairline, top-left specular catch-light).
- Automatic `data-luminous-stage="true"` tagging on DOM elements for `skin-engine.ts` coexistence.
- Full Cosmic Sapphire Dark & Daylight Paper Light token resolution + `[data-reduced-motion="true"]` support.
