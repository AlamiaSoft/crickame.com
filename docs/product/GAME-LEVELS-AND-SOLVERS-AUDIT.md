# Game Levels, Seed-Time Hints & Zero-Runtime-Solver Audit

**Date:** 2026-12-19  
**Branch:** `feat/arcade-wave-3-games`  
**Status:** Enforced (AGENTS.md Rule 9)

---

## 1. Zero-Runtime-Solver Architecture (Mandatory Invariant)

Heavy search algorithms (BFS, A\*, DFS backtracking, GF(2) solvers) **MUST NEVER** execute inside browser render loops, pointer handlers, move handlers, or level-load paths.

| Phase | Allowed? | Examples |
| --- | --- | --- |
| Offline seeding / build-time generation | YES | `generateVerifiedOrbitlinkCircuit`, `generateVerifiedGridlockIsoLevel`, `levels-data.ts` |
| Daily Cloudflare Cron (`0 0 * * *`) | YES | `workers/api/src/stage-seeding.ts` (`runScheduledStageReplenishment`) |
| Admin seeding endpoint (`POST /api/admin/stages/seed`) | YES | Generates, verifies solvability, and bakes `solution` + `par` into D1 |
| Vitest verification suites | YES | `orbitlink.test.ts`, `gridlock-iso.test.ts` |
| Browser runtime (`apps/web/src/games/*`) | **NO** | Must read pre-baked `solutionRots` / `solution[]` in O(N²) or O(solLen × blocks) |

### What Was Fixed

1. **OrbitLink (`packages/game-engine/src/games/orbitlink/index.ts`, `apps/web/src/games/orbitlink.ts`)**
   - **Root cause of lag/freezes:** `rotateCell()` called synchronous `findOrbitlinkNextHint(..., 40000)` **twice per tap** with deep grid clones, plus ~30–40 `ctx.shadowBlur` passes per frame.
   - **Fix:** Every circuit now ships with baked `solutionRots: number[][]`. Runtime hints and optimal-distance feedback use O(N²) `getOrbitlinkBakedHint()` / `getOrbitlinkBakedDistance()` (< 0.05ms even on 5×5 boards). Per-frame `ctx.shadowBlur` replaced with double-stroke additive glow passes.
   - **Built-in expansion:** `4 → 20` verified circuits (`id: 1..4` handcrafted + `id: 5..20` deterministically generated `3×3`, `4×4`, `5×5`).
   - **UI:** Replaced 20 wrapping buttons with compact `Daily` + `<select id="circuitSelect">` inside HUD v2 `i` bar.

