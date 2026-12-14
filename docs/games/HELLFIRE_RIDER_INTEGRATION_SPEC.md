# Hellfire Rider — Technical Specification & Integration Guide

> **Audience**: Engineering / AI coding agents integrating **Hellfire Rider** into a host web platform (React + TypeScript + Vite/Next.js + Tailwind CSS).
> **Runtime**: 100% client-side 60fps HTML5 Canvas 2D + Web Audio API synthesizer. Zero backend or external API dependencies required.

---

## 1. Game Summary & Core Loop

**Hellfire Rider** is a high-speed 2.5D side-scrolling stunt-action chopper arcade game inspired by flaming supernatural motorcycle fantasy.

### Play Modes (`HellfireMode`)
- **`daily`**: Deterministic daily seed (`mulberry32(hashString("hellfire-rider-v3-<UTC_YYYY-MM-DD>"))`) starting in Midnight Highway and cycling across all 5 worlds with identical obstacles/encounters for every player on that UTC date.
- **`campaign`**: 5 Worlds × 3 procedurally generated stages = **15 Stages** (`1-1` through `5-3`), each with procedural objectives, escalating difficulty, 1–3 Star ratings, and a climactic World Boss on Stage 3 of every world.
- **`endless`**: Infinite multi-world Hellride looping through all 5 worlds with lap scaling (`lapIndex`), rising speeds, denser enemy packs, and recurring World Bosses.

### 5 Worlds (`HellfireWorldId`)
| Order | ID | Name | Signature Hazards / Mechanics | Boss (Stage 3 / Citadel) |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `highway` | Midnight Highway | Desert mesas, stunt ramps, lava chasms, fire rings, Rival Demon Bikers | Highway Warden (4 HP) |
| 2 | `skyscraper` | Obsidian Skyscraper | Vertical glass walls (`glass_wall`), rooftop grapples (`hook`), Spectral Raiders | Skyline Warden (4 HP) |
| 3 | `bridge` | Brimstone Bridge | Suspension cables, erupting lava geysers (`geyser`), canyon gaps | Magma Warden (5 HP) |
| 4 | `cemetery` | Cursed Catacombs | Spectral emerald mist, tombstone barricades, dense Leaper & Wraith ambushes | Crypt Warden (5 HP) |
| 5 | `citadel` | Hell's Citadel | Volcanic obelisks, mixed hazards, intense boss finale | Demon Overlord (6 HP) |

### Core Mechanics
- **Jump & 360° Backflips**: Press/hold Jump (`↑`/`W` or left-half pointer hold) to launch and spin mid-air for Hellfire Backflips (`+300×` combo, Inferno charge, and Clean Wheelie speed boost upon upright landing). Upside-down landings (`|pitch| > 2.05 rad`) cost 1 shield.
- **Fast Dive**: Hold `↓`/`S` mid-air to snap down faster (`gravity: 2250` vs `1480`).
- **Hellfire Chain Whip & Grapple**: Press `Space`/`D`/`X`/`→` (or tap right half of canvas) to whip a 238px articulated glowing chain that:
  1. Smashes barricades, glass walls, and all 4 polymorphic enemy classes.
  2. Latches onto overhead cyan Grapple Hooks (`hook`) for aerial slingshots.
  3. Deflects incoming World Boss fireballs back at the Boss for `-1 HP`.
- **Penance Overdrive**: Filling the Inferno Gauge to `100%` unlocks Penance Overdrive (`E`/`Shift` or floating bottom button): `0.82s` dramatic slow-mo (`0.3×` timescale) with a spectral Skull Helmet stare apparition, vaporizes all on-screen enemies/hazards, deals `-2 HP` to active World Bosses, and grants `5.4s` of Blue-Flame invulnerability + `2×` score surge.
- **Boss Pacing**: On Boss stages (`currentStage.hasBoss === true`), the stage plays a 55% buildup gauntlet before the World Boss dramatically descends (`sectorDistanceM >= targetDistance * 0.55`). Stage completion waits until the Boss is banished.

---

## 2. File & Module Dependency Manifest

To integrate Hellfire Rider standalone into another project, copy/wire the following modules:

