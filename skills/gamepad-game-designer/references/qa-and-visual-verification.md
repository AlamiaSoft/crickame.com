# QA & Icon-to-Gameplay Visual Verification Protocol

Reference module for [`skills/gamepad-game-designer/SKILL.md`](../SKILL.md). Defines the mandatory **14-Gate Pre-Ship Checklist**, the **Icon-to-Gameplay & Motion Consistency Audit**, and the concrete specifications for **automated Vitest contract checks** and the **interactive Labs Icon-vs-Stage harness**.

---

## 1. Mandatory 14-Gate Pre-Ship Verification Checklist

Every new or restyled GAMEPAD game MUST pass all 14 gates before completion:

### Visual & Icon-to-Stage Gates
1. **[ ] Art Direction & Choreography Contract Declared**: Game has a complete entry in `references/art-direction-contracts.md` and `luminous-primitives/contracts.ts` matching its `GameIconId` in `apps/web/src/assets/game-icons.ts`, including all 5 choreography moments (`onMove`, `onCheckpointOrMatch`, `onInvalid`, `onWin`, `onLose`).
2. **[ ] Zero Thick Black Outlines**: No `#090E22` / `#000000` thick comic outlines or flat sticker borders on boards, cells, tiles, cards, or canvas sprites.
3. **[ ] Sculpted 2.5D Depth & Luminous Bezel**: Primary board uses a 2px luminous gradient rim with `data-luminous-stage="true"`, and active pieces render extruded 2.5D lower bevel lips + inner glass hairlines (never flat 2D CSS squares).
4. **[ ] Official 3D Studio Icon Mounted**: `getGameIconSvg('<id>')` is visibly paired with the game title lockup (or arcade overlay) and visually echoes the board's frame, palette, and motifs.
5. **[ ] Unmistakable Four-State Readability**: Recessed Well, Idle, Active, Locked/Solved, and Error/Alert states are distinguishable by material/luminance AND icon/motion/text (never hue alone).

### Theme, Typography & Layout Gates
6. **[ ] Dual-Theme Parity (Dark & Light)**: Verified in both **Cosmic Sapphire Dark** (`html.dark`) and **Daylight Paper Light** (`html[data-gamepad-mode="light"]` / `[data-luminous-theme="light"]`) with WCAG AA contrast (`>= 4.5:1` text, `>= 3:1` UI). Zero hardcoded legacy `#0B1020`, `#141B33`, `#c3f400`, `Space Grotesk`, or `Inter` overrides.
7. **[ ] Above-the-Fold & Touch Targets**: All grid/difficulty tiers fit cleanly without horizontal overflow at `360px`, `390px`, `768px`, and `1440px`; interactive targets stay `>= 44×44px` (`>= 48px` in Kids Zone); mobile sticky chrome stays `<= 15%` viewport height.
8. **[ ] Zero-Pill Metadata & Tabular Numerals**: Static metadata uses unboxed `DM Mono` text with `·` separators; interactive selectors use segmented button tracks; all counters/timers/scores use `font-variant-numeric: tabular-nums`.

### Technical, Audio & Accessibility Gates
9. **[ ] SVG & Canvas Hygiene**: Zero duplicate `<linearGradient id="...">` across repeated tiles/stars; defensive star bounds clamping (`0..3`); Canvas 2D DPR capped at `<= 2` with fixed/clamped `dt`.
10. **[ ] Keyboard, Screen Reader & Reduced Motion**: Full keyboard navigation (`Arrow*`, `Enter`/`Space`, shortcuts), `#22F2FF` `focus-visible` rings, semantic `aria-label` states, `aria-live="polite"` announcements, and `@media (prefers-reduced-motion: reduce)` + `[data-reduced-motion="true"]` honored.
11. **[ ] Centralized Audio, Haptics & Wiring**: Uses `adultSound`/`kidsSound`, `haptics`, and `LuminousParticleSystem` / `particles`; all 6 platform registration points wired (icon, catalog, hub-renderer, routes, vite config, drawer).
12. **[ ] Clean Build & Lint**: `lint` (typecheck) and production `build` succeed with 0 errors.

### Motion, Feedback & Celebration Gates
13. **[ ] Live Action & Transition Feedback (`onMove`, `onCheckpointOrMatch`, `onInvalid`)**: Stepping between cells, flipping cards, locking checkpoints/matches, and hitting invalid/blocked actions all fire distinct compositor-only animations (`<= 360ms`), volumetric energy/beam cues, and non-hue inline status feedback—zero dead static state jumps.
14. **[ ] Win & Loss Celebration Parity (`onWin`, `onLose`)**: Completing a stage triggers a branded board resonance wave, kinetic ribbon/star-flare Canvas burst (`< 60` particles, `<= 1.5s`), and animated 3D SVG rating stars; losing or dead-ending displays a calm, non-punitive visual cue with immediate Undo/Retry controls.

