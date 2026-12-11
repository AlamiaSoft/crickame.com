# GAMEPAD.win Luminous 3D Design System — Architecture & Design Foundation Log

**Status:** Phase 1 & Phase 2 Design System Foundation Integrated (Individual Game Arena Migrations Queued Separately)  
**Canonical Visual Direction:** `docs/design/VISUAL-DIRECTION.md`  
**Canonical Agent Skill:** `skills/gamepad-game-designer/SKILL.md`  
**Reusable Runtime Primitives:** `apps/web/src/ui/luminous-primitives/`

---

## 1. Architectural Foundation — Game Identity vs. Game Presentation

To eliminate visual drift between GAMEPAD.win's bespoke 3D Studio SVG game icons and in-game stages, the platform enforces a strict 5-layer architectural boundary:

| Layer | Responsibility | Source of Truth |
| :--- | :--- | :--- |
| **1. Game Icon** | Distinctive identity, silhouette, and visual promise | `apps/web/src/assets/game-icons.ts` |
| **2. Game-Specific Art Direction** | Signature materials, motifs, frame archetype, and 4-color palette extracted from the icon | `skills/gamepad-game-designer/references/art-direction-contracts.md` & `apps/web/src/ui/luminous-primitives/contracts.ts` |
| **3. Shared Design System** | Lighting (top-left specular), outline-free depth, typography (`Bricolage Grotesque` / `Plus Jakarta Sans` / `DM Mono`), dual-theme parity, and zero-pill discipline | `docs/design/VISUAL-DIRECTION.md` & `apps/web/src/ui/luminous-primitives/luminous-primitives.css` |
| **4. Gameplay Renderer** | Outline-free DOM/CSS tiles, 2px gradient board bezels, SVG stars/emblems, and 60fps Canvas 2D primitives | `apps/web/src/ui/luminous-primitives/{dom,canvas}.ts` |
| **5. Game Shell** | `<gamepad-header>`, unboxed `DM Mono` tabular HUD, results modal, audio/haptics, and navigation | `apps/web/src/components/shell/` & individual arena HTML/TS |

---

## 2. Phase 1 Summary — Consolidated Skills, SSOT & Governance

Phase 1 resolves documentation conflicts between older `#0B1020` / `Space Grotesk` / `Inter` / `#c3f400` design drafts and the canonical Luminous 3D Obsidian + Daylight Paper aesthetic:

1. **Consolidated `skills/gamepad-game-designer/` Skill Family**:
   - Authored the master `SKILL.md` orchestrator implementing the 5-layer architecture, mandatory **Icon-to-Gameplay Consistency Gate**, outline-free Luminous 3D rules, zero-pill HUD discipline, and `data-luminous-stage="true"` skin-engine coexistence.
   - Created 4 focused reference specifications in `skills/gamepad-game-designer/references/`:
     - `luminous-materials-and-primitives.md` (lighting, 6 frame archetypes, 7 piece materials, DOM & Canvas 2D specs, SVG hygiene)
     - `art-direction-contracts.md` (concrete contracts for flagship games)
     - `domain-archetypes.md` (Daily Puzzles, Arcade Action, Card Tables, Kids Zone rules)
     - `qa-and-visual-verification.md` (token checks, SVG ID hygiene, Labs audit checklist, WCAG AA & reduced-motion gates)
2. **Upgraded Canonical SSOT (`docs/design/VISUAL-DIRECTION.md`)**:
   - Codified the Identity vs. Presentation separation, explicitly banned legacy tokens (`#0B1020`, `#c3f400`, `Space Grotesk`, `Inter`, heavy `#090E22` cartoon outlines), documented dual-theme Dark Cosmic + Daylight Paper Light parity, and preserved the Ear-Safe Mobile Audio & Game-Feel Contract.
3. **Repository Governance (`.agents/AGENTS.md`)**:
   - Updated **Rule 7** mandating `skills/gamepad-game-designer/SKILL.md` compliance and Icon-to-Gameplay parity across all Play Platform screens and arenas.
