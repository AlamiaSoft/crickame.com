---
name: gamepad-game-designer
description: >
  Canonical Visual Design, Game Architecture & Presentation Skill for GAMEPAD.win
  (play.gamepad.win). Enforces the 5-Layer Identity vs. Presentation architecture,
  outline-free Luminous 3D Studio Glass & Neon design system, --gp-* dual-theme
  parity (Cosmic Sapphire Dark & Daylight Paper Light), Icon-to-Gameplay translation
  contracts, Arena Archetypes (Puzzle, Arcade Canvas, Card Table, Kids Safe Play),
  reusable luminous-primitives specs, platform registration, and QA verification.
---

# GAMEPAD Game Visual Design & Architecture Skill (Canonical Hub)

Use this skill whenever creating, restyling, auditing, or polishing **any GAMEPAD Play Platform game, arena, hub, or interactive surface** (`apps/web/*.html`, `apps/web/src/games/*`, `apps/web/src/hubs/*`, `apps/web/src/assets/game-icons.ts`).

**Single Source of Truth**: This skill operationalizes [`docs/design/VISUAL-DIRECTION.md`](../../docs/design/VISUAL-DIRECTION.md). It supersedes the older redesign draft in `docs/branding/GamePad.win Home Redesign-project/skills/` and absorbs the earlier `skills/gamepad-luminous-ui/` rules into one conflict-free family.

---

## 0. Mandatory Reference Routing

Read this hub first, then load the exact reference modules needed for your task before writing code:

| Task / Need | Mandatory Reference Module |
|---|---|
| **Cosmic Obsidian + Isometric 3D Master Standard & Anti-Clone Matrix (Authoritative)** | [`references/cosmic-isometric-3d-system.md`](references/cosmic-isometric-3d-system.md) |
| **Reusable Single-File / Platform Game Prompt Pack** | [`references/prompt-pack.md`](references/prompt-pack.md) |
| **Lighting, 2.5D bevels, DOM/CSS & Canvas 2D material recipes, SVG hygiene, `luminous-primitives` API** | [`references/luminous-materials-and-primitives.md`](references/luminous-materials-and-primitives.md) |
| **Cell travel beams, 3D card flips, checkpoint ignition, recoil, win/loss celebrations & reduced-motion rules** | [`references/motion-and-feedback-choreography.md`](references/motion-and-feedback-choreography.md) |
| **Per-game visual identity, board frames, motifs, and Art Direction + Choreography Contract template** | [`references/art-direction-contracts.md`](references/art-direction-contracts.md) |
| **Daily puzzles, Arcade Canvas loops, Card Tables, Kids Safe Play rules** | [`references/domain-archetypes.md`](references/domain-archetypes.md) |
| **Icon-to-Gameplay audit, 14-Gate QA checklist, Vitest token tests & interactive Labs Icon-vs-Stage harness spec** | [`references/qa-and-visual-verification.md`](references/qa-and-visual-verification.md) |

---

## 1. Core Architectural Distinction: Game Identity vs. Game Presentation

Every GAMEPAD game MUST feel unmistakably its own while sharing the same studio craft. Enforce this strict **five-layer separation**:

| Layer | Responsibility | Ownership |
|---|---|---|
| **1. Game Icon** | Distinctive silhouette, palette hook, and visual promise (`apps/web/src/assets/game-icons.ts`) | Unique per game |
| **2. Game-Specific Art Direction & Choreography Contract** | Signature materials, board frame archetype, focal motifs, state-color mapping, and required animation cues (`onMove`, `onCheckpointOrMatch`, `onInvalid`, `onWin`, `onLose`) | Unique per game |
| **3. Shared Design System** | Outline-free sculpted 2.5D studio lighting, extruded bevel lips, inner glass hairlines, volumetric glows, kinetic star flares, `--gp-*` tokens, typography, motion, audio/haptics | Shared platform-wide |
| **4. Gameplay Renderer & Primitives** | Sculpted 2.5D board frames, tiles, energy conduits, 3D flip cards, Canvas 2D shaders, and `LuminousParticleSystem` (`luminous-primitives` alongside legacy `emblem-3d-svg.ts`) | Shared primitives, parameterized per game |
| **5. Game Shell** | Category arena archetype (Puzzle, Arcade Canvas, Card Table, Kids), universal header, HUD, stats, controls, result screen, and catalog registration | Shared per category archetype |

