---
name: gamepad-ulg-adapter
description: Disciplined protocol and step-by-step agent workflow for adapting and whitelabeling logic puzzle games from docs/games-for-integration/ulg-main into GAMEPAD.win (packages/game-engine, workers/api, apps/web) without breaking existing games.
---

# GAMEPAD ULG Adapter Protocol

This skill governs the adaptation of logic puzzle games from the untouched upstream reference `docs/games-for-integration/ulg-main` into the GAMEPAD.win monorepo architecture (`packages/game-engine`, `workers/api`, `apps/web`).

---

## 1. Golden Invariants

1. **Upstream Source Preservation:**
   * `docs/games-for-integration/ulg-main/` **MUST REMAIN 100% UNTOUCHED**. Never edit, rename, or delete files inside this directory.
2. **Approved Whitelabel Names & URLs:**
   * `src/games/sumbroke/` &rarr; **Merge Rush** (`/puzzles/merge-rush`) &mdash; *Priority #1*
   * `src/games/zap/` &rarr; **Circuit Run** (`/puzzles/circuit-run`) &mdash; *Priority #2*
   * `src/games/kings/` &rarr; **Crowns** (`/puzzles/crowns`) &mdash; *Priority #3*
   * `src/games/tangle/` &rarr; **DuoGrid** (`/puzzles/duogrid`) &mdash; *Priority #4*
   * `src/games/swatches/` &rarr; **Tile Patch** (`/puzzles/tile-patch`) &mdash; *Priority #5*
   * `src/games/sixdoku/` &rarr; **Mini Sudoku** (`/puzzles/mini-sudoku`) &mdash; *Priority #6*
3. **Canonical URL Invariant:**
   * All logic puzzles must resolve under `https://gamepad.win/puzzles/<game-slug>` and `https://play.gamepad.win/puzzles/<game-slug>`.
4. **Zero Platform Regression:**
   * Existing games (`GridLock`, `Target Six`, `Word Ladder`, `Daily Flip`, `Number Steps`, `Bhaabi`, etc.) must not experience broken imports, altered contracts, or failing test suites.
5. **Pastel Styling & Audio Invariants:**
   * Retain the default pastel palette (`--gpad-pastel-*`).
   * Rename and integrate the Web Audio synthesized sound kit (`gamepad-sfx`).

---

## 2. Adaptation Workflow (5 Disciplined Steps)

### Step 1: Pure Logic Engine Extraction (`packages/game-engine`)
Create `packages/game-engine/src/games/<whitelabel-id>/`:
* `types.ts`: Define game puzzle definition, move payload, cell state, and levels (`easy`, `medium`, `hard`).
* `rules.ts`: Port move application, solve check, and problem detector (`check()`).
* `generator.ts`: Port Mulberry32 deterministic generator with uniqueness check.
* `solver.ts`: Port backtracking/BFS solver verifying unique solution.
* `scoring.ts`: Calculate score from elapsed time, move count, and hint penalties.
* `share.ts`: Format WhatsApp / clipboard spoiler-free emoji share grid.
* `adapter.ts`: Implement `IGameAdapter` conforming to `GameAdapter Contract v1`.

### Step 2: Engine Verification Suite
Create `packages/game-engine/tests/<whitelabel-id>.test.ts`:
* Verify deterministic generation: identical seed yields identical board.
* Verify solution validity: solver output satisfies all game rules.
* Verify hint progression: applying successive hints reaches solved state.
* Verify problem detection: valid player paths produce no false-alarm flags.
* Run `pnpm vitest run packages/game-engine/tests/<whitelabel-id>.test.ts` to confirm 100% pass rate.

### Step 3: Platform Registry Mount
1. Register adapter in `packages/game-engine/src/registry.ts`.
2. Register in `packages/game-engine/src/categories/puzzle/puzzle-engine.ts`.
3. Verify monorepo typecheck: `pnpm typecheck` (`tsc -b --force`).

### Step 4: Serverless Daily API & Practice Quotas (`workers/api`)
1. Mount endpoints in `workers/api/src/games.ts`:
   * Daily challenge factory with UTC date seed (`YYYY-MM-DD`).
   * Practice challenge generator: `GET /api/games/<whitelabel-id>/generate?difficulty=easy|medium|hard`.
   * Result submission & validation: `POST /api/games/<whitelabel-id>/sessions`.
2. Add `<whitelabel-id>` to `getPlatformDailyGameIds()` in `workers/api/src/registry.ts`.
3. Author D1 seed migration if registering a new entry in the `games` table.

### Step 5: Responsive PWA Arena (`apps/web`)
1. Create `apps/web/<whitelabel-id>.html`:
   * Mount `<gamepad-focus-shell>`.
   * Configure Top-Left floating exit `#btn-exit-table` wired to `#exit-confirm-modal`.
   * Configure Top-Right utility pills (Sound, Settings, Stats).
   * Include the pastel theme tokens from `docs/platform-revamp/ulg-integration/03-design-and-audio-tokens.md`.
2. Create `apps/web/src/games/<whitelabel-id>.ts`:
   * Hydrate player session via `session-store.js`.
   * Enforce practice play authorization (3 free/day &rarr; 5 credits/play via `/api/wallet/authorize-play`).
   * Wire synthesized Web Audio (`gamepad-sfx`).
   * Manage local storage run restoration (`gamepad_saved_<whitelabel-id>`).
3. Update routing:
   * Add entry point in `apps/web/vite.config.ts`.
   * Add canonical route `/puzzles/<whitelabel-id>` in `apps/web/src/worker.ts`.
   * Add entry in `apps/web/puzzles.html`, `apps/web/src/games/lobby.ts`, and `apps/web/public/sitemap.xml`.

---

## 3. Mandatory Quality Gates

Before declaring an adapted game complete:
1. `pnpm test` &rarr; 100% pass rate across all test files.
2. `pnpm typecheck` &rarr; `tsc -b --force` with 0 errors across the entire monorepo.
3. `pnpm build` &rarr; Static PWA build succeeds cleanly with zero bundle errors.
4. Browser verification &rarr; Verify daily puzzle load, gesture interaction, pastel styling, and victory modal in an active browser session.