4. **Deprecation of Conflicting Legacy Docs**:
   - Added clear `SUPERSEDED ARCHIVE` notices to the 5 historical brand-redesign skill snapshots under `docs/branding/GamePad.win Home Redesign-project/skills/`.

---

## 3. Phase 2 Foundation — Reusable Primitives, Labs Audit Harness & Automated Tests

1. **New Outline-Free `luminous-primitives` Module (`apps/web/src/ui/luminous-primitives/`)**:
   - Built cleanly alongside legacy `apps/web/src/labs/emblem-3d-svg.ts` (preserving all existing Labs presets and `skin-engine.test.ts` assertions).
   - **`contracts.ts`**: Typed `GAME_ART_CONTRACTS` registry for 8 registered flagship games (`daily-flip`, `gridlock`, `brickit`, `merge-rush`, `circuit-run`, `cosmic-dash`, `bhaabi`, `kids-zone`), plus `LUMINOUS_MATERIAL_PALETTES` (7 materials) and `LUMINOUS_FRAME_GRADIENTS` (6 frame archetypes).
   - **`dom.ts`**: `createLuminousBoardFrame`, `renderLuminousRatingStars` (with safe `0..total` clamping and guaranteed unique SVG gradient IDs), `renderFacetedEmblemSvg` (6 outline-free 3D gem shapes), and `renderLuminousTileMarkup`.
   - **`canvas.ts`**: 60fps HTML5 Canvas 2D primitives — `drawLuminousBlock`, `drawLuminousBeam`, `drawLuminousOrb`, and `drawLuminousViewportGrid` with top-left gloss bevels, delicate 1px light rims, and mobile-safe glow caps (`shadowBlur <= 14`).
   - **`luminous-primitives.css`**: Shared outline-free CSS for all 6 gradient bezels and 7 sculpted tile materials with full Dark Cosmic Obsidian & Daylight Paper Light Mode parity + `prefers-reduced-motion`.
2. **Live Side-by-Side "Icon vs. Stage Audit" Harness in `/labs`**:
   - Added `apps/web/src/labs/icon-stage-harness.ts` and a dedicated **Icon vs. Stage Audit** tab (`#mod-icon-audit`) in `apps/web/labs.html` and `apps/web/src/labs/index.ts`.
   - Renders split comparison cards for every registered contract: official 3D SVG icon + extracted 4-color palette swatches on the left, live miniature Luminous stage (4-state DOM grid or live Canvas 2D arcade preview) on the right, plus direct "Open Live Arena" links, domain filters, Cosmic Dark / Daylight Paper switcher, and 3 parity assertions per game.
3. **Skin-Engine Coexistence (`apps/web/src/labs/skin-engine.ts`)**:
   - Added `:not([data-luminous-stage="true"])` guards to `.daily-flip-*` and `.gridlock-*` selectors so upgraded arenas opt into `luminous-primitives` cleanly while un-migrated arenas remain unaffected.
4. **Automated Vitest Contract & Token Test Suite (`apps/web/tests/luminous-design-contracts.test.ts`)**:
   - Enforces zero banned legacy tokens (`#0B1020`, `#c3f400`, `Space Grotesk`, `Inter`, `#090E22`) across `luminous-primitives`.
   - Verifies Daylight Paper Light Mode (`html[data-gamepad-mode="light"]`) parity in `luminous-primitives.css`.
   - Verifies rating star clamping (`-3..9`, `NaN`) and zero duplicate SVG `id="..."` attributes across repeated star & emblem renders.
   - Verifies referential integrity between `GAME_ART_CONTRACTS`, `game-icons.ts`, material palettes, frame specs, Labs audit rendering, and `skin-engine.ts` coexistence.

> **Deferred Arena Rollout Note:** Individual game arena upgrades (`Daily Flip`, `GridLock`, `BrickIt`, etc.) were intentionally scoped out of this foundation port and will be migrated in a separate dedicated pass using these primitives and `data-luminous-stage="true"`.

