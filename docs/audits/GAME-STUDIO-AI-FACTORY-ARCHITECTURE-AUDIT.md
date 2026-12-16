# Game Studio & AI Game Factory — Phase 0 Architecture Audit & Target Architecture

- **Date:** 2026-12-16
- **Branch:** `feat/eight-ball-legend-global-settings`
- **Authority:** [gamestudio-review-16-dec-2026.md](file:///e:/Alamia/crickame.com/docs/reviews/gamestudio-review-16-dec-2026.md)
- **Status:** Phase 0 Deliverable (Awaiting Review & Approval before Phase 1 Implementation)

---

## Executive Decision & Operating Thesis

**Game Studio must operate as an AI-native game production system that happens to expose a visual Studio interface — not a toy template tweaker.**

Instead of building separate pipelines for AI agents, internal engineers, and community remixers, one composable core serves three layered permission & UX surfaces over shared capabilities, verification gates, and package contracts:

1. **Layer A — Internal Game Factory (Immediate Priority):** High-leverage authoring environment where AI agents and engineers compose capabilities, bind generated sprites/audio, run headless bot simulations, certify quality, and promote official games directly to `play.gamepad.win`.
2. **Layer B — Creator Studio (Near-Term End Users):** Safe remixing, parameter tuning, sprite swapping, custom level design, and link/community sharing backed by `GameSpecV2` + behavior composition (Level 1 & Level 2 only).
3. **Layer C — Full Creator Platform / Alamia Creator (Future Scale):** Scoped external MCP/editor publishing, moderation queues, remix provenance trees, and creator analytics — unlocked once Layers A & B are battle-tested in production.

### The 3-Level Creation Model

| Creation Level | Mechanism | Target Share | Guardrails & Governance |
| :--- | :--- | :--- | :--- |
| **Level 1: Declarative Composition** | Compose versioned capabilities inside `GameSpecV2` (world, physics, controls, actors, progression, audio, scoring). | **~70%** | Zero raw code. Schema-validated, deterministic, remixable in Studio UI and via AI MCP. |
| **Level 2: Behavior / Event Rules** | Declarative `When -> Guard -> Do` event graph wiring triggers, formulas, timers, and state transitions across capabilities. | **~25%** | Pure sandboxed AST/JSON ops with step/budget caps. No arbitrary `eval`/DOM access. |
| **Level 3: `MechanicPlugin` Escape Hatch** | Isolated TypeScript plugin implementing novel physics/rules against `StudioSimulationContext`. | **~5%** | Internal/Factory-only unless curated. Must document *why* Level 1/2 lacked support and include a promotion candidate proposal to extract into a reusable capability. |

---

## 1. Current-State Architecture Audit (8 Domains)

### 1.1 Existing `GameSpec` & Verifier (`packages/game-engine/src/creator-studio/`)
- **What exists:**
  - [gameSpec.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/creator-studio/gameSpec.ts) (1,694 lines) defines `GameSpecV1` (`GameSpec` / `validateAndNormalizeGameSpec`) around a **closed 10-value genre enum** (`GameSpecMechanic`: `tile_maze | road_racer | platformer | sky_dodge | dodge_collect | lane_runner | brick_breaker | arena_shooter | tap_fly | target_flick`), a fixed 15-entry `GameSpecPlayerSprite` enum (note: no `'cat'` hero), `VectorRigPart` declarative geometry, `SpriteSheetFrame` animations, and `arcadeAssets.ts` (772 lines) / `wizardOntology.ts` (200 lines) / `designSystem.ts` (66 lines).
  - [gameSpecVerifier.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/creator-studio/gameSpecVerifier.ts) (228 lines) implements `verifyAndRepairGameSpec()`: BFS maze solvability for `tile_maze`, basic numeric clamping (`platformer` gravity `880–1350`, player speed `240–440`; `road_racer`; `sky_dodge`), and enemy/player speed-ratio bounds.
- **Invariants & Strengths:** Pure, dependency-free normalization, safe declarative `VectorRigPart` coordinates (`[-1..1]`), and fast `< 50 ms` server/client structural validation.
- **Failure Modes & Bottlenecks:** Closed enum switches lock out hybrid mechanics (e.g., vertical climb + horizontal sliding bars + fast-drop + edge claw-save). Static numeric clamps cannot verify real reachability across moving obstacles, minimum human reaction windows, or edge clipping.

### 1.2 Studio Runtime & In-Browser Bot (`apps/web/src/arcade-suite/`)
- **What exists:**
  - [gameSpecEngine.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/gameSpecEngine.ts) (4,209 lines): Monolithic Canvas 2D runtime switching on `spec.mechanic`.
  - [coPilotTester.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/coPilotTester.ts) (659 lines): Already implements a universal `CoPilotAdapter` and bot harness covering all 10 `GameSpec` genres and the 11 built-in arcade/board games ([engineRegistry.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/engineRegistry.ts), 191 lines; [engineMount.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/engineMount.ts), 565 lines).
  - [AiGameBuilderModal.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/AiGameBuilderModal.tsx) (2,921 lines), [SpriteCreatorPanel.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/SpriteCreatorPanel.tsx) (1,027 lines), [AssetWorkshopPanel.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/AssetWorkshopPanel.tsx) (783 lines).
- **Failure Modes & Bottlenecks:**
  - Physics, spawning, collision, HUD, and Canvas 2D draw calls are fused inside `gameSpecEngine.ts`. You cannot compose a new mechanic from reusable behaviors, nor step the simulation headlessly in Node/Vitest/CI without a browser `<canvas>`.
  - `coPilotTester.ts` only runs inside the live browser Studio preview, missing automated pre-publish certification in CI/MCP.

### 1.3 `packages/game-engine` Foundations
- **What exists:**
  - [capabilities.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/capabilities.ts) (43 lines) only probes browser runtime APIs (`supportsWebSocket`, `supportsDOM`, `supportsWebGL`, `supportsAudioContext`, `supportsMediaRecorder`) — it is **not** a gameplay capability registry.
  - [stage-generator/StageGenerator.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/stage-generator/StageGenerator.ts) (258 lines), [StageEntities.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/stage-generator/StageEntities.ts) (125 lines), and [types.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/stage-generator/types.ts) (87 lines) already define game-agnostic `WorldProfile`, `StageBlueprint`, and `StageObjective` progression generators.
  - [scoring-sot.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/scoring-sot.ts) (514 lines), [game-catalog.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/game-catalog.ts) (1,113 lines), `gdk-registry.ts`, `contracts.ts`, and `base-lifecycle.ts` form strong platform SSOT contracts.
- **Bottleneck:** `StageGenerator` is decoupled from Studio's `GameSpec` progression, and `scoring-sot.ts` / `game-catalog.ts` rely on static compile-time ID lists (`ARCADE_GAME_IDS`, `PUZZLE_GAME_IDS`, etc.).

### 1.4 Dual Fragmented MCP & Studio API Surfaces
- **What exists:**
  - **Edge HTTP MCP ([workers/api/src/mcp.ts](file:///e:/Alamia/crickame.com/workers/api/src/mcp.ts), 537 lines):** 14 tools — 11 `creator` (`platform_game_catalog`, `studio_list_games`, `studio_get_game`, `studio_verify_gamespec`, `studio_save_game`, `studio_remix_game`, `studio_list_assets`, `studio_save_asset`, `studio_upload_sprite`, `studio_suggest_world`, `studio_get_design_system`) + 3 `admin` (`admin_platform_health`, `admin_studio_promote_system`, `admin_ai_config_get`).
  - **Local Stdio MCP ([tools/gamepad-studio/scripts/run-mcp.mjs](file:///e:/Alamia/crickame.com/tools/gamepad-studio/scripts/run-mcp.mjs), 765 lines):** 11 tools — `brand_design_tokens`, `sound_presets`, `sfx_synthesize`, `music_validate`, `sprite_inspect`, `sprite_extract_palette`, `sprite_normalize`, `sprite_slice_and_align`, `sprite_auto_animate`, `studio_api_call`, `game_catalog` (writes constrained via `SAFE_WRITE_ROOTS` to `apps/web/public/assets`, `tools/gamepad-studio/assets`, and `tmp`).
  - **REST Router ([workers/api/src/creator-studio.ts](file:///e:/Alamia/crickame.com/workers/api/src/creator-studio.ts), 1,027 lines):** Persists Studio D1 records in `arcade_games` (`schema_version = 2`, `template_kind`, `visibility`, `parent_game_id`, `spec_json`, `play_count`, `remix_count`).
- **Critical Gap:** Two disconnected MCP servers duplicate catalog/design lookups while lacking **capability discovery**, **compositional editing**, **headless playtest simulation**, **difficulty analysis**, **automated certification**, and **true live-platform promotion** (`admin_studio_promote_system` only flips `template_kind = 'system'` inside `arcade_games`; it cannot publish a certified game onto `play.gamepad.win`).

### 1.5 Asset & Audio Pipeline
- **Assets:** [spriteProcessor.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/spriteProcessor.ts) (598 lines) + local stdio `sprite_*` tools already support palette extraction, corner matte keyout, BFS slicing, foot alignment, and single-frame walk synthesis (`composeSingleSpriteAnimatedWalkAtlas`), plus R2/D1 sprite blobs (`<= 128 KB`). Missing: automated asset certification checks (non-empty alpha bounds, frame uniformity, `< 150 KB` WebP production enforcement).
- **Audio:** Three fragmented audio implementations exist:
  1. [worldAudioEngine.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/worldAudioEngine.ts) (936 lines) — Studio 10-biome sequencer.
  2. [orbit-audio.ts](file:///e:/Alamia/crickame.com/apps/web/src/games/orbit-audio.ts) (550 lines) + `EarSafeMasterBus` (`packages/game-engine/src/juice/audio.ts`) — punchy Web Audio synthwave + SFX mastering bus.
  3. [sfx-synth.mjs](file:///e:/Alamia/crickame.com/tools/gamepad-studio/scripts/sfx-synth.mjs) (144 lines) — offline local WAV synthesizer.
- **Bottleneck:** Studio lacks an automatic loudness/clipping/mobile-unlock verification gate and unifies neither `orbit-audio.ts` tempo/energy curves nor `EarSafeMasterBus` cleanly across all Studio capabilities.

### 1.6 Rendering Systems & Global Visual Settings
- **What exists:** Three independent presentation shells:
  1. Canvas 2D Studio runtime (`gameSpecEngine.ts`).
  2. Three.js 3D runtime (`apps/web/src/arcade-3d/Arcade3DStage.tsx`, `Platform3DWrapper.tsx`) subscribed to the new global SSOT [platform-visual-settings.ts](file:///e:/Alamia/crickame.com/apps/web/src/services/platform-visual-settings.ts) (199 lines; `gamepad_platform_visual_settings_v2` defaults: `neonGlow: 0.30`, `glowBlur: 0.40`, `lighting: 0.90`, `neonRim: 0.80`).
  3. Standalone MPA game pages (`apps/web/src/games/*`).
- **Bottleneck:** Simulation logic is entangled with Canvas 2D inside `gameSpecEngine.ts`, preventing Studio packages from targeting `Arcade3DStage` (2.5D/3D) or inheriting global Neon/Lighting presets consistently.

### 1.7 Scoring, Rewards & Security Integration
- **What exists:** [scoring-sot.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/scoring-sot.ts) defines canonical star bands, star-scaled Arcade Coins (`[10, 15, 25, 35, 50]`), `FREE_ARCADE_REWARD_CAP: 5`, `BOOSTER_ARCADE_REWARD_CAP: 20`, `MAX_VALID_RAW_SCORES`, `isKidsIsolatedGame()`, and `reportGameScore` signed `gpr1.` run attestation.
- **Bottleneck:** `getGameArchetype(gameId)` defaults any unknown slug to `'puzzle'` unless statically added to `ARCADE_GAME_IDS` / `CARD_GAME_IDS` / `KIDS_GAME_IDS`, and Studio packages lack package-declared anti-cheat score-per-second sanity ceilings read by the API worker.

### 1.8 Publishing Workflow (The 10-File Manual Wiring Tax)
- **What exists:** [apps/web/src/routes.ts](file:///e:/Alamia/crickame.com/apps/web/src/routes.ts) (262 lines) maps `PLATFORM_ROUTES` and `GAME_SLUG_TO_CANONICAL_URL` statically via [apps/web/src/worker.ts](file:///e:/Alamia/crickame.com/apps/web/src/worker.ts) (261 lines) to physical `.html` entrypoints in `apps/web/vite.config.ts`.
- **Bottleneck:** Publishing one new official game currently requires touching ~10 files (`scoring-sot.ts`, `game-catalog.ts`, `game-icons.ts`, `hub-renderer.ts`, `routes.ts`, `vite.config.ts`, `sitemap.xml`, `fullscreen.ts`, `routes.test.ts`, plus entry HTML/TS files). Dynamic package hosting (`/arcade/play/:slug` or `/play/:slug`) can eliminate this tax for Factory & Creator games while leaving existing standalone games untouched.

---

## 2. Gap Analysis Matrix

| Domain | Current State | AI-Native Factory Requirement | Concrete Gap | Priority |
| :--- | :--- | :--- | :--- | :--- |
| **Game Spec** | Closed 10-enum `GameSpecMechanic` in `gameSpec.ts` | Composable `GameSpecV2` + behavior rules + Level 3 plugin slot | Cannot mix orthogonal mechanics or extend safely | **P0** |
| **Capability System** | `capabilities.ts` only probes WebGL/WebSocket | Discoverable Gameplay Capability Registry with schemas & examples | Zero machine-readable capability catalog | **P0** |
| **Runtime Architecture** | 4,209-line monolithic Canvas 2D `gameSpecEngine.ts` | Headless deterministic simulation core + pluggable 2D/3D renderers | Simulation coupled to DOM Canvas 2D loop | **P0** |
| **Testing & Certification** | 228-line static verifier + live browser `CoPilot` | Headless bot playtester + 8 automated quality/certification gates | No CI reaction-window, fairness, viewport, or audio/asset audit | **P0** |
| **MCP & Agent Tooling** | Split HTTP MCP (14) & Stdio MCP (11) with partial overlap | Single logical Studio service exposing capability, sim, certify, promote tools | Missing compose, simulate, difficulty, certify & catalog-promote tools | **P1** |
| **Publishing Workflow** | 10-file manual MPA/catalog edits per release | Certified `GamePackageV2` promoted to dynamic host route + D1 catalog | `admin_studio_promote_system` does not publish to `play.gamepad.win` | **P1** |
| **Rendering & Visuals** | Canvas 2D vs Three.js `Arcade3DStage` vs MPA split | Shared simulation driving Canvas 2D Luminous or `Arcade3DStage` + global settings | `gameSpecEngine.ts` ignores `platform-visual-settings.ts` | **P1** |
| **Scoring & Economy** | Static `ARCADE_GAME_IDS` tuples in `scoring-sot.ts` | Package-manifest-driven archetype, star bands & anti-cheat raw bounds | New dynamic slugs fall back to `'puzzle'` with default caps | **P1** |

---

## 3. Target 5-Layer AI-Native Architecture

```mermaid
flowchart TD
    subgraph L1["Layer 1: Unified Studio Control Plane"]
        AI["AI Agents via Unified MCP (HTTP & Stdio)"]
        UI["Visual Creator Studio & Remix UI"]
        API["Shared Studio Service API"]
        AI --> API
        UI --> API
    end

    subgraph L2["Layer 2: Discoverable Capability Registry"]
        REG["Capability Registry (10 Categories)"]
        SG["StageGenerator Progression Engine"]
        REG --> SG
    end

    subgraph L3["Layer 3: Composable Game Package & Headless Core"]
        SPEC["GameSpecV2 (Capabilities + Rules + Provenance)"]
        PLUG["Isolated Level-3 MechanicPlugin Slot"]
        SIM["Deterministic Fixed-Timestep Simulation Core"]
        SPEC --> SIM
        PLUG --> SIM
    end

    subgraph L4["Layer 4: Quality & Certification Engine"]
        BOT["Headless CoPilot Bot Runner (60s+ Runs)"]
        GATE["8-Gate Automated Certifier (Fairness, Bounds, Budget, Security)"]
        BOT --> GATE
    end

    subgraph L5["Layer 5: Dynamic Publishing & Rendering Shells"]
        CAT["D1 / Manifest Catalog + Dynamic scoring-sot"]
        R2D["Luminous Canvas 2D Adapter + Visual Settings"]
        R3D["Arcade3DStage Three.js Adapter + Visual Settings"]
        HOST["Dynamic Studio Host (/arcade/play/:slug) + Existing MPA Games"]
        CAT --> HOST
        SIM --> R2D
        SIM --> R3D
        R2D --> HOST
        R3D --> HOST
    end

    API --> REG
    API --> SPEC
    SIM --> BOT
    GATE -->|Certified Package| CAT
```

### Key Architectural Invariants
1. **Simulation/Presentation Split:** All physics, collisions, scoring, combos, timers, and RNG execute in pure, headless TypeScript using fixed `dt` (`1/60s`) and a seeded PRNG (e.g., Mulberry32) so identical seeds produce identical outcomes in Node CI bots and browser `requestAnimationFrame`.
2. **Unified Service Core:** Edge HTTP MCP, Local Stdio MCP, REST `/api/studio/*`, and the visual Creator UI call identical validation, capability-resolution, and certification modules from `@crickiq/game-engine`.
3. **Global Visual Parity:** Both Canvas 2D Luminous and Three.js `Arcade3DStage` render adapters subscribe to `platform-visual-settings.ts` (`neonGlow`, `glowBlur`, `lighting`, `neonRim`, `visualStyle`), maintaining consistent brand look across official and Studio-built games.

---

## 4. Target Core Contracts (TypeScript Design Schemas)

### 4.1 Discoverable `CapabilityDefinition` Schema

Every gameplay building block lives in `packages/game-engine/src/capabilities/registry.ts` under one of 10 canonical categories (`world | physics | controls | actors | behaviors | rules | progression | presentation | audio | intelligence`):

```typescript
export type CapabilityCategory =
  | 'world'
  | 'physics'
  | 'controls'
  | 'actors'
  | 'behaviors'
  | 'rules'
  | 'progression'
  | 'presentation'
  | 'audio'
  | 'intelligence';

export interface CapabilityParamSpec {
  key: string;
  type: 'number' | 'boolean' | 'string' | 'enum';
  description: string;
  defaultValue: number | boolean | string;
  min?: number;
  max?: number;
  step?: number;
  enumValues?: readonly string[];
  recommendedRange?: [number, number];
}

export interface CapabilityDefinition {
  id: string; // e.g. 'behaviors.sliding_bar_spawner'
  version: string; // SemVer e.g. '1.0.0'
  category: CapabilityCategory;
  title: string;
  description: string;
  parameters: readonly CapabilityParamSpec[];
  requires: readonly string[];
  compatibleWith: readonly string[];
  conflictsWith: readonly string[];
  eventsEmitted: readonly string[];
  eventsHandled: readonly string[];
  renderAdapters: readonly ('canvas2d' | 'three3d')[];
  examples: readonly { title: string; summary: string; params: Record<string, unknown> }[];
  testCoverage: {
    unitTests: boolean;
    headlessSimulationTested: boolean;
    lastVerifiedAt: string;
  };
}
```

### 4.2 Versioned, Remixable `GamePackageV2` & `GameSpecV2` Schema

```typescript
export type CreationTier = 'factory_official' | 'creator_remix' | 'community';
export type CreationSource = 'ai_mcp' | 'studio_ui' | 'hybrid';

export interface CapabilityBinding {
  capabilityId: string;
  versionRange: string;
  params: Record<string, number | boolean | string>;
}

export interface BehaviorRuleNode {
  id: string;
  trigger: string; // e.g. 'actor.landed_on_platform'
  condition?: {
    metric: string;
    op: 'lt' | 'lte' | 'eq' | 'gte' | 'gt';
    value: number | string | boolean;
  };
  actions: readonly {
    type: string; // e.g. 'increment_combo' | 'apply_impulse' | 'play_cue'
    params: Record<string, number | string | boolean>;
  }[];
}

export interface MechanicPluginRef {
  pluginId: string;
  version: string;
  justification: string; // Mandatory note on why Level 1/2 was insufficient
  promotionCandidateCapabilityId?: string;
}

export interface GameSpecV2 {
  schemaVersion: 3;
  id: string;
  title: string;
  archetype: 'arcade' | 'puzzle' | 'board' | 'cards' | 'kids';
  orientation: 'portrait' | 'landscape' | 'adaptive';
  capabilities: readonly CapabilityBinding[];
  behaviorRules: readonly BehaviorRuleNode[];
  plugins?: readonly MechanicPluginRef[];
  assets: {
    heroSpriteId?: string;
    spriteSheetUrls: Record<string, string>;
    paletteId: string;
  };
  audio: {
    profileId: string;
    enableAdaptiveTempo: boolean;
    targetLufs: number;
  };
  progression: {
    mode: 'summit_stages' | 'endless' | 'timed';
    stageGeneratorSeed?: string;
    supportsDailySeed: boolean;
    supportsDuelSeed: boolean;
  };
  scoring: {
    starThresholds: readonly [number, number, number, number, number];
    maxValidRawScore: number;
    maxScorePerSecond: number;
  };
}

export interface GamePackageV2 {
  packageId: string;
  slug: string;
  version: string; // SemVer
  tier: CreationTier;
  provenance: {
    parentPackageId: string | null;
    parentVersion: string | null;
    authorId: string;
    authorDisplay: string;
    createdWith: CreationSource;
    createdAt: number;
    updatedAt: number;
  };
  spec: GameSpecV2;
  certification?: CertificationReport;
}
```

### 4.3 `CertificationReport` Schema & 8 Automated Quality Gates

```typescript
export interface CertificationCheckResult {
  gateId:
    | 'schema_compatibility'
    | 'headless_determinism'
    | 'fairness_difficulty'
    | 'responsive_viewport'
    | 'visual_brand_alignment'
    | 'asset_bundle_budget'
    | 'audio_mastering'
    | 'scoring_security';
  passed: boolean;
  severity: 'blocker' | 'warning';
  metrics: Record<string, number | string | boolean>;
  findings: readonly string[];
}

export interface CertificationReport {
  packageId: string;
  packageVersion: string;
  certified: boolean;
  score: number; // 0..100 readiness index
  certifiedAt: string;
  checks: readonly CertificationCheckResult[];
}
```

The 8 mandatory automated gates before publishing a Factory game (and enforced at appropriate tiers for Creator remixes):
1. **`schema_compatibility`:** Validates parameter bounds, resolves `requires`/`conflictsWith` edges in the Capability Registry, and verifies Level 2 AST safety (zero executable strings).
2. **`headless_determinism`:** Steps headless simulation for `>= 60` simulated seconds across 3 seeded runs + degenerate edge inputs (rapid taps, idle timeouts, boundary impacts); asserts zero `NaN`, zero uncaught exceptions, and reproducible score hashes.
3. **`fairness_difficulty`:** Runs novice & skilled headless `CoPilot` bots; asserts minimum human reaction windows (`>= 220 ms` for obstacle response), non-zero completion/survival rates (`> 10%` novice survival past Stage 1, `< 99%` trivial auto-win), and monotonic difficulty progression.
4. **`responsive_viewport`:** Simulates logical coordinate projection at mobile portrait (`390x844`) and desktop (`1280x720`); verifies hero/platforms/targets remain clamped inside safe play bounds and modal overlays fit without scroll lockups.
5. **`visual_brand_alignment`:** Confirms subscription to `platform-visual-settings.ts` tokens, luminous dark/light contrast pairs, and absence of prohibited legacy color overrides.
6. **`asset_bundle_budget`:** Verifies uploaded sprites are WebP/PNG `<= 150 KB`, valid non-empty frame slices, consistent anchor offsets, and package JSON payload `<= 64 KB`.
7. **`audio_mastering`:** Confirms audio nodes route through `EarSafeMasterBus` (safe ceiling `<= 0.9` linear / limiter active), sound toggle responsiveness, and zero runaway Web Audio oscillator leaks across restart loops.
8. **`scoring_security`:** Verifies `starThresholds` monotonicity, `maxValidRawScore` / `maxScorePerSecond` derivation for server anti-cheat (`reportGameScore`), Level 3 plugin isolation (if present), and COPPA zero-economy flag if `archetype === 'kids'`.

### 4.4 Unified AI-Native MCP Toolset Contract

To eliminate duplication between [workers/api/src/mcp.ts](file:///e:/Alamia/crickame.com/workers/api/src/mcp.ts) and [tools/gamepad-studio/scripts/run-mcp.mjs](file:///e:/Alamia/crickame.com/tools/gamepad-studio/scripts/run-mcp.mjs), both servers expose one coherent tool contract backed by shared `@crickiq/game-engine` services (retaining local filesystem sprite/SFX tools strictly on stdio under `SAFE_WRITE_ROOTS`):

| Tool Name | Surface | Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `studio_list_capabilities` | HTTP + Stdio | `creator` | Discover available capabilities filtered by category/adapter |
| `studio_inspect_capability` | HTTP + Stdio | `creator` | Return exact param constraints, emitted events, conflicts & examples |
| `studio_compose_game` | HTTP + Stdio | `creator` | Create or update a `GameSpecV2` + `GamePackageV2` from capability bindings & rules |
| `studio_add_behavior` | HTTP + Stdio | `creator` | Append/validate a Level 2 `BehaviorRuleNode` onto an existing package |
| `studio_validate_package` | HTTP + Stdio | `creator` | Fast structural, schema, compatibility & budget validation |
| `studio_simulate_playtest` | Stdio / CI (+ Edge summary) | `creator` / `factory` | Run deterministic seeded `CoPilot` bot rollouts (`durationSec`, `skillTier`) |
| `studio_analyze_difficulty` | Stdio / CI (+ Edge summary) | `creator` / `factory` | Compute min reaction ms, failure-mode distribution & stage win curve |
| `studio_certify_game` | HTTP + Stdio | `factory` / `admin` | Execute all 8 certification gates and stamp `CertificationReport` |
| `studio_promote_to_catalog` | HTTP + Stdio | `admin` | Publish certified package to D1 live catalog + `/arcade/play/:slug` + `scoring-sot` |
| `sprite_*` / `sfx_synthesize` | Stdio (local FS) | `factory` | Offline sprite sheet slicing/auto-animation and SFX WAV generation under `SAFE_WRITE_ROOTS` |
| `studio_save_game` / `remix` / `assets` | HTTP | `creator` | D1 persistence, remix lineage fork, and R2/D1 sprite upload (`<= 128 KB`) |

---

## 5. Factory Proof Point #1 Blueprint: Cat Sliding-Bar Tower Climber

Every requirement from [gamestudio-review-16-dec-2026.md](file:///e:/Alamia/crickame.com/docs/reviews/gamestudio-review-16-dec-2026.md) maps directly to reusable Level 1 + Level 2 capabilities — **requiring zero hardcoded one-off engine code (Level 3 plugin count = 0)** once these general capabilities exist:

| Acceptance Requirement | Target Capability (`id` + Category) | Key Configured Params & Reuse Value |
| :--- | :--- | :--- |
| **1. Animated hero sprite sheet (Cat default, configurable)** | `actors.sprite_sheet_hero` (`actors`) | `spriteId: 'cat-climber'`, states: `idle, jump, fall, claw_hang, tumble, celebrate`. Reusable for all future platformer/runner heroes generated via Sprite Creator. |
| **2. Single-tap jump + optional midair fast-drop & coyote feel** | `controls.tap_jump_fast_drop` (`controls`) | `coyoteMs: 110`, `jumpBufferMs: 120`, `fastDropImpulse: 980`, `horizontalNudgeEnabled: true`. Reusable in vertical climbers, endless hoppers, and stomp games. |
| **3. Portrait-first vertical tower climb + edge clamping** | `world.vertical_climb_camera` (`world`) | `orientation: 'portrait'`, `clampMarginPx: 12`, `lookAheadRatio: 0.32`, `summitElevationPx`. Reusable across all tower climbers and vertical scrollers. |
| **4. Alternating horizontal sliding bars with speed progression** | `behaviors.sliding_bar_spawner` (`behaviors`) | `alternateSides: true`, `minReactionWindowMs: 280`, `widthCurve: [168..84]`, `speedCurve: [135..340]`. Reusable for Stack-Jump, Frogger-like lanes, and timing obbies. |
| **5. Top landing rides cleanly; side hit drags/tumbles + claw save** | `behaviors.platform_carry_and_knockoff` (`behaviors`) | `rideFraction: 0.72`, `sideDragImpulse: 220`, `tumbleSpinDegPerSec: 540`, `edgeClawSaveWindowMs: 180`. Reusable whenever moving platforms carry or knock off actors. |
| **6. Center-zone "Perfect!" landing streak & visual feedback** | `rules.precision_landing_combo` (`rules` + Level 2 rule) | `centerZoneRatio: 0.24`, `streakMultiplierStep: 0.5`, `maxMultiplier: 5`, `feverThreshold: 4`. Reusable in any precision-landing or rhythm-timing game. |
| **7. Reach top destination stages + endless climb mode** | `progression.summit_tower_campaign` (`progression` + `StageGenerator`) | Fixed target summit floors (`12 -> 20 -> 30` bars) per stage plus Endless Summit endless bonus & deterministic Daily/Duel seed. |
| **8. Mobile-first responsive portrait & Studio lighting** | `presentation.luminous_vertical_stage` (`presentation`) | Subscribes to `platform-visual-settings.ts`; draws parallax skyline/tower tiers, crisp top-edge bar landing zones, and claw sparks strictly within visible bounds. |
| **9. Custom upbeat audio & adaptive climax tempo** | `audio.adaptive_tempo_synth` (`audio`) | Routes through `EarSafeMasterBus`; binds jump blip, crisp wood/neon thud, rising combo chimes, claw-scrape, comical slide whistle/tumble, summit fanfare, and tempo lift past 75% climb. |

---

## 6. Zero-Rewrite Migration Plan & Phased Roadmap (Phases 0–6)

### Zero-Rewrite Compatibility Invariant
1. **All 35+ existing platform games remain untouched:** Standalone Puzzles, Cards (`cards.gamepad.win`), Kids (`piano`, `bubbles`), the 11 Arcade Suite engines, and the 11 Three.js 3D games continue running identically through their current entrypoints.
2. **All existing `GameSpecV1` Creator Studio games remain playable:** A lightweight `adaptGameSpecV1ToV2()` compatibility wrapper translates existing D1 `arcade_games` (`schema_version = 2`) specs seamlessly so zero user remixes or saved templates break.

### Phased Execution Roadmap

| Phase | Name & Objective | Key Concrete Deliverables | Entry Gate | Verification Exit Gate |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 0** *(Current)* | **Architecture Audit & Target Spec** | [GAME-STUDIO-AI-FACTORY-ARCHITECTURE-AUDIT.md](file:///e:/Alamia/crickame.com/docs/audits/GAME-STUDIO-AI-FACTORY-ARCHITECTURE-AUDIT.md) | Review of `gamestudio-review-16-dec-2026.md` | User approval of audit & Phase 1 start |
| **Phase 1** | **Capability Registry & Composable Core** | `packages/game-engine/src/capabilities/` registry (initial 10+ core capabilities covering World, Physics, Controls, Actors, Behaviors, Rules, Progression, Presentation, Audio); `GameSpecV2` & `GamePackageV2` schemas; deterministic headless fixed-timestep simulation runner; `GameSpecV1 -> V2` adapter | User approves Phase 0 | `pnpm typecheck` 0 errors; headless determinism Vitest suite passes (`identical seed => identical replay/score hash`); all V1 Studio tests still green |
| **Phase 2** | **Factory Proof Point #1: Cat Sliding-Bar Tower Climber** | Author hero animated Cat sprite sheet via Sprite Creator/pipeline; implement climbing/sliding-bar/knockoff/claw-save capabilities; wire `EarSafeMasterBus` adaptive audio; assemble Cat Tower Climber package & mount playable locally | Phase 1 exit gate green | All 9 acceptance criteria verified via unit + headless bot + Playwright mobile (`390x844`) & desktop (`1280x720`) screenshots with zero edge clipping |
| **Phase 3** | **Automated Quality & Certification System** | Refactor `coPilotTester.ts` core into headless Node-compatible runner; implement all 8 automated `CertificationReport` gates + `studio_simulate_playtest` / `studio_certify_game` checks in CI | Phase 2 proves capability loop | `certifyGamePackage()` catches seeded bad specs (unreachable bar, `< 150ms` reaction, out-of-bounds actor, >150 KB asset) and passes Cat Climber cleanly |
| **Phase 4** | **Unified AI-Native MCP & Dynamic Catalog Promotion** | Consolidate HTTP + Stdio MCP contracts; add `studio_list_capabilities`, `studio_inspect_capability`, `studio_compose_game`, `studio_certify_game`, `studio_promote_to_catalog`; add dynamic `/arcade/play/:slug` host route + manifest-backed `scoring-sot` resolution (retiring 10-file manual edits for Studio games) | Phase 3 certifier enforces blocker gates | End-to-end test: AI agent composes, simulates, certifies, and promotes a new game into D1 + live `/arcade/play/:slug` with Coins/Stars working |
| **Phase 5** | **Renderer Unification (2D + 3D + Visual Settings)** | Connect Studio simulation core to both Canvas 2D Luminous adapter and Three.js `Arcade3DStage` adapter, both reading global `platform-visual-settings.ts` | Phase 4 dynamic host live | Side-by-side 2D & 3D adapter smoke test + global Neon Glow / Studio Lighting toggle verified across Studio & platform arenas |
| **Phase 6** | **Creator Studio Remix UX -> Alamia Creator** | Upgrade visual Studio UI for Level 1–2 composition, remix lineage display, community moderation queues, creator analytics, and scoped public creator MCP tokens | Phases 1–5 proven internally on >= 3 Factory games | Production rollout gates pass (`typecheck`, full Vitest, bundle budgets, Cloudflare edge smoke tests) |