### Core Game Modules (Required)
| File Path | Responsibility |
| :--- | :--- |
| `src/arcade-suite/components/HellfireRiderArena.tsx` | Full-bleed React host component (slim top HUD, edge-to-edge canvas, Glass Title Menu, Pause/Clear/GameOver modals, keyboard + pointer bindings, viral challenge sharing). |
| `src/arcade-suite/game/hellfireEngine.ts` | Self-contained 60fps `HellfireRiderEngine` class (physics, collisions, boss AI, particle system, canvas renderer, `localStorage` stats persistence). |
| `src/arcade-suite/game/hellfireSprites.ts` | Client-side WebP loader & offscreen canvas pipeline: strips outer border margin, flood-fills dark backgrounds with flame feathering, levels chopper angle (`-0.165 rad`), extracts circular rotating wheel-rim textures for 3/4 perspective wheel spin, and pre-bakes 4 skin flame tints. |
| `src/arcade-suite/game/hellfireWorlds.ts` | Definitions for the 5 Worlds (`HELLFIRE_WORLDS`), 4 Chopper Skins (`HELLFIRE_BIKE_SKINS`), and viral share card generator (`buildHellfireShareText`). |
| `src/arcade-suite/game/hellfireStageGenerator.ts` | Concrete OOP `HellfireStageGenerator` extending `AbstractStageGenerator`, with world encounter weights, objective templates, and `IStageModifier` strategies (`EnemyEscalationModifier`, `BossFairSpacingModifier`). |
| `src/arcade-suite/game/hellfireEnemies.ts` | Polymorphic OOP enemies extending `BaseEnemyEntity`: `RivalBikerEnemy`, `LeaperDemonEnemy`, `ChaserRiderEnemy`, `WraithHoverEnemy`, and `HellfireEnemyFactory`. |

### Reusable OOP Stage Framework (Required — Shared & Game-Agnostic)
| File Path | Responsibility |
| :--- | :--- |
| `src/lib/stage-generator/types.ts` | Core generic interfaces (`WorldProfile`, `StageBlueprint`, `StageObjective`, `IStageModifier`, `BoundingBox`, `EntityUpdateContext`). |
| `src/lib/stage-generator/StageEntities.ts` | Abstract OOP base classes (`BaseStageEntity`, `BaseEnemyEntity`). |
| `src/lib/stage-generator/StageGenerator.ts` | `DifficultyCurve`, `StageObjectiveTracker`, `AbstractStageGenerator<TWorldId, TEncounterKind>`, plus internal deterministic PRNG (`fnv1aHash`, `createSeededRng`). |
| `src/lib/stage-generator/index.ts` | Barrel export. |

### Shared Platform Utilities (Required or Adaptable)
| File Path | Symbols Used by Hellfire Rider |
| :--- | :--- |
| `src/arcade-suite/game/prng.ts` | `getDailyNumber(dateStr)`, `getTodayUTCDateString()`, `hashString(str)`, `mulberry32(seed)`. |
| `src/arcade-suite/game/audio.ts` | `soundEngine` singleton: `unlock()`, `isMuted()`, `setMuted(bool)`, `playHellfireRev(boost)`, `playHellfireChain()`, `playHellfireStunt(combo)`, `playHellfireSmash(isGlass)`, `playHellfirePenance()`, `playHellfireCrash()`, `playGridLockStep(step)`. |
| `src/ui/luminous-primitives/index.ts` + `.css` | `drawLuminousEnergyPath(ctx, opts)`, `drawLuminousStarFlare(ctx, opts)`, `renderLuminousRatingStars(earned, max, idPrefix, animate)`. |

### Static Artwork Assets (`public/` root)
| Public URL | Workspace Path | Usage |
| :--- | :--- | :--- |
| `/assets/aistudio/hellfire-bike-optimized_39633e2e.webp` | `/public/assets/aistudio/hellfire-bike-optimized_39633e2e.webp` | Playable Hellcycle sprite (matte-cutout + skin-recolored + rotating wheel extraction), Title header, Arcade Hub card. |
| `/assets/aistudio/hellfire-helmet-optimized_86ea9034.webp` | `/public/assets/aistudio/hellfire-helmet-optimized_86ea9034.webp` | Optional rider Green Skull Helmet composite (toggleable in Garage), World Boss sprite (green/crimson variants), Penance Stare apparition, Top HUD & Title emblem. |

> **Graceful Fallback**: If either WebP fails to load or is still decoding, `HellfireRiderEngine` seamlessly renders a complete procedural Canvas 2D Hellcycle and Horned Demon Warden with zero visual breakage.

