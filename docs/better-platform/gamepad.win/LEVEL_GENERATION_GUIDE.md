# gamepad.win — Level Generation & Script Developer Guide

This guide documents the deterministic level generators, solvability invariants, schemas, and reusable multi-year CLI script for `gamepad.win`. Dev agents extending existing games, tuning difficulty curves, or adding new games should follow these exact contracts so Daily seeds, 1v1 Duels, Endless runs, and offline pack exports stay 100% deterministic.

---

## 1. Architecture & Key Files

| File | Purpose |
|------|---------|
| `src/game/prng.ts` | FNV-1a `hashString`, `mulberry32` PRNG, UTC date helpers (`getTodayUTCDateString`, `getDailyNumber`), and `createPlanetGenerator` for Orbit Snap. |
| `src/game/levelGenerator.ts` | Core procedural generators for **Flip & Stick** (`generateFlipLevel`), **Pocket Golf** (`generateGolfLevel`), and cross-game year-round packs (`generateDayLevelPack`, `generateYearLevelPack`). |
| `src/game/signalGenerator.ts` | Deterministic 6×6 laser-routing puzzle generator (`generateSignalBoard`) and live beam tracer (`traceSignalBoard`). |
| `src/game/sliceEngine.ts` | Half-plane polygon slicer and 18 procedural convex/compound shape builders (`makeRegularPolygon`, `makeConvexHull`, `createObjectCatalog`). |
| `src/game/golfUgc.ts` | User-generated Pocket Golf course schema (`GolfUgcCourse`), Base64URL serializer (`?golf_ugc=...`), and local course library (`gamepad_win_golf_ugc_v1`). |
| `scripts/generate-year-levels.ts` | Reusable CLI script that exercises `generateYearLevelPack()` to generate, benchmark, and optionally export 365+ days of levels across all 8 games. |

---

## 2. Reusable Multi-Game CLI Script (`scripts/generate-year-levels.ts`)

Run the generator directly with `tsx` (zero build step required):

```bash
# Generate and verify 365 days × 5 stages across all 8 games (14,600 total stages)
npx tsx scripts/generate-year-levels.ts

# Customize day count, stages per day, start year, and JSON output path
npx tsx scripts/generate-year-levels.ts --days 365 --stages 5 --year 2026 --out /tmp/year-levels-2026.json

# Generate a 2-year bundle (730 days)
npx tsx scripts/generate-year-levels.ts --days 730 --stages 6 --year 2026 --out ./dist/year-pack.json
```

### Supported CLI Flags
| Flag | Default | Description |
|------|---------|-------------|
| `--days` | `365` | Number of consecutive UTC days to generate starting Jan 1 of `--year`. |
| `--stages` | `5` | Stages/holes/boards generated per game per day. |
| `--year` | `2026` | Calendar start year passed to `getDateStringFromDayOffset(year, dayOffset)`. |
| `--out` | *(empty)* | Optional path to write the full `YearDayLevelPack[]` JSON bundle. Parent directories are created automatically. |

---

## 3. Deterministic Seeding Contract

All Daily seeds and cross-game generators MUST derive seeds exclusively from `hashString` + `mulberry32` (never `Math.random()` inside a generator):

```ts
// Daily seed format used identically by engines and scripts:
const seed = getDailyGameSeed(dateStr, gameId);
// -> hashString(`gamepad-win:${dateStr}:${gameId}`)
```

Per-stage sub-seeds mix the run seed with the stage index using 32-bit unsigned multiplication:
- **Flip & Stick**: `(seed ^ Math.imul(stageIndex + 11, 2654435761)) >>> 0`
- **Pocket Golf**: `(seed ^ Math.imul(holeIndex + 37, 2246822519)) >>> 0`
- **Generic Stage Specs**: `(seed ^ Math.imul(stageIndex + 17, 2654435761)) >>> 0`

**Rule for Dev Agents**: Never change the seed mixing constants or `gamepad-win:${dateStr}:${game}` string format for released games, or historical Daily / 1v1 Duel share links will diverge.

---

## 4. Per-Game Level Schemas & Solvability Invariants

### A. Flip & Stick (`generateFlipLevel(seed, stageIndex)`)
- **Corridor Bounds**: Fixed vertical corridor `topY = 74`, `bottomY = 506` (`midY = 290`).
- **Biomes**: `'neon_loft' | 'cyber_lab' | 'magma_foundry' | 'mint_station'`.
- **Scaling**:
  - `difficulty = Math.min(1, (stageIndex - 1) / 14)`
  - `speed = Math.round(270 + difficulty * 215)` px/s
  - `length = Math.round(1950 + Math.min(1900, (stageIndex - 1) * 185))` px
- **Obstacle Kinds (`FlipObstacle`)**:
  - `'spike'`: Static floor/ceiling spikes (`stageIndex >= 1`)
  - `'saw'`: Mid-corridor drone (`stageIndex >= 2`, patrols vertically on `stageIndex >= 4` while keeping floor/ceiling lanes clear)
  - `'vacuum'`: Patrolling robot vacuum along floor or ceiling (`stageIndex >= 3`)
  - `'laser'`: Pulsing vertical beam with `pulsePeriod` / `pulseOffset` telegraph (`stageIndex >= 4`)
  - `'boost'`: Safe-lane speed pad (`18%` chance behind clear lane)
- **Solvability Invariant**:
  - `minGap = Math.max(155, Math.round(speed * 0.46))` guarantees the runner always has sufficient horizontal reaction window to flip across the `432px` corridor before reaching the next obstacle.
  - `safeSide` tracks the clear rail (`'floor' | 'ceiling'`), and `FlipCoin` trails guide players into the safe lane.