2. **GridLock Isometric 3D (`packages/game-engine/src/games/gridlock-iso/*`, `apps/web/src/games/gridlock.ts`, `apps/web/src/games/gridlock-hit-test.ts`)**
   - **Root cause of lag:** `loadLevel`, `executeMove` (twice), and `#hintBtn` ran synchronous `solveGridlockIsoBFS(..., 60000)` inside the browser.
   - **Fix:** Added `getGridlockIsoBakedHint(lvl, blocks, history)` (strict zero-solver). On-path states return exact next move + distance; off-path states return the reverse of the last move (`isUndo: true`) to guide the player back.
   - **Root cause of mobile tap-offset bug:** `hitTestBlock()` tested only two flat Z-slices (`0.75 * blockH`, `0.25 * blockH`), used a mismatched depth-sort key (`visR + h + visC + w` vs renderer's center sort), and `getPointerPos()` did not normalize CSS `rect.width/height` to logical canvas coordinates.
   - **Fix:** Extracted shared `gridlock-hit-test.ts` with vertex-identical `getIsoBlockFaces()` (`top`, `left`, `right` quads), shared `sortBlocksBackToFront()`, exact reverse-painter `hitTestIsoBlocks()`, and `normalizeCanvasPointer()`. Covered by `apps/web/tests/gridlock-hit-test.test.ts`.
   - **Built-in expansion:** `5 → 20` verified levels (`id: 1..5` handcrafted + `id: 6..20` pre-generated into `levels-data.ts` for **0ms module import** across `4×4`, `5×5`, and `6×6`).
   - **UI:** Replaced 20 level pills with compact `Daily` + `<select id="levelSelect">`.

3. **BrickIt (`packages/game-engine/src/games/brickit/levels.ts`)**
   - Expanded `LEVEL_PATTERNS` from `5 → 15` distinct handcrafted stages (`BRICKIT_TOTAL_LEVELS = 15`), added safe modulo wrap-around for endless loops, and exported `generateBrickItStagePayload()` for D1 seeding.

4. **Galaxy Invaders (`packages/game-engine/src/games/galaxy-invaders/waves.ts`)**
   - Kept `campaignWaves = 5`, expanded `WAVE_TEMPLATES` from `4 → 12` distinct formations, added 3 escalating Dreadnought boss tiers (`Sector 5 Dreadnought`, `Nebula Carrier Mk.II`, `Omega Dreadnought Mk.III`), and exported `generateGalaxyInvadersWavePayload()` for D1 seeding.

---

## 2. Automated & Scheduled Stage Seeding Pipeline

- **Migration:** `database/migrations/0034_game_stages_seed_pipeline.sql`
  - `game_stages` (`UNIQUE(game_id, mode, stage_number)`, `payload_json`, `solution_json`, `par`, `difficulty`, `status`, `source`)
  - `stage_seed_runs` (audit log for `manual`, `cron`, and `bootstrap` runs)
- **Service:** `workers/api/src/stage-seeding.ts`
  - Seedable game IDs: `orbitlink`, `gridlock`, `brickit`, `galaxy-invaders`
  - Uses atomic `db.batch(...)` writes with `INSERT OR IGNORE` idempotency (in-memory fallback when `DB` binding is absent)
- **Endpoints (`workers/api/src/index.ts`):**
  - `GET /api/games/:gameId/stages?mode=practice|daily&date=YYYY-MM-DD&limit=50` — Public read returning active pre-verified stages + baked `solution`
  - `GET /api/admin/stages?gameId=...&mode=...&status=active|archived|all&limit=50` — Admin-guarded list + recent `stage_seed_runs`
  - `POST /api/admin/stages/seed` — Admin-guarded batch seed (`{ gameId, mode?, count, startDate?, seedBase?, triggeredBy? }`, `count` 1–30)
  - `PATCH /api/admin/stages/:id/archive` — Admin-guarded soft archive
- **Daily Cloudflare Cron (`0 0 * * *` in `workers/api/wrangler.toml`):**
  - Exported `scheduled(event, env, ctx)` handler runs `replenishAdminQueue` + `runScheduledStageReplenishment` to maintain a rolling **14-day buffer** of verified, solution-baked Daily stages for `orbitlink` and `gridlock`. Strictly idempotent on re-run.

---

## 3. Platform-Wide Game Stage & Solver Inventory

| Category | Game ID(s) | Stage / Content Source | Count | Runtime Solver? | Status |
| --- | --- | --- | --- | --- | --- |
| Puzzles (Upgraded) | `orbitlink` | Built-in + D1 `game_stages` | 20 circuits + 14-day Daily buffer | **NO** (baked `solutionRots`) | Done |
| Puzzles (Upgraded) | `gridlock` | Built-in (`levels-data.ts`) + D1 `game_stages` | 20 levels + 14-day Daily buffer | **NO** (baked `solution[]` + Undo) | Done |
| Arcade (Upgraded) | `brickit` | Built-in + D1 `game_stages` | 15 stages + procedural overflow | NO | Done |
| Arcade (Upgraded) | `galaxy-invaders` | Built-in + D1 `game_stages` | 12 wave templates + 3 boss tiers | NO | Done |
| Puzzles (Procedural / Daily) | `merge-rush`, `daily-flip`, `target-six`, `word-ladder`, `circuit-run`, `number-steps`, `floodit`, `prism-pulse`, `sweepit`, `codebreak` | Deterministic PRNG / Daily generators / curated dicts | Infinite / 100s+ | NO | Clean |
| Arcade (3D / Handcrafted + Endless) | `ramp-runner` | Handcrafted + Daily/Endless | 6 handcrafted + Daily/Endless | NO | Acceptable (candidate for future expansion) |
| Arcade (Physics / Action / Endless) | `courtyard-craft`, `domino-spark`, `cosmic-dash`, `slice-balance`, `snack-drop`, `orbit-snap`, `tiny-horde`, `stack-crush`, `flip-stick`, `pocket-golf`, `ricochet-shot`, `thumb-duel`, `hellfire-rider`, `prism-break`, `stack-snap`, `cat-jump`, `ricochet-heist`, `solo-pocket`, `ring-out`, `pac-quest`, `aqua-arcade`, `eight-ball-legend` | Procedural waves / endless / physics levels | Procedural / Endless / Multi-stage | NO | Clean |
| Wave 3 Arcade | `rhythm-wrecking-ball`, `element-sling`, `ricochet-vault`, `orbit-cannon` | Procedural / level arrays | Multi-stage + Endless | NO | Clean |
| Board & Card | `classic-ludo`, `carrom-strike`, `turbo-ludo`, `ludo-arena`, `bhabi-thulla`, `rung` | Match / room-driven | Unlimited matches | NO | Clean |
| Kids Zone (Untouched) | `kids-zone`, `flip`, `pictures`, `letters`, `rhymes`, `circuit`, `numbers`, `piano`, `bubbles` | Curated safe-play sets | Untouched | NO | Isolated |