**Rule of Thumb**: Never ship flat, static gradient squares (violates Layers 2 & 3), never omit move/checkpoint/invalid/win/loss feedback animations, and never invent ad-hoc fonts, heavy black comic strokes, or uncalibrated dark-only colors.

---

## 2. Shared Design System (Layer 3 Invariants)

### A. Outline-Free Sculpted 2.5D Luminous Material Grammar
1. **Zero Thick Black Cartoon Outlines**: NEVER render chunky `#090E22` / `#000000` outer comic strokes or jelly/candy white pill-blob highlights on playable tiles, cards, sprites, or board frames.
2. **Sculpted 2.5D Physical Depth**: Active tiles and pieces MUST feel extruded, never flat 2D CSS squares. Pair a `4px–5px` shaded lower 3D pedestal lip (`0 4px 0 <lip-color>` + ambient cast shadow), directional top-left specular catch-light (`inset 0 1.5px 0 rgba(255,255,255,0.58)`), and a `4px`-inset translucent inner glass hairline frame (`::after`) echoing the 3D icons.
3. **2px Luminous Gradient Board Bezel**: Frame primary boards and viewports inside a deep recessed well bordered by a **2px razor-sharp gradient rim** drawn from the game's Art Direction Contract, with faint internal blueprint grid hairlines where appropriate.
4. **Volumetric Energy & Kinetic Flares**: Represent connections, paths, and focal energy via 3-pass glowing conduits (`bloom + core + white filament`), vertical lock-in beams on active heads, and 4-point golden/cyan star flares (`star4` / `LuminousParticleSystem`) during checkpoints, matches, and wins.
5. **Canonical Material Roles** (exact CSS `[data-material="..."]` & TS `LuminousMaterialRole` values):
   - `recessed-well`: Deep translucent recessed pocket with inner cast shadow and faint bottom catch-light.
   - `sapphire`: Sculpted sapphire-violet beveled 2.5D glass with inner hairline and centered faceted emblem.
   - `cyan`: Luminous neon cyan-cobalt energy prism (`#6CEBFF → #08BCEB → #1769F5`) for active paths & energized pieces.
   - `gold`: Radiant **Molten-Gold** holographic 2.5D glass (`#FEF08A → #FFC21C → #D97706`) for checkpoints, reveals, and active heroes.
   - `emerald`: Luminous **Emerald-Teal Crystal** (`#6EE7B7 → #10B981 → #047857`) for locked/matched/solved resonance.
   - `amethyst`: Prism amethyst crystal (`#E879F9 → #A855F7 → #6D28D9`) for special modifiers, magic, or secondary tiers.
   - `ruby`: Arcade ruby / rose-crimson flare (`#FDA4AF → #F43F5E → #BE123C`) paired with recoil motion (`<= 240ms`) and explicit text/icon feedback — **never hue alone**.

### B. Canonical Dual-Theme Tokens (`--gp-*`)
Consume semantic `--gp-*` tokens everywhere. **Hardcoded legacy tokens (`#0B1020`, `#141B33`, `#c3f400`, `Space Grotesk`, `Inter`) are banned in new and upgraded work.**

| Token | Cosmic Sapphire (Dark Default) | Daylight Paper (Light Mode) | Usage |
|---|---|---|---|
| `--gp-bg` | `#070B1E` | `#F4F2EC` | Page canvas |
| `--gp-surface` | `#101733` | `#FFFFFF` | Elevated glass/surface panel |
| `--gp-surface-2` | `#18224A` | `#ECE9E0` | Recessed tracks & secondary controls |
| `--gp-border` | `#28376B` | `#D5CFC0` | Hairline structural borders |
| `--gp-text` | `#F8FAFF` | `#14161F` | Primary ink (`>= 4.5:1` contrast) |
| `--gp-muted` | `#9FB0D9` | `#575E73` | Secondary copy & quiet metadata |
| `--gp-accent` | `#08BCEB` | `#2563EB` | Interactive focus & brand accent |
| `--gp-gold` | `#FFC21C` | `#F5B51C` | Active reveal, checkpoints, rewards, stars |
| `--gp-accent-success` | `#22E58B` | `#16A34A` | Locked/matched/solved resonance |

