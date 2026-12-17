# GAMEPAD Game Studio & AI Game Factory — Canonical Architecture & Reference Map

> **Single Source of Truth for Humans & AI Agents.** Read this map instead of scanning source files to locate Studio capabilities, sprites, routes, UI components, API routes, quota rules, and MCP tools.
> **Next-Gen Architecture Roadmap (Approved Baseline):** See [UNIFIED-CREATOR-STUDIO-ARCHITECTURE.md](file:///e:/Alamia/crickame.com/docs/studio/UNIFIED-CREATOR-STUDIO-ARCHITECTURE.md) for the non-destructive Visual Slot Overlay architecture expanding Creator Studio to edit, harvest, and remix all existing GamePad games (`Orbit Snap`, `Domino Spark 3D`, etc.).

---

## 1. Routes & Workspace Entrypoints

| URL / Query | Renders | Audience | Purpose |
| :--- | :--- | :--- | :--- |
| `/studio` | `StudioWorkspaceShell.tsx` | Creators & Internal Factory | Full-page Creator Studio workspace (no popup overlay over Hub) |
| `/studio?tab=worlds` (or `?tool=worlds`) | `StudioWorldStudioPanel` | Creators & Internal Factory | **First-Class World Studio**: 8 canonical biomes + 2 extras, 30-step Undo/Redo (`Ctrl+Z`/`Ctrl+Y`), live 2D/3D Diorama & In-Game preview, 3-mode AI Director (`create`/`modify`/`transform`), D1 asset save/remix |
| `/studio?tab=factory` (or `?tool=factory`) | `StudioFactoryRemixModal` (`embedded`) | Creators & Internal Factory | Dynamic capability sliders (`STUDIO_CAPABILITY_REGISTRY`), 8-gate certifier, `Preview 2D/3D`, Remix publish |
| `/studio?tab=sprites` (or `?tool=sprites`) | `StudioSpriteHubPanel` | Creators & Internal Factory | **Unified Sprite Hub**: Animated Library (`Cat Climber`), Frame Inspector (`0..7`), inline Prompt-to-Sprite generator |
| `/studio?tab=builder` | `AiGameBuilderModal` launch | Creators | Split-pane V1/V2 builder with animated `<AnimatedSpriteCastPicker />` in `3. Cast` |
| `/studio?tab=levels` | Arcade/Board UGC Makers | Creators | Pocket Golf, Ricochet, Horde, Carrom, Orbit, Slice, Ludo house rules |
| `/studio?tab=community` | Cloud Factory & UGC feed | Players & Creators | Live D1 Factory V2 remixes + public UGC levels |
| `/arcade/cat-jump` (or `/cat-jump`) | `StudioPackagePlayOverlay` (`mode="player"`) | Players | Official Factory game; **clean player HUD only** (`2D / 3D`, score, mute — zero Sprites/Bot/Cert clutter) |
| `/arcade/play/:slug` | `StudioPackagePlayOverlay` (`mode="player"`) | Players | Dynamic host for any certified Factory/Remix package (`cat-jump`, `circuit-run-studio`, `star-trail`, `orbit-snap-studio`, `sky-grapple`, side-scrollers, D1 remixes via `GET /api/studio/factory/packages/:slug`) |
| `?render=3d` | `StudioPackage3DCanvas` (Three.js r187) | Players | Starts in lazy WebGL 3D mode (toggleable live via `2D / 3D`) |
| `?studio=1&factory=<slug>` | `StudioPackagePlayOverlay` (`mode="studio_preview"`) | QA / Creators | Unlocks CoPilot Bot toggle, `100%` Cert badge, and quick `Sprites` inspector button |

---

## 2. Exact File Directory Map

### Core Engine & Contracts (`packages/game-engine/src/studio-factory/`)
| File | Exports & Responsibility |
| :--- | :--- |
| [types.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/types.ts) | `CapabilityDefinition`, `GameSpecV2`, `GamePackageV2`, `StudioSceneIR`, `StudioWorldDriver`, `StudioSimulationSnapshot` |
| [capability-registry.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/capability-registry.ts) | `STUDIO_CAPABILITY_REGISTRY` (21 capabilities across 10 categories: tower climb, side-scroller pack, grid path puzzle pack, orbital slingshot pack), `listStudioCapabilities`, `getStudioCapability`, `validateCapabilityGraph` |
| [scene-ir.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/scene-ir.ts) | Renderer-agnostic `StudioSceneIR` builders (`box`, `circle`, `ring`, `polyline`, `polygon`, `sprite`, `text`, `hitGrid`) + free-form hex `customPalette` resolver |
| [world-driver-registry.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/world-driver-registry.ts) | Pluggable `StudioWorldDriver` registry (`registerStudioWorldDriver`, `resolveStudioWorldDriver`) eliminating mode-specific branching across simulation, certifier, MCP & UI |
| [behavior-rules.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/behavior-rules.ts) | Level-2 declarative `When -> Guard -> Do` AST validator & evaluator (XSS/eval sanitized) |
| [plugin-registry.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/plugin-registry.ts) | Level-3 `MechanicPlugin` escape hatch registry (requires >=12-char `justification`) |
| [package-schema.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/package-schema.ts) | `createGamePackageV2`, `forkGamePackageV2` (provenance lineage), `validateAndNormalizeGamePackageV2` (with `customPalette` hex sanitization), `adaptGameSpecV1ToV2` |
| [simulation-core.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/simulation-core.ts) | Thin driver-delegating `StudioSimulation` facade (`FIXED_DT = 1/60s`) |
| [vertical-climb-sim.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/vertical-climb-sim.ts) | `VerticalClimbRuntime` (sliding bars, edge claw saves, perfect zones, summon camera) emitting `StudioSceneIR` |
| [side-scroller-sim.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/side-scroller-sim.ts) | `SideScrollerRuntime` (ground spans, gaps, static/moving/bouncy platforms, spikes, patrol enemies, collectibles/key, checkpoint, goal portal) emitting `StudioSceneIR` |
| [grid-puzzle-sim.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/grid-puzzle-sim.ts) | `GridPathPuzzleRuntime` reusing `circuit-run` solver/rules (`STEP`, `CUT`, `UNDO`, `RESET`, `HINT`), unique-solution generator, & shared solver CoPilot emitting `StudioSceneIR` |
| [orbital-slingshot-driver.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/orbital-slingshot-driver.ts) | Self-contained `OrbitalSlingshotRuntime` & `ORBITAL_SLINGSHOT_DRIVER` (tangent launch, emerald aim ray, drifters, unstable Nova fuses, magnet assist) emitting `StudioSceneIR` |
| [certifier.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/certifier.ts) | Driver-driven 8-gate `certifyGamePackage()` (`schema`, `determinism`, `worldDriver.evaluateFairness()`, `responsive 390x844 & 1280x720`, `visual settings`, `assets <=150KB`, `audio`, `scoring`) |
| [catalog-packages.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/catalog-packages.ts) | Built-in Factory packages (`CAT_JUMP_PACKAGE`, `CIRCUIT_RUN_FACTORY_PACKAGE`, `STAR_TRAIL_PACKAGE`, `ORBIT_SNAP_FACTORY_PACKAGE`, `SKY_GRAPPLE_PACKAGE`), `FACTORY_CATALOG_PACKAGES`, `getFactoryPackageBySlug()` |
| [sprite-library.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/studio-factory/sprite-library.ts) | `STUDIO_SPRITE_LIBRARY` (4 starter sheets: `Cat Climber`, `Astro Fox`, `Coral Slime Patroller`, `Solar Star Gem`), `listStudioSprites()`, `getStudioSpriteById()`, `toGameSpecSpriteSheetConfig()` |

### Frontend Studio UI & Renderers (`apps/web/src/arcade-suite/`)
> **Perf Budget Invariant:** `apps/web/src/arcade-suite/App.tsx` must stay `< 60 KiB`. Studio components are lazy-loaded via `StudioPickerModal.tsx` and `CreatorStudioOverlays.tsx`.

| File | Responsibility |
| :--- | :--- |
| [StudioWorkspaceShell.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/StudioWorkspaceShell.tsx) | Full-page `/studio` application with `Factory · Worlds · Sprites · Builder · Levels · Community` navigation |
| [StudioWorldStudioPanel.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/StudioWorldStudioPanel.tsx) | First-class World Studio tab: 8 canonical biomes + cloud library, 30-step Undo/Redo, 2D/3D Diorama & In-Game preview, 3-mode AI Director (`create`/`modify`/`transform`), Layer/Environment/Lighting/Palette tabs, D1 save/remix, `.world.json` export & Factory V2 apply |
| [StudioSpriteHubPanel.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/StudioSpriteHubPanel.tsx) | Unified `Sprites` tab: animated Library cards, embedded Frame Inspector, and inline AI Generator |
| [AnimatedSpriteCastPicker.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/AnimatedSpriteCastPicker.tsx) | Reusable animated sprite cards + inline `"Describe & Generate Sprite"` with live Creator Pass quota badge (used in Builder `3. Cast` & Sprite Hub) |
| [StudioSpriteViewerModal.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/StudioSpriteViewerModal.tsx) | Frame inspector (`0..7` cell grid, Play/Step, FPS slider, `1×/2×/4×` zoom, `cosmic/paper/checker` bg, local hot-swap); supports `embedded` mode |
| [StudioFactoryRemixModal.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/StudioFactoryRemixModal.tsx) | Auto-generated capability sliders, `Gameplay Rules` + `Theme & Palette` tabs, live 8-gate certifier, `Preview 2D/3D`, `.package.json` export & remix publish; supports `embedded` mode |
| [StudioBehaviorRulesEditor.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/StudioBehaviorRulesEditor.tsx) | Visual Level-2 `When -> Guard -> Do` rule builder with driver-aware triggers, one-click presets & live validation |
| [StudioPaletteEditor.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/StudioPaletteEditor.tsx) | AI World Director (`POST /api/studio/ai/world`), Adaptive World Layers (`washes`, `particles`, `horizon`), Luminous 3D hex `customPalette` editor & live 2D+3D stage preview |
| [StudioPackagePlayOverlay.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/StudioPackagePlayOverlay.tsx) | Driver-aware `StudioSimulation` host (`controlProfile`, `hitGrid`, CoPilot, `2D / 3D` toggle, `reportGameScore()` sync) |
| [studioPackageRenderer.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/studioPackageRenderer.ts) | Universal `StudioSceneIR` Canvas 2D projector subscribed to `platform-visual-settings.ts` |
| [StudioPackage3DCanvas.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/StudioPackage3DCanvas.tsx) | Universal `StudioSceneIR` Three.js r187 WebGL 3D projector with `THREE.Raycaster` hitGrid + `platform-visual-settings.ts` subscription |
| [studioPackageAudio.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/studioPackageAudio.ts) | Web Audio adaptive tempo synth (`118→136 BPM`) + event cues routed through `EarSafeMasterBus` |

---

## 3. Discoverable Capability Registry (`STUDIO_CAPABILITY_REGISTRY`)

| Category | Capability ID | Key Configurable Params |
| :--- | :--- | :--- |
| `world` | `world.vertical_climb_camera` | `viewportWidth`, `viewportHeight`, `clampMarginPx`, `floorSpacingPx` (`24`), `lookAheadRatio` |
| `world` | `world.arena_bounds` | `viewportWidth`, `viewportHeight`, `clampMarginPx`, `wrapHorizontal` |
| `world` | `world.side_scroll_tilemap` | `viewportWidth`, `viewportHeight`, `stageLengthPx`, `groundHeightPx`, `platformCount`, `gapFrequency`, `maxGapWidthPx`, `movingPlatformRatio`, `hazardCount`, `cameraLeadX` |
| `physics` | `physics.platformer_2d` | `gravity` (`1650`), `jumpVelocity` (`520`), `maxFallSpeed`, `horizontalSpeed` |
| `controls` | `controls.tap_jump_fast_drop` | `coyoteMs`, `jumpBufferMs`, `fastDropVelocity`, `allowHorizontalNudge` |
| `controls` | `controls.platformer_moveset` | `coyoteMs`, `jumpBufferMs`, `maxAirJumps`, `allowWallJump`, `allowDash`, `dashSpeedPx`, `stompBounceVelocity` |
| `actors` | `actors.sprite_sheet_hero` | `spriteId` (`cat-climber` \| `astro-fox`), `widthPx`, `heightPx`, `frameCols`, `frameRows` |
| `actors` | `actors.patrol_enemy` | `spriteId` (`slime-patroller`), `enemyCount`, `patrolSpeed`, `stompable`, `stompPoints`, `heroLives`, `invulnMs` |
| `actors` | `actors.collectibles_and_goal` | `spriteId` (`star-gem`), `collectibleCount`, `collectiblePoints`, `requireKeyForGoal`, `goalBonusPoints`, `checkpointEnabled` |
| `behaviors` | `behaviors.sliding_bar_spawner` | `alternateSides`, `baseBarWidth`, `minBarWidth`, `baseSpeed`, `maxSpeed`, `speedStepPerFloor`, `minReactionWindowMs` (`>=220`) |
| `behaviors` | `behaviors.platform_carry_and_knockoff` | `rideFraction`, `sideDragImpulse`, `tumbleSpinDegPerSec`, `edgeClawSaveWindowMs`, `edgeClawMarginPx` |
| `rules` | `rules.precision_landing_combo` | `centerZoneRatio`, `baseLandingPoints`, `perfectBonusPoints`, `maxMultiplier`, `feverThreshold` |
| `progression` | `progression.summit_tower_campaign` | `summitBars`, `stageBonusPoints`, `endlessAfterSummit`, `difficultyScalePerStage` |
| `presentation` | `presentation.luminous_vertical_stage` | `themePreset`, `subscribeGlobalVisualSettings`, `parallaxLayers`, `showLandingZoneGlow` |
| `audio` | `audio.adaptive_tempo_synth` | `useEarSafeMasterBus`, `baseBpm`, `climaxBpmBoost`, `masterCeiling` (`<=0.95`) |
| `intelligence` | `intelligence.copilot_bot` | `noviceReactionMs`, `skilledReactionMs`, `autoJumpLeadPx` |
| `world` | `world.grid_path_board` | `gridSize` (`4..8`), `waypointCount`, `wallCount`, `themeVariant`, `allowPartialCoverage`, `minCoverageRatio`, `showHeroToken` |
| `controls` | `controls.grid_trace_input` | `allowDragTrace`, `allowUndo`, `maxHints`, `allowCutBacktrack` |
| `intelligence` | `intelligence.grid_path_solver` | `enforceUniqueSolution`, `maxSolverNodes`, `botStepDelayTicks` |
| `world` | `world.orbital_slingshot` | `viewportWidth`, `viewportHeight`, `targetAnchors`, `verticalSpacingPx`, `horizontalSpreadPx`, `anchorStyle`, `showHeroSprite` |
| `physics` | `physics.orbital_slingshot` | `orbitSpeedRad`, `launchSpeedPx`, `captureRadiusPx`, `unstableNovaRatio`, `drifterRatio`, `novaFuseSec`, `magnetAssist` |

---

## 4. AI Generation Quota & Creator Pass Gate

Configured centrally in [passes-catalog.ts](file:///e:/Alamia/crickame.com/packages/game-engine/src/passes-catalog.ts) (`STUDIO_AI_QUOTAS`, `resolveStudioAiDailyLimits`) and enforced server-side in [creator-studio.ts](file:///e:/Alamia/crickame.com/workers/api/src/creator-studio.ts) using D1 table `studio_ai_daily_usage` ([0031_studio_ai_quota.sql](file:///e:/Alamia/crickame.com/database/migrations/0031_studio_ai_quota.sql)):

| Tier | Perk / Auth | AI Sprites / UTC Day | AI Game Drafts / UTC Day | Failure Status when Exceeded |
| :--- | :--- | :---: | :---: | :--- |
| **Guest** | Anonymous | `0` | `1` (plus unlimited deterministic offline drafts) | `401` (`requiresSignIn: true`) |
| **Free Player** | Google Sign-In | `2` | `3` | `429` (`requiresUpgrade: true` -> Creator Pass) |
| **Creator Pass / VIP** | `creator_pass` (400 Coins) or `vip_all_access` (`studio_ai_quota_boost`) | `20` | `30` | `429` (daily safety cap) |
| **Admin / Internal MCP** | Valid `ADMIN_KEY` | Unlimited | Unlimited | `—` |

*Note:* If the worker lacks a configured AI image API key, `POST /api/studio/ai/sprite` fails closed with `503`.

---

## 5. Workers REST Endpoints (`/api/studio/*`) & MCP Catalog (`/api/mcp`)

### Factory & AI Studio REST Endpoints ([workers/api/src/creator-studio.ts](file:///e:/Alamia/crickame.com/workers/api/src/creator-studio.ts))
- `GET /api/studio/ai/quota` — Caller tier, daily sprite/draft limits & remaining counts
- `POST /api/studio/ai/sprite` — Quota-gated AI sprite sheet generation
- `POST /api/studio/ai/generate` — Quota-gated AI `GameSpec` generation
- `POST /api/studio/ai/world` — Natural-language 3-mode AI World Director (`mode: 'create' | 'modify' | 'transform'`, `currentWorld`, `recentEdits`) returning `StudioWorldSpec`, `changes[]`, and backward-compatible `themeLabel`, `palette`, `backdrop`, `summary`
- `GET /api/studio/worlds` — Lists all 8 canonical biomes (`0032_seed_canonical_world_assets.sql` + `STUDIO_WORLD_PRESETS`) & community/user D1 world assets (`?biome=`, `?kind=`, `?q=`)
- `GET /api/studio/worlds/:slug` — Resolves a single canonical or D1 reusable `StudioWorldSpec` asset
- `POST /api/studio/worlds` — Saves a validated reusable `StudioWorldSpec` into `arcade_assets` (`system` / preset slugs protected by `ADMIN_KEY`)
- `POST /api/studio/worlds/:slug/remix` — Clones any canonical or user world into a new user-owned reusable world asset
- `GET /api/studio/factory/sprites` — Unified `STUDIO_SPRITE_LIBRARY` + cloud `actor` atlases (`?role=`, `?q=`)
- `GET /api/studio/factory/packages` — Built-in Factory packages + D1 `schema_version = 3` published games
- `GET /api/studio/factory/packages/:slug` — Resolve single `GamePackageV2` for `/arcade/play/:slug`
- `POST /api/studio/factory/packages` — Creator-safe validated & 8-gate certified save (clamps non-admin tiers)
- `POST /api/studio/factory/packages/:slug/remix` — Provenance-preserving fork (`patchCapabilities`, `behaviorRules`, `customPalette`, `backdrop`, `world`, `worldAssetSlug`, `spriteSheetUrls`) + 8-gate certification
- `POST /api/studio/factory/promote` — Admin-only (`ADMIN_KEY`) certified promotion to official `'system'` catalog
- **Phase 3 & 4 Unified Studio Projects, Immutable Versioning & AI Director (`0033_studio_projects_and_asset_versions.sql`):**
  - `GET /api/studio/projects` — Lists all 52 baseline `STUDIO_PROJECT_CATALOG` manifests + saved cloud `studio_projects` (`?baseGameId=`, `?editability=`, `?renderer=`, `?q=`)
  - `GET /api/studio/projects/:idOrSlug` — Resolves a baseline project or cloud remix + full `studio_project_revisions` timeline
  - `POST /api/studio/projects` — Saves non-destructive cloud remix (`?studioProject=<slug>`), rejects official baseline overwrites (`403`), auto-increments revision & records immutable `studio_project_revisions`
  - `POST /api/studio/projects/:slug/rollback` — Restores any prior revision by appending a new forward revision snapshot (preserving full history)
  - `GET / POST /api/studio/registries/:kind` (`world | entity | material | fx | ui_theme`) — Merges built-in registries with immutable `studio_asset_versions` (`@v2`, `@v3`...)
  - `POST /api/studio/ai/project-edit`, `POST /api/studio/ai/fx`, `POST /api/studio/ai/ui-theme` — Project-aware AI Director & FX/UI preset synthesis

### Platform MCP Tools ([workers/api/src/mcp.ts](file:///e:/Alamia/crickame.com/workers/api/src/mcp.ts) — 31 `creator`, 4 `admin`, 35 total)
- **Discovery & Design:** `platform_game_catalog`, `studio_get_design_system`, `studio_list_capabilities`, `studio_inspect_capability`, `studio_suggest_world`, `studio_design_world` (`create`/`modify`/`transform`), `studio_list_worlds`, `studio_save_world`, `studio_apply_world_to_package`
- **Unified Studio Project & Asset Editing:** `studio_list_projects`, `studio_inspect_project`, `studio_search_registry`, `studio_patch_project_slot` (enforces `reference_only` locks & optional cloud save), `studio_design_fx`, `studio_design_ui_theme`
- **Sprites (Unified Agent Pipeline):** `studio_list_sprites`, `studio_inspect_sprite`, `studio_generate_sprite` (supports `referenceImageDataUrl` image-to-image remix), `studio_upload_sprite` (`<= 128 KB`), `studio_list_assets`, `studio_save_asset`
- **Composition, Simulation & Certification:** `studio_compose_game`, `studio_verify_gamespec`, `studio_simulate_playtest`, `studio_analyze_difficulty`, `studio_certify_game`
- **Persistence & Live Promotion:** `studio_list_games`, `studio_get_game`, `studio_save_game`, `studio_remix_game`, `studio_save_factory_package`, `studio_promote_to_catalog` (`admin`), `admin_platform_health` (`admin`), `admin_studio_promote_system` (`admin`), `admin_ai_config_get` (`admin`)
- **Local Filesystem Stdio MCP:** [tools/gamepad-studio/scripts/run-mcp.mjs](file:///e:/Alamia/crickame.com/tools/gamepad-studio/scripts/run-mcp.mjs) (offline PNG matte/slice/walk + WAV SFX synthesis restricted to `SAFE_WRITE_ROOTS`).