### External NPM Peer Dependencies
- `react` (>= 18)
- `lucide-react` (icons in `HellfireRiderArena.tsx`)
- `tailwindcss` (v4 `@import "tailwindcss";`)

---

## 3. Public Component & Engine Contracts

### React Entry Component: `HellfireRiderArena`
```tsx
import { HellfireRiderArena } from './arcade-suite/components/HellfireRiderArena';

interface HellfireRiderArenaProps {
  onBack: () => void;                  // Callback to return to host hub/menu
  initialChallengeTarget?: number | null; // Optional 1v1 target score from URL
  initialMode?: 'daily' | 'campaign' | 'endless'; // Default: 'daily'
}
```

### Deep-Link / Viral 1v1 Challenge URL Convention
`buildHellfireShareText()` generates links in the format:
```text
<window.location.origin>/?game=hellfire&challenge=<SCORE>&mode=<daily|campaign|endless>
```
Host routers should parse `game=hellfire` (or `hellfire-rider`), extract `challenge` as a positive integer (`initialChallengeTarget`), validate `mode` against `daily | campaign | endless`, and mount `<HellfireRiderArena />`.

### Core Engine API: `HellfireRiderEngine`
If a host platform wants to build a custom UI shell around the engine without `HellfireRiderArena.tsx`:

```ts
const engine = new HellfireRiderEngine(
  canvasElement,
  (hud: HellfireHudSnapshot) => { /* throttled at ~16Hz (60ms) + immediate on state transitions */ },
  { initialMode?: HellfireMode; initialWorld?: HellfireWorldId; challengeTarget?: number | null }
);
```

#### Lifecycle & Control Methods
- `resize(): void` — Syncs internal canvas backing store to `getBoundingClientRect()` with `dpr = Math.min(window.devicePixelRatio || 1, 2)`. Call on `window.resize` and container layout changes.
- `dispose(): void` — Cancels `requestAnimationFrame` loop. Must be called on unmount.
- `setReducedMotion(reduced: boolean): void` — Disables camera shake and particle bursts (`prefers-reduced-motion`).
- `setMode(mode: HellfireMode): void`
- `setPreviewWorld(worldId: HellfireWorldId, stageIndex?: number): void`
- `setBikeSkin(skinId: HellfireBikeSkinId): void` — Persists to storage and swaps live sprite tint.
- `setHelmetEquipped(equipped: boolean): void` — Persists to storage and toggles rider Skull Helmet live.
- `startRun(mode?: HellfireMode, startWorldId?: HellfireWorldId, startStageIndex?: number): void`
- `advanceToNextCampaignStage(): void`
- `pause(): void` / `resume(): void` / `returnToTitle(): void`
- `setJumpPressed(pressed: boolean): void`
- `setDivePressed(pressed: boolean): void`
- `triggerChainWhip(): void`
- `triggerPenanceOverdrive(): void`
- `getStatus(): HellfireStatus` (`'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'SECTOR_CLEAR' | 'GAME_OVER'`)

#### HUD State Snapshot (`HellfireHudSnapshot`)
Emitted on every state change and every `60ms` during active play so React re-renders stay cheap:
- Identity/Stage: `status`, `mode`, `worldId`, `worldName`, `worldEmoji`, `worldsVisited`, `stageId`, `stageCode`, `stageTitle`, `stageIndex`, `stagesPerWorld`, `objectives`, `sectorProgressPct`
- Cosmetics: `skinId`, `helmetEquipped`
- Telemetry: `score`, `distanceM`, `speedKmh`, `combo`, `shields`, `maxShields`, `infernoPct`, `overdriveActive`, `penanceReady`
- Run Stats: `flipsTotal`, `smashesTotal`, `ringsTotal`, `grazesTotal`, `bossesDefeated`, `bestScore`, `isNewBest`, `starsEarned`
- Boss/Meta: `bossActive`, `bossName`, `bossHp`, `bossMaxHp`, `dailyNumber`, `dailyDate`, `calloutText`, `challengeTarget`, `challengeBeaten`

---

## 4. OOP Stage Generator & Enemy Architecture