---

## 4. Integrated Files Manifest

| Status | File Path | Summary |
| :--- | :--- | :--- |
| **Updated** | `skills/gamepad-game-designer/SKILL.md` | Master consolidated GAMEPAD Game Visual Design Skill with 5-layer architecture and Icon-to-Gameplay Consistency Gate. |
| **Created** | `skills/gamepad-game-designer/references/luminous-materials-and-primitives.md` | Material, lighting, bevel, 6 frame archetypes, 7 tile materials, DOM/Canvas specs, and SVG ID hygiene rules. |
| **Created** | `skills/gamepad-game-designer/references/art-direction-contracts.md` | Game-specific art direction contracts translating official 3D icons into gameplay elements. |
| **Created** | `skills/gamepad-game-designer/references/domain-archetypes.md` | Domain-specific visual & UX blueprints for Daily Puzzles, Arcade Action, Card Tables, and Kids Zone. |
| **Created** | `skills/gamepad-game-designer/references/qa-and-visual-verification.md` | Automated token/SVG audit specs, Labs side-by-side visual regression checks, accessibility & performance gates. |
| **Updated** | `docs/design/VISUAL-DIRECTION.md` | Upgraded canonical visual direction with Identity vs. Presentation table, banned legacy tokens list, dual-theme rules, and preserved Audio/Juice SSOT. |
| **Updated** | `.agents/AGENTS.md` | Updated Rule 7 mandating `skills/gamepad-game-designer/SKILL.md` compliance and Icon-to-Gameplay consistency. |
| **Superseded** | `docs/branding/GamePad.win Home Redesign-project/skills/*.md` | Added `SUPERSEDED ARCHIVE` notices pointing to consolidated `skills/gamepad-game-designer/SKILL.md`. |
| **Created** | `apps/web/src/ui/luminous-primitives/contracts.ts` | Canonical `GAME_ART_CONTRACTS` (8 platform games), `LUMINOUS_MATERIAL_PALETTES` (7 materials), and `LUMINOUS_FRAME_GRADIENTS` (6 frame archetypes). |
| **Created** | `apps/web/src/ui/luminous-primitives/dom.ts` | Outline-free DOM & SVG helpers (`createLuminousBoardFrame`, `renderLuminousRatingStars`, `renderFacetedEmblemSvg`, `renderLuminousTileMarkup`). |
| **Created** | `apps/web/src/ui/luminous-primitives/canvas.ts` | 60fps outline-free HTML5 Canvas 2D primitives (`drawLuminousBlock`, `drawLuminousBeam`, `drawLuminousOrb`, `drawLuminousViewportGrid`). |
| **Created** | `apps/web/src/ui/luminous-primitives/luminous-primitives.css` | Shared Luminous 3D CSS bezels, 7 tile materials, SVG star/emblem styling, Daylight Paper Light Mode parity, and reduced-motion rules. |
| **Created** | `apps/web/src/ui/luminous-primitives/index.ts` | Barrel export for the `luminous-primitives` module. |
| **Created** | `apps/web/src/labs/icon-stage-harness.ts` | Live side-by-side "Icon vs. Stage Audit" visual comparison harness for DOM & Canvas 2D games in Dark and Daylight Paper modes. |
| **Updated** | `apps/web/labs.html` | Loaded `luminous-primitives.css` and added `#mod-icon-audit` ("Icon vs. Stage Audit") tab button. |
| **Updated** | `apps/web/src/labs/index.ts` | Extended `LabModule` & `LabState` to mount and bind the Icon vs. Stage Audit harness. |
| **Updated** | `apps/web/src/labs/skin-engine.ts` | Added `:not([data-luminous-stage="true"])` guards on board/cell selectors for clean opt-in coexistence. |
| **Created** | `apps/web/tests/luminous-design-contracts.test.ts` | Automated Vitest suite verifying banned-token removal, dual-theme parity, SVG ID hygiene, star clamping, contract integrity, and skin-engine coexistence. |
