# Unified Creator Studio Architecture & Migration Strategy

**Status:** Phase 0 + Phase 1 Execution (`feat/unified-creator-studio-v1`); reconciled with Creator Studio HTML mockup (`gamepad_creator_studio_mockup.html`).  
**Scope:** Reframe Creator Studio from a new-game factory into the central creative workspace for **all GamePad games** (~41 catalog titles + 8 Kids activities), supporting live visual inspection, non-destructive slot overrides, cross-game asset reuse, remixing, and AI-first editing.  
**Baseline Branch / Deployed Anchor:** Built on top of `feat/world-studio-v1` (World Studio V1, `StudioWorldSpec`, 8 canonical biomes, Undo/Redo). See also [GAME-STUDIO-ARCHITECTURE-AND-MAP.md](file:///e:/Alamia/crickame.com/docs/studio/GAME-STUDIO-ARCHITECTURE-AND-MAP.md).

---

## A. Audit of Current Studio Architecture & Existing Games' Visual Systems

### 1. Current Creator Studio Architecture

| Layer | Current Implementation | Strength | Architectural Gap for Existing Games |
| :--- | :--- | :--- | :--- |
| **Workspace Shell** | [StudioWorkspaceShell.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/StudioWorkspaceShell.tsx) (`Factory V2 · Worlds · Sprites · AI Builder · Level Makers · Community`) | Full-page lazy-loaded workspace; keeps `App.tsx < 60 KiB`. | Only opens `GamePackageV2` (5 games) or V1 `GameSpec` (4 templates). Cannot open existing standalone/arcade-3D/puzzle games as editable projects. |
| **Worlds** | [world-spec.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/world-spec.ts) (`StudioWorldSpec`, 10 presets, Undo/Redo, 3-mode AI Director) | 7-subsystem schema + dual 2D/3D renderers + D1 `/api/studio/worlds`. | Consumed by Factory V2 (`StudioSceneIR`) and V1 `WorldAssetPayload`. Does not yet include bespoke game environments (Orbit Snap Classic Cosmos, Hellfire Rider's 5 worlds, `arcade3DKit` Backdrop Rigs). |
| **Sprites & Objects** | [sprite-library.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/sprite-library.ts) (4 sheets) + V1 `VectorRigPart` in [gameSpec.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/creator-studio/gameSpec.ts) | 4×2 atlas contract, Frame Inspector, quota-gated AI sprite gen. | Only 4 sheets exist. No registry for procedural vector entities, Three.js PBR materials/meshes (`arcade3DKit.ts`), or props (planets, bricks, ships, cues, pawns). |
| **FX, Particles & Motion** | Backdrop-only `StudioBackdropParticleLayer` + global [particles.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/juice/particles.ts) (`ParticleEngine`) | Ambient weather/particles work in 2D & 3D. | No registry for **gameplay FX** (Orbit Snap 4-layer Flame Comet, shockwaves, shatter shards, laser beams, trails, speed streaks, light pools). |
| **UI & Visual Systems** | [platform-visual-settings.ts](file:///e:/Alamia/crickame.com/apps/web/src/services/platform-visual-settings.ts) (`--gp-*`, `neonGlow`, `glowBlur`, `lighting`, `neonRim`), [game-icons.ts](file:///e:/Alamia/crickame.com/apps/web/src/assets/game-icons.ts), `apps/web/src/components/primitives/` | Global neon/lighting controls and Luminous 3D tokens already exist. | No Studio UI/Theme registry for per-game HUD chrome, palettes, typography accents, or cosmetic overlays; `COSMETIC_CATALOG` in [cosmetics.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/cosmetics.ts) is disconnected from Studio. |
| **Storage & Versioning** | D1 `arcade_assets` & `arcade_games` (`schema_version = 2 \| 3`) | Provenance (`parent_asset_id`, `parent_game_id`) and system-asset protection exist. | Mutable updates by slug without immutable asset version snapshots risk upstream drift across dependent remixes. |

### 2. Visual Systems Audit Across All Existing GamePad Games (6 Rendering Families)

1. **Family 1 — Factory V2 (`StudioSceneIR`, 5 packages):** `Cat Jump`, `Circuit Run (Factory)`, `Star Trail`, `Orbit Snap Studio`, `Sky Grapple` ([catalog-packages.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/catalog-packages.ts)). Dual 2D + Three.js renderers. **Native-editable.**
2. **Family 2 — Creator Studio V1 (`GameSpec`, 4 system presets + UGC):** [gameSpecEngine.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/gameSpecEngine.ts). Canvas 2D with procedural actors, `VectorRigPart`, 8 biomes, 9 atmospheres. Partially unified via `v1WorldPayloadToWorldSpec()`.
3. **Family 3 — Arcade-3D Three.js Suite (`apps/web/src/arcade-3d/`, 11 games):** `Domino Spark 3D`, `Hellfire Rider`, `Prism Break 3D`, `Stack Snap 3D`, `Ramp Runner 3D`, `Ricochet Heist 3D`, `8-Ball Legend 3D`, `Solo Pocket 3D`, `Ring Out`, `Pac Quest`, `Aqua Arcade`. Built on Three.js + shared [arcade3DKit.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-3d/game/arcade3DKit.ts) (3 glass material factories, 3 PBR procedural texture sets, 5 FX textures, 2 studio backdrop rigs) + data-driven theme modules ([dominoThemes.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-3d/game/dominoThemes.ts), [hellfireWorlds.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-3d/game/hellfireWorlds.ts), [cues.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-3d/game/pool/cues.ts)) + `platform-visual-settings.ts`.
4. **Family 4 — Legacy Arcade-Suite 2D Canvas Engines (`apps/web/src/arcade-suite/game/`, 10 games):** `Slice & Balance`, `Snack Drop`, `Tiny Horde` ([hordeSprites.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/hordeSprites.ts)), `Stack & Crush`, `Flip & Stick`, `Pocket Golf`, `Ricochet Shot`, `Classic Ludo`, `Turbo Ludo`, `Carrom Strike`. Direct Canvas 2D draw loops + [cosmetics.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/cosmetics.ts).
5. **Family 5 — Standalone Canvas 2D / Isometric 2.5D Arenas (`apps/web/src/games/`, 11 games):** `Orbit Snap` ([orbit-snap.ts](file:///e:/Alamia/crickame.com/apps/web/src/games/orbit-snap.ts)), `BrickIt`, `Galaxy Invaders`, `Cosmic Dash`, `GridLock`, `FloodIt`, `Orbitlink`, `Prism Pulse`, `SweepIt`, `Ludo Arena 3D`, `Thumb Duel`. Clean self-contained loops ideal for thin **Visual Slot Adapters**.
6. **Family 6 — DOM / CSS / SVG Puzzles, Cards & Kids (`apps/web/src/games/` + `cards.gamepad.win`, 10 games + 8 Kids):** `Merge Rush`, `Daily Flip`, `Target Six`, `Word Ladder`, `Circuit Run`, `Number Steps`, `CodeBreak`, `Minefield`, `Courtyard Craft`, `Bhabi Thulla`, `Kids Zone`. Driven by `--gp-*` CSS variables, `luminous-primitives`, and `JuiceDirector`.

---

## B. Target Architecture (Non-Destructive Overlay Model)

Rather than rewriting ~36 working games into one monolith, wrap all games through a **Studio Project Manifest & Slot Binding Layer** backed by **4 Composable Versioned Registries** and **4 Runtime Adapters**. Every existing game boots with its preserved original implementation (`defaultRef`) unless an override/remix is active.

### 1. Project Representation (`StudioProjectManifest`)

```ts
export type StudioProjectKind =
  | 'factory_v2'        // Fully composable GamePackageV2 (logic + visuals)
  | 'studio_v1'         // Legacy Creator Studio V1 GameSpec
  | 'adapted_native';   // Existing GamePad game wrapped by a Visual Slot Adapter

export type StudioAssetEditability =
  | 'native_editable'   // Full schema editing in Studio
  | 'adapted_editable'  // Bound to Studio slots via adapter overrides; original code preserved
  | 'reference_only';   // Discoverable in Studio with metadata/preview; code-drawn

export interface StudioAssetRef {
  registry: 'world' | 'entity' | 'material' | 'fx' | 'ui_theme';
  assetId: string;
  version: number;                     // Pinned immutable version
  overrides?: Record<string, unknown>; // Local non-destructive tweaks
}

export interface StudioVisualSlot {
  slotId: string;                      // e.g. 'world.backdrop', 'actor.player_comet', 'fx.launch_trail', 'ui.hud_theme'
  label: string;
  acceptedRegistries: readonly StudioAssetRef['registry'][];
  editability: StudioAssetEditability;
  defaultRef: StudioAssetRef;          // Preserved original game baseline
  activeRef?: StudioAssetRef;          // Present only when customized/remixed
  supports2D: boolean;
  supports3D: boolean;
}

export interface StudioProjectManifest {
  schemaVersion: 1;
  projectId: string;                   // e.g. 'game:orbit-snap' | 'remix:orbit-snap-volcano-9a2f'
  baseGameId: string;                  // Maps to GAME_CATALOG.id
  kind: StudioProjectKind;
  title: string;
  rendererFamily: 'factory_dual' | 'canvas2d' | 'three3d' | 'dom_svg';
  provenance: {
    sourceGameId: string;
    parentProjectId?: string;
    author: string;
    isOfficialBaseline: boolean;       // Baseline is immutable; edits fork into a Remix/Draft
  };
  slots: readonly StudioVisualSlot[];
  pinnedSnapshots: Record<string, unknown>; // Frozen payloads preventing upstream drift
  visualSettingsOverride?: Partial<PlatformVisualSettings>;
}
```

### 2. Four Composable Registries (`packages/game-engine/src/studio-registries/`)

All entries share a standard envelope (`id`, `slug`, `version`, `name`, `tags`, `sourceGameId`, `editability`, `renderTargets`, `templateKind`):

1. **World & Environment Registry (`StudioWorldSpec`):** Extends current World Studio with Orbit Snap's `Classic Cosmos`, Hellfire Rider's 5 worlds, and `arcade3DKit` Backdrop Rigs (`obsidian-chamber`, `warm-music-studio`), rendering via both 2D Canvas and Three.js adapters.
2. **Entity, Sprite & Material Registry (`StudioEntityAsset`):** Discriminated union of `sprite_sheet` (4×2 atlases), `svg_icon_sprite`, `procedural_vector`, `pbr_material_preset` (`arcade3DKit` glass/slate/filigree/metal, `DOMINO_THEMES`, `cues.ts`), and `mesh_prop`.
3. **FX, Particles & Motion Registry (`StudioFxPreset`):** Discriminated union of `trail`, `burst`, `shockwave`, `ambient_field`, and `screen_juice` covering both gameplay effects (`orbit-flame-comet`, `COSMETIC_CATALOG` trails/beams, shard bursts) and ambient emitters.
4. **UI & Visual Treatment Registry (`StudioUiThemeSpec`):** Structured HUD surfaces, `--gp-*` token overrides, `PlatformVisualSettings` lighting presets, typography accents, and card/tile skins.

### 3. Runtime Adapters (4 Non-Destructive Hosts)

1. **`FactoryDualAdapter` (`factory_dual`):** Native binding into `GamePackageV2.assets` (`world`, `spriteSheetUrls`, `customPalette`, FX & UI slots).
2. **`Canvas2DSlotHost` (`canvas2d`):** Opt-in helper (`resolveSlot`, `drawWorldSlot`, `drawFxSlot`) inside standalone 2D `render()` loops. Default `activeRef === defaultRef` runs original code untouched.
3. **`Arcade3DSlotHost` (`three3d`):** Hooks `arcade3DKit.ts` material/backdrop factories and theme structs (`DOMINO_THEMES`, `hellfireWorlds`, `pool/Renderer3D`) without altering physics.
4. **`DomThemeSlotHost` (`dom_svg`):** Applies `StudioUiThemeSpec` CSS variables, tile/card skin attributes, and `JuiceDirector` profiles (strictly respecting Kids Zone COPPA isolation).

### 4. Versioning, Pinning & Backward Compatibility

- Edits to shared assets increment immutable integer `version` numbers (`v1`, `v2`, ...); older versions are never mutated in place.
- Remixes pin `assetId@version` plus embedded `pinnedSnapshots`; upstream asset updates surface an opt-in upgrade badge instead of mutating other games.
- Missing/invalid asset overrides automatically fall back to each slot's preserved `defaultRef`.

### 5. AI-First Editing Parity

AI agents (via MCP) and humans (via Studio UI) call identical pure mutators and validators:
- `studio_list_projects`, `studio_inspect_project(projectId)`
- `studio_search_registry(registry, query)`
- `studio_design_world`, `studio_generate_sprite`, `studio_design_fx`, `studio_design_ui_theme`
- `studio_patch_project_slot(projectId, slotId, assetRef | overrides)` (forks baseline into Remix/Draft, validates editability/compatibility, returns `changes[]` for Undo/Redo)

---

## C. Existing-Game Migration & Asset Harvesting Matrix

- **`native_editable` (Immediate):** Structured data/factories extractable directly with zero gameplay refactor.
- **`adapted_editable` (Adapter):** Clean draw/theme seam wrapped with a thin Visual Slot Adapter while preserving original default rendering.
- **`reference_only` (Redesign later if needed):** Tightly coupled geometry/physics or external domain; cataloged for discovery first.

| Game / Family | Renderer | Extractable Assets (Provenance Preserved) | Immediate (`native_editable`) | Needs Adapter (`adapted_editable`) | Redesign (`reference_only` first) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Factory V2 (5):** `Cat Jump`, `Circuit Run (Factory)`, `Star Trail`, `Orbit Snap Studio`, `Sky Grapple` | Dual 2D + Three.js | Worlds, 4×2 sprites, palettes, rules | Worlds, Sprites, Palettes | FX & UI Theme slots | — |
| **Studio V1 (4 presets)** | Canvas 2D | 8 biomes, vector rigs, 9 particle fields | 8 Worlds | Vector rigs -> Entity Registry | V1 -> V2 sim convergence |
| **Orbit Snap** (`orbit-snap.ts`) | Canvas 2D | **Classic Cosmos** (nebula + starfield), **Flame Comet**, **Anchor/Relay/Nova Planets** | `Classic Cosmos` world, `Flame Comet` FX | Backdrop, Planet skin, Trail/FX, HUD Theme | *(3D already separate)* |
| **Arcade-3D Core Kit** (`arcade3DKit.ts`) | Three.js PBR | 3 Glass Materials, 3 PBR Texture Sets, 5 FX Textures, 2 Studio Backdrop Rigs | **All 13 factories** -> Material, FX & 3D World Registries | Binding overrides to consumers | — |
| **Domino Spark 3D** (`dominoThemes.ts`) | Three.js | Themes, tile palettes, ripple FX, music studio rig | `DOMINO_THEMES` -> Material & UI Theme | Table, tile material, backdrop rig slots | Domino mesh geometry |
| **Hellfire Rider** (`hellfireWorlds.ts`, `hellfireSprites.ts`) | Three.js + 2D | 5 Worlds, 4 Chopper Skins, flame trails, enemy sprites | 5 Worlds, 4 Chopper Skins | World, bike skin, trail FX slots | Boss & track geometry |
| **8-Ball Legend 3D & Solo Pocket 3D** (`pool/`) | Three.js + 2D | Cue skins, baize/rail materials, studio lighting presets | Cue skins, baize/rail materials | Baize, cue, lighting & backdrop slots | Letter-table compiler |
| **Prism Break 3D, Stack Snap 3D, Ramp Runner 3D, Ricochet Heist 3D** | Three.js | Glass blocks, neon ramps, lasers, shatter shards | Glass/slate materials & laser/shard FX | Backdrop, block material, trail/FX slots | Custom level/physics geometry |
| **Aqua Arcade, Ring Out, Pac Quest** | Canvas 2D / 3D | Water caustics/jets, neon maze tiles, ring floor | Water/ripple FX & maze palette | Backdrop, floor material, particle slots | Coupled physics visuals |
| **BrickIt, Galaxy Invaders, Cosmic Dash** | Canvas 2D | Starfields, neon bricks, lasers, alien waves, ships, shatter bursts | Laser/explosion/shatter FX & SVG sprites | Backdrop, actor sprite & FX slots | Wave choreography |
| **Isometric 2.5D Puzzles (6):** `GridLock`, `FloodIt`, `Orbitlink`, `Prism Pulse`, `SweepIt`, `Ludo Arena 3D` | Canvas 2.5D | Beveled blocks, jewel prisms, conduits, board skins, 3D pawns | Color & surface finish themes | Backdrop, tile material, `JuiceDirector` FX | Isometric geometry |
| **Legacy Arcade-Suite 2D (10):** `Slice`, `Snack Drop`, `Tiny Horde`, `Stack`, `Flip`, `Golf`, `Ricochet`, `Ludo`, `Carrom` | Canvas 2D | `COSMETIC_CATALOG` (24+ skins), `hordeSprites.ts`, tabletop boards | `COSMETIC_CATALOG` -> FX/Skin Registry; `hordeSprites` | Backdrop & cosmetic skin slots | Tightly coupled entity draws |
| **DOM/CSS Puzzles & Kids (18)** | DOM / CSS / SVG | `--gp-*` themes, card backs, bomb/flag art, Studio 3D SVG icons (`game-icons.ts`), `JuiceDirector` | Studio 3D SVG icons & CSS themes | UI Theme, card/tile skin, juice FX (COPPA-safe) | — |
| **Card Table Subdomain:** `Bhabi Thulla`, `Rung` | `cards.gamepad.win` | Table felt, card backs | Reference metadata | Future shared UI/Card token sync | Separate subdomain |

---

## D. Phased Implementation Plan & Pilot Games

### Pilot Selection
1. **Pilot 1 — `Orbit Snap` (`Canvas 2D`):** Preserves `Classic Cosmos` as untouched default while harvesting `Classic Cosmos` + `Flame Comet` and supporting non-destructive world/trail swaps.
2. **Pilot 2 — `Domino Spark 3D` (`Three.js / arcade-3d`):** Selected primary 3D pilot (clean `DOMINO_THEMES` + `arcade3DKit` `warm-music-studio` rig; `8-Ball Legend 3D` follows in Wave A).
3. **Pilot 3 — `Cat Jump` / `Orbit Snap Studio` (`Factory V2 Dual 2D+3D`):** Proves applying harvested assets from Pilots 1–2 (Classic Cosmos, Flame Comet, `arcade3DKit` glass materials) into Factory V2.
4. **Pilot 4 — `Daily Flip` / `GridLock` (`DOM / 2.5D Puzzle`):** Validates UI Theme + tile/card skin + `JuiceDirector` FX slots.

### Rollout Phases
- **Phase 0 — Contracts & Project Manifest:** Add `StudioProjectManifest`, `StudioVisualSlot`, `StudioAssetRef`, editability enums, and 4 Registry contracts in `packages/game-engine/src/studio-registries/`.
- **Phase 1 — Zero-Risk Registry Extraction:** Harvest Orbit Snap `Classic Cosmos` + `Flame Comet`, Hellfire 5 Worlds + 4 Chopper Skins, `arcade3DKit` 13 factories, `DOMINO_THEMES`, `cues.ts`, `COSMETIC_CATALOG` trails/skins, and `PlatformVisualSettings` presets with full `sourceGameId` provenance.
- **Phase 2 — Pilot Visual Slot Adapters + Unified `Projects` Studio UI:** Build `Canvas2DSlotHost`, `Arcade3DSlotHost`, `DomThemeSlotHost`; wire the 4 Pilots cleanly; align the `/studio?tab=projects` workspace UI with the incoming **Creator Studio HTML mockup** (Slot Inspector, Asset Pickers, Live Preview, Undo/Redo, Reset to Original).
- **Phase 3 — Immutable Asset Versioning & Remix Persistence:** D1 `studio_projects` + `studio_asset_versions`, REST `/api/studio/projects*` & `/api/studio/registries/:kind*`, and remix query playback (`/arcade/orbit-snap?project=<slug>`) with fallback to original `defaultRef`.
- **Phase 4 — AI-First Project Editing (MCP + AI Director):** Add `studio_list_projects`, `studio_inspect_project`, `studio_search_registry`, `studio_patch_project_slot`, `studio_design_fx`, `studio_design_ui_theme`.
- **Phase 5 — Progressive Catalog Migration Waves (Completed for all 40 local standalone games):** Wave A (10 3D games via `Platform3DWrapper` + `Arcade3DStage`, `8-Ball Legend`, `Hellfire Rider`, + Action 2D `BrickIt`, `Galaxy Invaders`, `Cosmic Dash`), Wave B (5 Isometric 2.5D puzzles/board `FloodIt`, `Orbitlink`, `Prism Pulse`, `SweepIt`, `Ludo Arena`), Wave C (10 Arcade-Suite 2D engines via `engineMount.ts` + 8 standalone DOM games via `mountDomStudioSlotHost`), leaving only the 3 intentional boundaries `reference_only` (`kids-zone` COPPA isolation + external `bhabi-thulla` & `rung`).

---

## E. MVP Definition & Acceptance Criteria

**MVP Scope:** Phases 0–2 + minimal project save/load across the 4 Pilot games (`Orbit Snap`, `Domino Spark 3D`, `Cat Jump` / `Orbit Snap Studio`, `Daily Flip` / `GridLock`).

1. **Zero-Regression Baseline Gate:** Every pilot game launches and plays **100% identically** to its original build when no project override is active (Orbit Snap retains exact Classic Cosmos gradient, nebulae, stars, and music).
2. **Existing Games Editable in Studio:** Inside `/studio?tab=projects`, creators inspect declared slots (`native_editable`, `adapted_editable`, `reference_only`), swap World/Material/FX/UI slots, preview live, Undo/Redo, and Reset to Original.
3. **True Cross-Game Reuse:** Orbit Snap's `Classic Cosmos` & `Flame Comet` carry `sourceGameId: 'orbit-snap'` provenance and work inside Factory V2 games (`Cat Jump` / `Orbit Snap Studio`); World Studio biomes can be applied non-destructively onto `Orbit Snap`.
4. **Immutable Pinning & Safe Fallback:** Updating a shared registry asset to `v2` never mutates saved remixes pinned to `v1`; missing or invalid overrides cleanly revert to `defaultRef`.
5. **AI-Ready Contract Parity:** UI slot edits and MCP tools execute through the same deterministic `patchProjectSlot()` validator & mutator in `@crickiq/game-engine`.
6. **Perf & Hygiene Budgets:** `apps/web/src/arcade-suite/App.tsx` remains `< 60 KiB`, new panels lazy-load, `pnpm typecheck`, Vitest, and `@crickiq/web` build pass, and Kids Zone isolation remains intact.

---

## F. Mockup-to-Real-Studio Reconciliation (`gamepad_creator_studio_mockup.html`)

### 1. Design System & Data Reconciliation
- **Visual Direction Tokens:** Replace prototype `Inter`, raw CSS variables, and external Unsplash image URLs with canonical `--gp-*` tokens (Cosmic Sapphire Dark + Daylight Paper Light support), `Bricolage Grotesque` / `Plus Jakarta Sans` / `DM Mono`, official Studio 3D SVG icons (`getGameIconSvg`), and live deterministic sky/palette previews.
- **No Fake Counters or False Editability:** Every stat card, sidebar badge, and table counter derives dynamically from `STUDIO_PROJECT_CATALOG`, `STUDIO_WORLD_REGISTRY`, `STUDIO_ENTITY_REGISTRY`, `STUDIO_FX_REGISTRY`, `STUDIO_UI_REGISTRY`, and `GET /api/studio/ai/quota` (replacing prototype numbers `24 projects`, `186 assets`, and `64% Asset storage`). Standalone catalog games remain honestly classified as `reference_only` until their Phase 2 / Phase 5 runtime adapters ship.
- **Preserve All Existing `/studio` Features & Links:** Upgrade `StudioWorkspaceShell.tsx` in place rather than creating a parallel Studio, preserving all legacy query params (`?tab=factory`, `?tab=worlds`, `?tab=sprites`, `?tab=builder`, `?tab=levels`, `?tab=community`) alongside the new 11-page workspace + Project Editor drill-down.

### 2. Page Mapping

| Mockup Page | Route Alias(es) | Backing Module / Registry |
| :--- | :--- | :--- |
| **Overview** | `?tab=overview` (default) | `StudioOverviewPanel` (computed KPIs, recent local/D1 projects, inline AI Director prompt, Quick Start, Workspace Activity) |
| **Game Projects** | `?tab=projects`, `factory` | `StudioProjectsPanel` + `STUDIO_PROJECT_CATALOG` + live D1 Factory packages -> opens Factory V2 editor (`StudioFactoryRemixModal`) or 7-tab Project Inspector (`StudioProjectEditorPanel` shell) |
| **World Studio** | `?tab=worlds` | `StudioWorldStudioPanel` (`STUDIO_WORLD_REGISTRY`: 10 built-in presets + 8 harvested game worlds including `orbit-classic-cosmos`, 5 Hellfire worlds, 2 Arcade-3D rigs) |
| **Asset Library** | `?tab=assets`, `sprites` | `StudioAssetLibraryPanel` (`STUDIO_ENTITY_REGISTRY`: Sprite Sheets + embedded `StudioSpriteHubPanel`, Horde SVG sprites, 3D PBR Materials, Cue/Domino/Cosmetic skins, Ref-only objects) |
| **Effects & Animation** | `?tab=effects` | `StudioEffectsLibraryPanel` (`STUDIO_FX_REGISTRY`: explicit separation of `ambient` emitters vs. `gameplay` triggered FX) |
| **UI Library** | `?tab=ui` | `StudioUiLibraryPanel` (`STUDIO_UI_REGISTRY`: `--gp-*` themes, `PlatformVisualSettings` lighting presets, HUD/Overlay specs) |
| **Remix & Templates** | `?tab=remix`, `builder`, `levels`, `community` | `StudioRemixTemplatesPanel` (Factory starters, Remix existing game flow, AI Game Builder launch, Arcade/Board Level Makers, Community D1 feed) |
| **AI Director** | `?tab=ai` | `StudioAiDirectorPanel` (`POST /api/studio/ai/project-edit`, `/ai/world`, `/ai/fx`, `/ai/ui-theme` + deterministic fallback, `Will change` / `Will preserve` proposal review & one-click apply, backed by 31 scoped creator MCP tools) |
| **Imports & Migration** | `?tab=imports` | `StudioImportsMigrationPanel` (`STUDIO_MIGRATION_AUDIT` with clickable `Inspect` / `Library` actions + live audit calculation across all 52 projects) |
| **Versions & History** | `?tab=versions` | `StudioVersionsPanel` (Local Drafts, D1 `studio_projects` + `studio_project_revisions` forward-preserving rollback, immutable `studio_asset_versions` adoption, Factory V2 lineage) |
| **Studio Settings** | `?tab=settings` | `StudioSettingsPanel` (`platform-visual-settings.ts` live lighting controls, persisted workspace defaults, Clear Local Drafts utility, safety policy switches) |