- **Light Mode Parity**: Support BOTH `html.dark` (`data-gamepad-mode="dark"`) and `html[data-gamepad-mode="light"]` (`html:not(.dark)`).
- **Arcade Canvas Exception**: On real-time Arcade games, the surrounding chrome, header, and overlays adapt to Daylight Paper in Light Mode while the inner `<canvas>` arena may stay a recessed cosmic sapphire viewport framed by a luminous bezel.
- **Hard Boundaries**: Marketing pages (`/landing`, `/privacy`, `/terms`) stay untouched by Play Platform skins; Kids Zone (`/kids`, `/piano`, `/bubbles`, `/learn`) maintains COPPA-safe visual isolation when `isolateKids: true`.

### C. Typography, Anti-Clutter & Zero-Pill Discipline
- **2+1 Type System**: `Bricolage Grotesque` (Display, 600–800) · `Plus Jakarta Sans` (Body & UI, 400–700) · `DM Mono` (`font-variant-numeric: tabular-nums` for all counters, timers, scores, and quiet metadata).
- **Zero-Pill Metadata**: Render static metadata (date, board size, par, mode) as unboxed inline monospace text separated by `·` — never candy pill capsules.
- **Segmented Controls Only**: Render interactive board-size, difficulty, or mode selectors as `<button>` elements inside one recessed segmented track.
- **Vector Stars & Emblems**: Use crisp outline-free inline `<svg>` stars and emblems with defensive bounds clamping (`Math.max(0, Math.min(maxStars, stars))`) and **zero duplicate `<linearGradient id="...">` collisions** across repeated pieces.

### D. Skin-Engine Coexistence (`data-luminous-stage="true"`)
- Mark bespoke outline-free Luminous boards, tiles, cards, canvases, and segmented controls with `data-luminous-stage="true"` so `apps/web/src/labs/skin-engine.ts` preserves their sculpted surfaces instead of overriding them with legacy `emblem-3d-sprite` dark-outlined cubes or generic `main button` `!important` rules.
- Never add new game routes to `PRESERVED_GAME_UI_PATHS` just to bypass skinning — use `data-luminous-stage="true"` so the page still inherits universal shell fonts, theme toggles, and header controls.

---

## 3. Mandatory Icon-to-Gameplay Translation Workflow

Before coding any new game or restyling an existing game, complete this 6-step translation pass (documented in [`references/art-direction-contracts.md`](references/art-direction-contracts.md) and [`references/motion-and-feedback-choreography.md`](references/motion-and-feedback-choreography.md)):