### Reusable Stage Generator (`src/lib/stage-generator/`)
Designed for cross-game reuse via **Template Method + Strategy Pattern**:
1. Register declarative `WorldProfile<TWorldId, TEncounterKind>` definitions (base distance, base speed multiplier, boss config, title vocabulary, base encounter weights).
2. `DifficultyCurve` scales distance (`+14%/stage`), speed (`+5%/stage`), and spawn gap compression (`-4.8%/stage`, floored at `0.72`) smoothly across worlds, stages, and endless laps.
3. Plug in `IStageModifier` strategies (`addModifier(...)`) to transform generated blueprints (e.g., escalating enemy density or widening boss-stage obstacle spacing).
4. Call `generateStage(worldId, stageIndex, options)` to get a deterministic `StageBlueprint`, and `pickWeightedEncounter(blueprint, rng)` during runtime spawning.
5. Track live goals with `StageObjectiveTracker.recordDelta(metricKey, delta)`.

### Stage Length & Pacing Specification
- Base speed: `445 px/s × stage.speedMultiplier` (scaling up to `~660 px/s` with distance & boosts).
- Distance conversion: `deltaM = dx * 0.045` (`~20–27 m/s`).
- Base world distances: `1,480m` – `1,860m` (growing `+14%` per stage index), yielding **~62–85 seconds per stage**.

### Polymorphic Enemies (`src/arcade-suite/game/hellfireEnemies.ts`)
All enemies extend `BaseEnemyEntity` (implementing `onUpdateAI(ctx)` and `render(ctx, groundY)`) and are instantiated via `HellfireEnemyFactory.create({ id, archetype, x, aggression, altitude })`:
- **`RivalBikerEnemy` (`rival_biker`)**: Armored demon chopper charging head-on; pops a fiery wheelie speed burst within `330px` of hero (`260 pts`, `+18` Inferno).
- **`LeaperDemonEnemy` (`leaper_demon`)**: Crouches with a `0.24s` `!` telegraph within `410px`, then launches a parabolic leap aimed at the hero's altitude (`280 pts`, `+20` Inferno, `"AIR INTERCEPT!"` banner when whipped mid-air).
- **`ChaserRiderEnemy` (`chaser_rider`)**: Spectral hover-bike that rhythmically hops across lanes (`290 pts`, `+19` Inferno).
- **`WraithHoverEnemy` (`wraith`)**: Sine-wave aerial phantom weaving through jump trajectories (`220 pts`, `+16` Inferno).

---

## 5. Custom Sprite Pipeline (`hellfireSprites.ts`)

1. **Singleton Preload**: `getHellfireSpriteBank()` lazily loads both WebP assets once per session and caches processed offscreen `<canvas>` instances.
2. **Border Artifact Removal**: Hard-clears an outer `4–8px` margin on all 4 edges (`borderTrim`) before BFS flooding from the inner perimeter + upper-sky seeds, preventing light screenshot borders from rotating into visible lines.
3. **Floor & Sky Matte Removal**: Softly clips the bike's diagonal road reflection line (`floorY(nx)`), runs 4-connected BFS over dark sky pixels (protecting dark interior jacket/engine pixels enclosed by the bright flame rim), and applies a 5px luminance-weighted alpha feather.
4. **3/4 Perspective Rotating Wheels**:
   - Levels the bike canvas (`-0.165 rad`) onto `260×220` (`BIKE_SPRITE_METRICS`).
   - Extracts the front spoked rim into a `96×96` normalized circular texture (`extractRotatingWheelCanvas`), tinted per skin (`classic`, `vengeance`, `reaper`, `overlord`).
   - Each frame, `HellfireRiderEngine` scales the wheel texture back into the 3/4 oval (`rimRx`, `rimRy`), rotates it by `this.wheelAngle` (`+= dx / 22`), clips the rear wheel above the twin exhaust pipes, and animates 10 fiery tread lugs around both outer tires.
5. **Helmet Composite**: Aligns the matte-cutout Green Skull Helmet (`180×180`) at `BIKE_SPRITE_METRICS.riderHead` (`nx: 0.335, ny: 0.275`) with a dynamic additive emerald flame streamer when `helmetEquipped` is `true`.

---

## 6. Controls, Viewport & Performance Budgets