### B. Pocket Golf (`generateGolfLevel(seed, holeIndex)`)
- **Logical Viewport & Course Bounds**: Canvas logical space is `420×640`; default playable bounds are `{ x: 24, y: 84, w: 372, h: 492 }` (`DEFAULT_GOLF_BOUNDS` in `src/game/golfUgc.ts`).
- **Biomes**: `'midnight_links' | 'neon_putting' | 'solar_dunes' | 'glacier_park'`.
- **Course Elements**:
  - `walls: GolfWall[]` (static rectangles or moving patrol gates with `axis`, `moveRange`, `moveSpeed`, `movePhase`)
  - `rails: GolfRail[]` (angled segment deflectors with `bounciness`)
  - `bumpers: GolfBumper[]` (circular pinball bumpers with `r` and `boost` multiplier)
  - `zones: GolfZone[]` (`'sand'` high-friction trap or `'boost'` directional accelerator pad)
  - `portals: GolfPortal[]` (linked bidirectional A ↔ B warp rings)
- **6 Archetypes (`(holeIndex + attempt) % 6`)**:
  - `0`: Split center island + bumper side lane
  - `1`: Staggered S-chicane baffles + sand trap
  - `2`: Pinball bumper garden + boost strip
  - `3`: Angled bank-shot pocket cup
  - `4`: Warp portal shortcut across central divider
  - `5`: Moving patrol gate + bunker hazard
- **Solvability Invariant (`isHoleReachable`)**:
  - Runs up to `24` candidate attempts. Each candidate checks:
    1. Neither `tee` nor `cup` is within `34–36px` of any rail segment.
    2. Forward physics simulation (`dt = 1/60s`, `190` steps) across `48` radial launch angles × `2` velocities (`780` & `1040` px/s) reaches `cup.r + 2`, OR a clear direct line exists via `!segmentHitsRect(...)`.
    3. If all 24 attempts fail validation, returns a guaranteed solvable bank-shot fallback hole.

### C. Signal Zero (`generateSignalBoard(seed, stageNumber)`)
- **Grid**: `6×6` board (`size = 6`) with `emitter`, `receiver`, `mirror` (`/` or `\`), `splitter` (`—` or `|`), `elbow` (4 rotations), `wall`, and `empty` tiles.
- **Solvability Invariant**: Constructs a solved beam-routing graph forward from emitter(s) to receiver(s), locks fixed structural tiles, scrambles rotatable optics, and validates that `traceSignalBoard(board).solved === false` on start while guaranteeing a solution within `parMoves`.

### D. Slice & Balance (`src/game/sliceEngine.ts`)
- **18 Shape Archetypes (`SLICE_CATALOG_COUNT = 18`)**: Combines regular polygons (`makeRegularPolygon`), randomized convex hulls (`makeConvexHull`), and multi-part compound foods/objects (e.g., dual-layer cakes, bento trays, donuts, hourglasses, crystals) jittered by the run's `mulberry32` PRNG.
- **Slicing Invariant**: Every cut evaluates exact signed-area clipping (`clipConvexByHalfPlane`) across all `SubPoly` parts of a piece so percentage/gram readouts are mathematically exact regardless of rotation or wobble.

### E. Cross-Game Stage Specs (`generateStageSpecForGame`)
- Produces `{ game, stageIndex, seed, difficulty, biomeIndex, modifier }` for all 8 games using per-game modifier pools (`MODIFIERS[game]`) so Orbit Snap, Tiny Horde, Stack & Crush, Snack Drop, and Slice & Balance can also be batched and inspected through `generateYearLevelPack`.

---

## 5. Pocket Golf UGC (`src/game/golfUgc.ts`)

User-created Pocket Golf courses reuse the exact `GolfLevel` structure and run inside `PocketGolfEngine.startCustomHole(level, options)`:
- **Serialization Limits** (kept compact so share URLs work cleanly in chat/WhatsApp):
  - Max `14` walls, `10` angled rails, `10` bumpers, `8` zones (`sand` / `boost`), `3` portal pairs.
  - Encoded into `?golf_ugc=<base64url>` via `encodeGolfUgcParam` / `decodeGolfUgcFromUrl`.
- **Mandatory Verification Gate**:
  - Creators must pass `Test & Verify` (sink the ball within `par + 2` strokes in `verifyMode`) before `Copy Share Link` unlocks. Any subsequent geometry, biome, or par edit clears `verified` until re-verified.

---

## 6. How Dev Agents Should Add New Content or Games

1. **Adding a New Pocket Golf Archetype or Flip Obstacle**:
   - Extend `GolfLevel` / `FlipLevel` types in `src/game/levelGenerator.ts` with optional fields so existing serialized/UGC payloads remain backward-compatible.
   - Update `isHoleReachable()` (for Golf) or `minGap` checks (for Flip) before exporting.
   - Run `npx tsx scripts/generate-year-levels.ts --days 365` to confirm 0 runtime errors and fast execution across 1,825+ generated stages.
2. **Adding a New Game to the Generator Suite**:
   - Write a pure deterministic `generate<Game>Level(seed: number, stageIndex: number)` function using `mulberry32` and add it to `YearDayLevelPack` and `generateDayLevelPack()` in `src/game/levelGenerator.ts`.
   - Add its modifier pool to `MODIFIERS[game]` and update console summary counters in `scripts/generate-year-levels.ts`.
3. **Verifying After Generator Edits**:
   - Run `npx tsx scripts/generate-year-levels.ts --days 365 --stages 5` to benchmark generation speed and validate all stages.
   - Run TypeScript compilation and linting (`npm run build` / `npm run lint`).
