# 01 — ULG Engine Architecture Deep Dive

> **Authority Document:** [docs/platform-revamp/ulg-integration/README.md](README.md)  
> **Source Reference:** `docs/games-for-integration/ulg-main/src/`

---

## 1. Engine Core Characteristics

The ULG puzzle engine is designed for zero-backend, client-side or worker-side deterministic puzzle creation. Its primary distinguishing components are:

1. **Mulberry32 32-bit PRNG (`core/rng.ts`)**:
   * Accepts an unsigned 32-bit integer seed (`seed >>> 0`).
   * Produces identical random sequences across all JavaScript runtimes (V8, JavaScriptCore, Workerd/Cloudflare Workers).
   * Generates deterministic base-36 puzzle challenge codes (e.g. `000ABC1`).
2. **Strict Uniqueness Verification**:
   * Every game generator is paired with an exact solver (backtracking, exact-cover, or Hamiltonian path search).
   * A generated puzzle candidate is only accepted if `countSolutions(board) === 1`.
   * Candidates with 0 solutions (impossible) or 2+ solutions (ambiguous) are rejected and regenerated with an escalated seed offset.
3. **Dual Problem Detection Model (`check`)**:
   * **Rule Broken (`kind: "rule"`):** Flags active violations (e.g. two crowns in the same row/region, or three identical symbols in a row).
   * **Stuck / Dead End (`kind: "stuck"`):** Flags states where no rule is violated yet, but the puzzle has reached an unfinishable dead end (e.g. a path in Circuit Run that has closed off access to remaining empty cells, or a board in Merge Rush with 0 legal merges left).
   * **Invariant:** `check()` never uses or peeks at the solution. Deductions remain the player's responsibility.
4. **Reversible Step-by-Step Hint Engine (`hint`)**:
   * Validates player history.
   * If the player made an invalid deduction or reached a dead end, `hint()` automatically identifies the branch point, rewinds history to the last known valid state, and highlights the next logical move.

---

## 2. Game-by-Game Engine Mechanics

### 2.1 Merge Rush (Original: `sumbroke`)
* **State Representation:** Array of integers representing cells:
  * `0`: Empty cell.
  * `n > 0`: Plain positive integer.
  * `-w`: Wildcard adding `+w` (`1 <= w <= 99`).
  * `-(100+w)`: Wildcard multiplying `×w`.
* **Generator Algorithm:**
  1. Starts with a single target number (e.g. 128, 256, 512).
  2. Works backwards ("un-merges") by splitting tiles into matching pairs or wildcard combinations across adjacent cells until the board is completely filled.
  3. Guarantees solvability by construction.
  4. Runs a forward solver to ensure initial moves include strategic branch points rather than trivial single-path merges.
* **Levels:**
  * Easy: 3×3 grid, 0–1 wildcards.
  * Medium: 4×4 grid, 1–2 wildcards.
  * Hard: 5×5 grid, 2–3 wildcards.

### 2.2 Circuit Run (Original: `zap`)
* **State Representation:** Sequence of cell indices forming the current drawn path.
* **Generator Algorithm:**
  1. Generates a random Hamiltonian path covering all $R \times C$ cells using a "backbite" move generator starting from a snake path.
  2. Adds directional checkpoints (1..K) along the path.
  3. Inserts walls between adjacent cells that are not connected in the true path, pruning competing paths.
  4. Solves with depth-first path search: ensures exactly 1 valid path exists from 1 to K through all cells.
* **Levels:**
  * Easy: 6×6, 8 checkpoints, 0 walls.
  * Medium: 7×7, 7 checkpoints, 6 walls.
  * Hard: 8×8, 6 checkpoints, 12 walls.

### 2.3 Crowns (Original: `kings`)
* **State Representation:** Cell array: `0 = empty`, `1 = marked X`, `2 = crown`.
* **Generator Algorithm:**
  1. Backtracking placement of $N$ non-touching crowns on an $N \times N$ grid (no row, column, or diagonal adjacencies).
  2. Spreads colored regions outward from each crown using randomized BFS frontier expansion with uneven weights to create realistic organic boundaries.
  3. Runs exact solver to verify only 1 placement of $N$ crowns fits all regions.
* **Levels:**
  * Easy: 7×7 grid.
  * Medium: 8×8 grid.
  * Hard: 9×9 grid.

### 2.4 DuoGrid (Original: `tangle`)
* **State Representation:** 6×6 array of values: `0 = open`, `1 = Sun`, `2 = Moon`.
* **Constraints:**
  1. Exactly 3 Suns and 3 Moons per row and column.
  2. No 3 consecutive matching symbols horizontally or vertically.
  3. Sign pairs between adjacent cells: `=` (must be equal) and `×` (must be opposite).
* **Generator Algorithm:**
  1. Generates a valid full 6×6 solution board.
  2. Places `=` and `×` signs matching adjacent cells.
  3. Removes givens one by one while checking that the remaining clues preserve unique solvability.
* **Levels:** Easy (extra givens), Medium (standard), Hard (minimal givens).

### 2.5 Tile Patch (Original: `swatches`)
* **State Representation:** Array of active rectangles `Rect { r0, c0, r1, c1 }`.
* **Generator Algorithm:**
  1. Partitions the grid into non-overlapping rectangles of size $\ge 2$.
  2. Places a clue in each rectangle: shape badge (square, wide, tall, or cross) and area size.
  3. Runs exact-cover DLX/backtracking algorithm to ensure exactly one rectangle tiling satisfies all clues.
  4. Selectively drops number clues or converts specific shape clues to wildcards while uniqueness holds.

### 2.6 Mini Sudoku (Original: `sixdoku`)
* **State Representation:** 36 cells with values 1–6 and 6-bit note masks for pencil marks.
* **Generator Algorithm:**
  1. Backtracking generation of full 6×6 grid (2×3 sub-blocks).
  2. Randomly clears cells, verifying uniqueness with candidate elimination.
* **Levels:** Easy (16 givens), Medium (12 givens), Hard (minimal givens, typically 8–10).

---

## 3. Worker-Safe & Cloudflare Edge Invariants

All algorithms are 100% pure TypeScript:
* Zero `window`, `document`, or DOM references in `engine.ts`.
* Zero external NPM math packages.
* Execution budget per puzzle generation: $< 15\text{ms}$ on standard CPU; $< 25\text{ms}$ on Cloudflare Workers edge isolate.
* Safe to run in browser Web Workers, Cloudflare Workers API, or Miniflare Vitest test environments.