### Input Mapping
| Action | Desktop Keyboard | Pointer / Touch (Canvas) |
| :--- | :--- | :--- |
| Jump / Hold Backflip | `ArrowUp`, `W` | Press & hold left 48% of canvas (`relX < 0.48`) |
| Fast Dive (mid-air) | `ArrowDown`, `S` | — |
| Hellfire Chain Whip / Grapple | `Space`, `ArrowRight`, `D`, `X` | Tap right 52% of canvas (`relX >= 0.48`) |
| Penance Overdrive (at 100%) | `E`, `ShiftLeft`, `ShiftRight` | Floating bottom-center button (visible only when ready) |
| Pause / Resume | `P`, `Escape` | Top HUD Pause button (auto-pauses on `visibilitychange`) |
| Quick Restart | `R` | Modal / Pause buttons |
| Audio Mute Toggle | `M` | Top HUD Mute button |

### Viewport & Layout Contract
- Root wrapper uses `h-[100dvh] w-full overflow-hidden flex flex-col`.
- Slim top `<header>` (`<= 56px` height) + full-bleed edge-to-edge `<main className="relative flex-1 min-h-0 w-full">` with no outer frame or bottom control bar.
- Ground plane sits at `groundY = Math.round(height * 0.8)` and hero anchor at `bikeX = clamp(105, 240, width * 0.21)`.

### Performance & Safety Budgets
- **Particle Cap**: Hard-capped at `MAX_PARTICLES = 56` for locked 60fps mobile GPU headroom.
- **Canvas DPR**: Capped at `2.0`.
- **Delta-Time Clamping**: `rawDt = clamp(0.001, 0.05)` prevents physics tunneling on tab switches.
- **No Blocking Browser Dialogs**: Never calls `window.alert`, `window.confirm`, or `window.open`; clipboard share falls back safely inside sandboxed iframes.

---

## 7. Persistence Schema & Cloud Adapter Points

Stored in `window.localStorage` under key `gpad_hellfire_rider_stats_v2` (with automatic fallback migration from `gpad_hellfire_rider_stats_v1`):

```ts
export interface HellfireSavedStats {
  bestScore: number;
  bestDistanceM: number;
  totalFlips: number;
  totalSmashes: number;
  bossesDefeated: number;
  selectedSkin: 'classic' | 'vengeance' | 'reaper' | 'overlord';
  helmetEquipped: boolean;
  worldStars: Partial<Record<HellfireWorldId, number>>;
  stageStars: Record<string, number>;       // e.g. { "highway-1": 3, "highway-2": 2 }
  dailyBestScores: Record<string, number>;  // e.g. { "2026-12-14": 6420 }
}
```

### Integrating Cloud Persistence / Leaderboards
To persist scores to a host backend (e.g., Firestore, Postgres, REST API):
1. Replace or wrap `loadHellfireStats()` and `saveHellfireStats()` in `src/arcade-suite/game/hellfireEngine.ts`.
2. Hook into the `onHudUpdate` callback in `HellfireRiderArena.tsx` when `hud.status` transitions to `'SECTOR_CLEAR'` or `'GAME_OVER'` to submit `{ mode, stageId, score, distanceM, starsEarned, dailyDate }`.

---

## 8. Host Platform Integration Checklist

1. **Copy Required Files**: Bring in the 6 core Hellfire modules, `src/lib/stage-generator/*`, `prng.ts`, `audio.ts` (or map `soundEngine` calls), `luminous-primitives`, and the two `.webp` files in `public/assets/aistudio/`.
2. **Load Fonts**: Include Google Fonts `Bricolage Grotesque` (display), `Plus Jakarta Sans` (body), and `DM Mono` (tabular HUD metrics) in the host HTML `<head>` (or configure equivalent fallbacks).
3. **Mount Route & Deep Links**: Render `<HellfireRiderArena onBack={...} initialMode={...} initialChallengeTarget={...} />` inside a full-viewport container (`h-[100dvh] w-full`) and parse `?game=hellfire&challenge=&mode=`.
4. **Verify Static Asset Paths**: Ensure `/assets/aistudio/hellfire-bike-optimized_39633e2e.webp` and `/assets/aistudio/hellfire-helmet-optimized_86ea9034.webp` are served with `200 OK` from the host's static public directory (or update `HELLFIRE_BIKE_ART_URL` / `HELLFIRE_HELMET_ART_URL` in `hellfireSprites.ts`).
5. **Verify Audio Unlock**: Confirm `soundEngine.unlock()` is invoked inside user click/tap handlers (already wired on Start, Skin, Helmet, and Stage Advance buttons).
6. **Typecheck & Build**: Run `tsc --noEmit` and production build (`npm run build`).
