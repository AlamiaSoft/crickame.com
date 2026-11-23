# 02 — Platform Integration Protocol

> **Authority Document:** [docs/platform-revamp/ulg-integration/README.md](README.md)  
> **Skill Reference:** `skills/gamepad-ulg-adapter/SKILL.md`

This document defines the 5-step engineering protocol for porting an individual game from `docs/games-for-integration/ulg-main` into GAMEPAD.win without breaking any existing platform capabilities.

---

## The 5-Step Integration Pipeline

```mermaid
flowchart LR
    A["Step 1: Pure Engine Porting"] --> B["Step 2: GameAdapter Contract v1"]
    B --> C["Step 3: Workers API & Registry"]
    C --> D["Step 4: PWA Arena & Focus Shell"]
    D --> E["Step 5: Routing & Verification"]
```

---

### Step 1: Pure Engine Porting (`packages/game-engine`)
1. Create a dedicated directory:
   `packages/game-engine/src/games/<game-slug>/`
   *(e.g., `merge-rush/`, `circuit-run/`, `crowns/`, `duogrid/`, `tile-patch/`, `mini-sudoku/`)*.
2. Structure internal files strictly according to GAMEPAD standards:
   * `types.ts`: Game puzzle definition, move payload, cell state, and difficulty levels.
   * `rules.ts`: Core validation, `applyMove`, `isSolved`, `check` (problem detector).
   * `generator.ts`: Seeded Mulberry32 generator producing guaranteed unique puzzles.
   * `solver.ts`: Deterministic backtracking/BFS solver verifying uniqueness.
   * `scoring.ts`: Score calculation taking into account time taken, move count, and hint penalties.
   * `share.ts`: Spoiler-free WhatsApp / clipboard share grid generator.
3. Write pure unit tests in `packages/game-engine/tests/<game-slug>.test.ts`:
   * Deterministic generation test (same seed &rarr; identical puzzle).
   * Solution validity & uniqueness test.
   * Hint progression test.
   * False-alarm problem test (valid paths never trigger error flags).

### Step 2: GameAdapter Contract v1 Wrap
Every game module must expose an adapter implementing `IGameAdapter`:

```typescript
export interface IGameAdapter<TPuzzle = unknown, TState = unknown, TMove = unknown> {
  id: string;
  name: string;
  category: "puzzle" | "card" | "kids" | "trivia";
  version: string;
  getInitialState(puzzle: TPuzzle): TState;
  validateMove(puzzle: TPuzzle, state: TState, move: TMove): ValidationResult;
  applyMove(puzzle: TPuzzle, state: TState, move: TMove): TState;
  isSolved(puzzle: TPuzzle, state: TState): boolean;
  getHint(puzzle: TPuzzle, history: TState[]): HintResult<TState>;
  checkProblem?(puzzle: TPuzzle, state: TState): ProblemResult | null;
  calculateScore(params: ScoreParams): number;
  formatShareGrid(params: ShareParams): string;
}
```

Register the adapter in:
* `packages/game-engine/src/registry.ts`
* `packages/game-engine/src/categories/puzzle/puzzle-engine.ts`

### Step 3: Workers API & D1 Integration (`workers/api`)
1. **API Router Registration (`workers/api/src/games.ts`):**
   * Register daily puzzle factory using UTC date seed (`YYYY-MM-DD`).
   * Register practice challenge generator: `GET /api/games/<game-slug>/generate?difficulty=easy|medium|hard`.
   * Register solution verification and score submission handler: `POST /api/games/<game-slug>/sessions`.
2. **Platform Registry (`workers/api/src/registry.ts`):**
   * Add the game ID to `getPlatformDailyGameIds()`.
3. **Database Migration (`database/migrations/`):**
   * If not already present in `games`, add a seed migration registering game metadata, category (`puzzle`), and title.

### Step 4: PWA Arena & GP-ADR-014 Focus Shell (`apps/web`)
1. Create entry template: `apps/web/<game-slug>.html`.
2. Mount the custom `<gamepad-focus-shell>`:
   * Floating Top-Left `#btn-exit-table` wired to `#exit-confirm-modal` (warns user of forfeited streak/run).
   * Floating Top-Right Utility pills: Mute/Audio toggle, Settings, Stats.
   * Central viewport container with `min-h-0 flex-1` to prevent vertical scroll bars on mobile landscape.
   * Victory modal with time, moves, hint count, Play Next button, and WhatsApp share button.
3. Client script: `apps/web/src/games/<game-slug>.ts`:
   * Hydrates session via `session-store.js`.
   * Integrates the synthesized audio kit (`gamepad-sfx`).
   * Manages local storage auto-save (`gamepad_saved_<game-slug>`).
   * Enforces 3 free practice plays/day via `/api/wallet/authorize-play`.

### Step 5: Routing & Verification
1. **Vite Multi-Page Build (`apps/web/vite.config.ts`):**
   * Add entry point `apps/web/<game-slug>.html`.
2. **Worker Canonical Routing (`apps/web/src/worker.ts`):**
   * Route `/puzzles/<game-slug>` directly to the compiled HTML asset.
   * Maintain 301 redirects from legacy/direct URLs (`/<game-slug>`).
3. **Hub Discovery:**
   * Register in `apps/web/puzzles.html` (Puzzles Hub).
   * Register in `apps/web/src/games/lobby.ts` and `apps/web/public/sitemap.xml`.
4. **Verification Gates:**
   * `pnpm test` (All Vitest suites pass 100%).
   * `pnpm typecheck` (Monorepo `tsc -b --force` with 0 errors).
   * `pnpm build` (Zero build failures).
   * Autonomous browser verification of live daily puzzle loading and gameplay.