---

## 2. Icon-to-Gameplay Visual & Kinetic Audit Rubric

When comparing a game's **3D Studio Icon** beside its **Live Interactive Stage**, score each criterion `PASS` or `FIX`:

| Check | What to Compare | Pass Standard |
|---|---|---|
| **Palette Lineage** | Icon base/accent gradients vs. board idle/active/locked pieces | Same dominant hues & luminance ladder (e.g., sapphire → cyan/molten gold → emerald), not unrelated flat CSS colors |
| **2.5D Depth & Lighting** | Icon extruded faces & specular rims vs. piece bevels | Identical top-left key light, extruded lower 2.5D lip, inner glass hairline, zero black comic outlines |
| **Motif Continuity** | Icon geometric hero shape vs. in-game symbols/nodes | Faceted vector motifs, lock-in beams, or conduits echo the icon cleanly without raw OS emoji mismatches |
| **Frame Proportion** | Icon container silhouette vs. board bezel | Thin 2px luminous rim matching the contract's frame archetype (`chamfered-sapphire`, `luminous-soft-glass`, `recessed-cosmic-viewport`, etc.) |
| **Live Motion & Juice** | Implied kinetic motion in icon vs. live play | Moves, checkpoints/flips, invalid blocks, wins, and dead-ends all exhibit responsive, reduced-motion-safe visual & audio feedback |
| **Light Mode Composure** | Icon & board on Daylight Paper `#F4F2EC` | Crisp contrast and luminous depth without muddy grey borders or unreadable white-on-white labels |

---

## 3. Phase 2 Specification: Automated Vitest Token & Contract Checks

> **Target Suite**: `apps/web/tests/luminous-design-contracts.test.ts` (to be implemented in Phase 2 alongside `luminous-primitives`).

Automated assertions to enforce on every PR / CI run:
1. **No Banned Legacy Tokens in Luminous Game Files**: Scan upgraded game HTML/CSS/TS files (`daily-flip`, `prism-pulse`, and every game opted into `data-luminous-stage="true"`) to assert zero regressions to banned legacy tokens (`#0B1020`, `#c3f400`, `Space Grotesk`, `Inter`) or thick `#090E22` outer tile strokes.
2. **Dual-Theme Coverage**: Assert every Luminous stylesheet declares corresponding `html[data-gamepad-mode="light"]` (or `html:not(.dark)`) rules for page backgrounds, boards, panels, and primary ink.
3. **Zero Duplicate SVG `<defs>` IDs**: Render each game's tile/card/star template helpers in jsdom and assert zero duplicate `id="..."` attributes across a full `4×4` or `6×6` board.
4. **Icon & Catalog Referential Integrity**: Assert every playable entry in `GAME_CATALOG` maps to a valid `GameIconId` in `apps/web/src/assets/game-icons.ts`, a valid `ICON_KEY_MAP` entry in `hub-renderer.ts`, and a resolvable path in `apps/web/src/routes.ts`.
5. **Skin-Engine Coexistence**: Verify `apps/web/src/labs/skin-engine.ts` preserves `[data-luminous-stage="true"]` elements without injecting legacy black-outlined `emblem-3d-sprite` rules onto them.

---

## 4. Phase 2 Specification: Labs Side-by-Side Icon-vs-Stage Visual Harness

> **Target View**: New **"Icon vs. Stage Audit"** tab inside `apps/web/labs.html` (`apps/web/src/labs/icon-stage-harness.ts`), implemented in Phase 2.

Functional design of the visual inspection harness:
- **Split Comparison Cards**: For each registered game contract, display a clean 2-column comparison panel:
  - **Left Column (Identity)**: Official `128×128` 3D Studio SVG icon (`getGameIconSvg(id)`) + extracted palette swatches + declared Art Direction Contract summary (`boardFrame`, `archetype`, `renderer`).
  - **Right Column (Live Presentation Preview)**: Live miniature board/stage preview built from `luminous-primitives` (showing all 4 piece states — Recessed Well, Idle, Active, Locked — inside the game's actual 2px luminous bezel) plus a direct `"Open Live Arena"` link.
- **Instant Theme & Viewport Toggles**: One-click switch between **Cosmic Sapphire Dark** and **Daylight Paper Light** plus **Mobile (390px)** / **Desktop** preview width so designers can spot icon-to-stage drift in seconds without clicking through 15 separate pages.
- **Interactive Parity Checklist**: Displays the game's 3 Icon-to-Stage parity assertions directly beneath each card for rapid human sign-off.