1. **Inspect or Author the 3D Studio Icon**: Examine the game's icon in `apps/web/src/assets/game-icons.ts` (or author a new outline-free isometric 3D SVG icon using `studioDefs`, `isoCube`, and `star4`).
2. **Extract 5 Visual & Kinetic Anchors**:
   - *Board Frame Geometry* (e.g., chamfered sapphire for GridLock, luminous soft-bevel glass for Daily Flip, recessed cosmic viewport for Arcade, emerald felt oval for Cards).
   - *Sculpted 2.5D Idle Surface* (color stops + extruded lower lip + inner glass hairline matching the icon's base pieces).
   - *Hero Energy / Active Accent* (matching the icon's glowing path beam, orb, ribbon, or focal tile).
   - *Signature Geometric Motif* (outline-free faceted emblem or keyhole/starburst carried from icon into playable pieces).
   - *Implied Motion Story* (what moves, glows, flips, ignites, recoils, or cascades when the icon comes alive in gameplay).
3. **Declare the Art Direction & Choreography Contract**: Fill out the game's contract entry (including `choreography: { onMove, onCheckpointOrMatch, onInvalid, onWin, onLose }`) in `references/art-direction-contracts.md` and `luminous-primitives/contracts.ts`.
4. **Mount the Icon in the Title Lockup**: Pair `getGameIconSvg('<id>')` directly beside the game's compact title lockup (or floating arcade title overlay) for instant icon-to-stage brand cohesion.
5. **Wire Shared 2.5D & Motion Primitives**: Consume `luminous-primitives` (CSS 2.5D tiles, SVG energy conduits, 3D flip wrappers, Canvas helpers, and `LuminousParticleSystem`) rather than reinventing flat CSS boxes.
6. **Run the Interactive Icon-to-Gameplay Parity Check**: Visually and interactively test the live stage beside its 3D icon in both Cosmic Dark and Daylight Paper modes—verifying movement, checkpoints/matches, invalid recoil, win celebration, dead-end/loss feedback, and Reduced Motion compliance.

---

## 4. Four Arena Shell Archetypes (Layer 5)

Pick the exact shell archetype matching the game's category (detailed in [`references/domain-archetypes.md`](references/domain-archetypes.md)):

1. **Daily & Grid Puzzle Arena** (`/puzzles/*`): `<gamepad-header variant="arena" back-href="/puzzles">`, compact top title lockup + segmented difficulty track, single dominant focal board sized with `min(100%, 480px, calc(100dvh - 245px))`, desktop 2-column split (`minmax(0, 1.15fr) minmax(0, 0.92fr)`), mobile single-column stack with board above the fold, and luminous Result card.
2. **Full-Viewport Arcade Canvas Arena** (`/arcade/*` or `/cosmic-dash`): Locked `100dvh`, `overflow: hidden`, `touch-action: none` live `<canvas>` viewport framed by a 2px luminous bezel; slim floating translucent top HUD (`<= 15%` mobile height); Start / Pause / Game-Over glass overlays; pointer/touch drag + keyboard controls; fixed-timestep clamped `dt` game loop.
3. **Landscape Card & Tabletop Arena** (`/cards/*`, `/board/*`): Landscape-first seated table layout (`env(safe-area-inset-*)` notch clearance), luminous felt/tabletop framing, fanned playable hand with clear lift + non-hue turn indicators, and pure rules engine decoupled from rendering.
4. **Kids Safe Play Arena** (`/kids/*`, `/piano`, `/bubbles`, `/learn`): Isolated friendly mode, `>= 48px–72px` targets, gentle non-punitive feedback, voice/icon cues, zero ads/chat/external links, and parent PIN/math exit gate.

---

## 5. Motion, Audio, Accessibility & Performance Guardrails

- **Motion**: Animate ONLY `transform`, `opacity`, and `filter` (compositor-only). Micro-interactions `<= 200ms`, card/tile flips `<= 360ms` using `cubic-bezier(0.22, 1, 0.36, 1)`. Honor `@media (prefers-reduced-motion: reduce)`. Never block player input during animation for `> 300ms`.
- **Audio, Haptics & Particles**: Wire centralized `adultSound` (or `kidsSound`), `haptics`, and `particles` from `@crickiq/game-engine`. Never spawn duplicate standalone `AudioContext` instances unless strictly required.
- **Accessibility**: WCAG AA contrast (`>= 4.5:1` text, `>= 3:1` UI), touch targets `>= 44×44px` (`>= 48px` in Kids Zone), visible `#22F2FF` `focus-visible` rings, keyboard grid/action navigation (`Arrow*`, `Enter`/`Space`, `U`/`Z` Undo, `H` Hint, `R` Reset, `P`/`Escape` Pause), semantic `aria-label` states, and an `aria-live="polite"` status announcer.
- **Performance**: Retina `devicePixelRatio` capped at `<= 2` on Canvas 2D; zero per-frame object allocations in tight arcade loops; zero duplicate SVG `<defs>` IDs; lazy chunk loading respecting the PWA precache budget (`< 800 KiB`).

---

## 6. Platform Registration Checklist (Every New Game)

A new game is incomplete until wired into all 6 platform entry points:
1. **3D Studio Icon**: Add `GameIconId`, `ALL_GAME_ICON_META`, and `build<Game>IconSvg()` in `apps/web/src/assets/game-icons.ts`.
2. **Centralized Catalog**: Register entry in `packages/game-engine/src/catalog.ts` (`GAME_CATALOG` or `KIDS_ACTIVITIES`).
3. **Hub Icon Map**: Map `iconKey` in `apps/web/src/components/hub/hub-renderer.ts` (`ICON_KEY_MAP`).
4. **Clean Routing**: Register canonical route, short alias, and `GAME_SLUG_TO_CANONICAL_URL` in `apps/web/src/routes.ts`.
5. **Vite Multi-Page Entry**: Add HTML entry to `build.rollupOptions.input` in `apps/web/vite.config.ts` (unless hosted inside `arcade-play.html`).
6. **Drawer Navigation**: Add category link in `apps/web/src/components/shell/drawer.ts`.

---

## 7. Pre-Ship Verification

Before marking any game or visual change complete, pass all **14 gates** in [`references/qa-and-visual-verification.md`](references/qa-and-visual-verification.md) — including the Icon-to-Gameplay Parity Audit, Motion & Win/Loss Feedback Verification, Dual-Theme Contrast Check, `lint`, and `build`.
