# Game Specification: Number Steps

## Player promise
Reach the exact target number from a starting number in as few arithmetic steps as possible using allowed addition and subtraction operations.

## Audience and session
- Audience: General puzzle and logic enthusiasts, kids 7+ learning arithmetic planning.
- Target session length: 2 to 4 minutes per puzzle.
- Supported mode(s): `daily` (fixed calendar date seed) and `practice` (on-demand difficulty selection).

## Core loop
1. Player inspects their `startNumber`, `targetNumber`, allowed step sizes (e.g. $+2, -2, +5, -5$), and maximum allowed moves (`maxMoves`).
2. Player taps step operation chips to add or subtract from their current value.
3. With each step, the running total updates in real-time, distance to target is displayed, and the move history is recorded.
4. Player can `undo` their last step or `reset` the entire sequence to return to the starting number.
5. The round ends when either:
   - The player reaches the exact target number (automatic win transition or manual submit).
   - The player exhausts `maxMoves` without reaching the target (terminal loss / closest approach).
   - The player voluntarily submits early (scored by closest proximity reached).

## Rules
- **Starting State**: `currentNumber = startNumber`, `moveHistory = []`, `remainingMoves = maxMoves`, `status = 'playing'`.
- **Legal Moves**:
  - `step`: Apply one operator (`+` or `-`) with an allowed step value (e.g., `value: 3`).
  - Next number must stay within bounded range $[0, 999]$. Exceeding bounds is rejected with `'Out of range [0, 999]'`.
  - Number of moves must not exceed `maxMoves`. Attempting a step with 0 moves left is rejected.
  - `undo`: Pops the most recent move from `moveHistory`, restoring the prior `currentNumber`. Rejected if `moveHistory` is empty.
  - `reset`: Restores `currentNumber = startNumber`, resets `moveHistory = []`.
  - `submit`: Finalizes the session. If `currentNumber === targetNumber`, result is a full win. If not, player receives credit for their closest approach.
- **Terminal Conditions**:
  - Reaching `targetNumber`: sets `status = 'finished'`, `outcome = 'won'`.
  - Reaching `maxMoves` without target: sets `status = 'finished'`, `outcome = 'lost'`.
  - Explicit submit: sets `status = 'finished'`.

## Difficulty and configuration
- **Easy**:
  - Range: Small target distance (10 to 30 away from start).
  - Step sizes: 3 allowed sizes (e.g., `[1, 3, 5]`).
  - Par moves: 3 to 5 moves.
  - Max moves allowed: $\text{par} + 4$.
- **Medium**:
  - Range: Medium target distance (30 to 80 away from start).
  - Step sizes: 4 allowed sizes (e.g., `[2, 3, 7, 11]`).
  - Par moves: 5 to 7 moves.
  - Max moves allowed: $\text{par} + 3$.
- **Hard**:
  - Range: Large target distance (60 to 150 away from start).
  - Step sizes: 4 non-trivial coprime/mixed step sizes (e.g., `[4, 7, 13, 19]`).
  - Par moves: 6 to 9 moves.
  - Max moves allowed: $\text{par} + 2$.

## Challenge generation and content
- **Generated or curated**: Deterministically generated using seeded pseudo-random number generator (FNV-1a hash + Mulberry32 PRNG).
- **Seed inputs and reproducibility**:
  - Daily challenge: `seed = "number-steps-daily-YYYY-MM-DD"`.
  - Practice challenge: `seed = "number-steps-practice-<uuid>"`.
- **Solvability/uniqueness requirements**:
  - Solvability is verified mathematically before emitting via Breadth-First Search (BFS) shortest path solver (`findShortestPath`).
  - Par is strictly defined as the minimal step count found by BFS.
  - Puzzles without solutions within the difficulty's par ceiling are discarded and regenerated until a verified solvable puzzle is produced.
- **Public challenge projection (`toPublicChallenge`)**:
  - Projects `startNumber`, `targetNumber`, `allowedStepSizes`, `maxMoves`, `parMoves`, `difficulty`, `id`.
  - Strips out `solutionSteps` (the BFS shortest path) to prevent client-side inspection / inspection tamper.
- **Private/server-only data**:
  - `solutionSteps`: cached on the server or validator for replay audit, never sent in initial state to untrusted clients.

## Scoring
Deterministic, integer score $[0, 1000]$:
- Base score: $1{,}000$ points for reaching exact target at par moves.
- Under-par bonus: $+50$ points for each move under par (capped at $1{,}000$).
- Over-par penalty: $-100$ points for each move over par.
- Distance penalty: If target is not reached, score is calculated from the closest number reached:
  $$\text{score} = \max\left(0, 500 - (\text{minDistance} \times 25) - (\text{movesUsed} \times 10)\right)$$
- Star rating:
  - 3 Stars: Exact target reached at or under par moves.
  - 2 Stars: Exact target reached within allowed moves (over par).
  - 1 Star: Target missed, but closest approach was within 10 units.
  - 0 Stars: Target missed and closest approach $> 10$ units.

## Accessibility and UX
- High-contrast, dark-mode styling consistent with GAMEPAD design standards.
- Clear step buttons with large touch targets ($> 48\text{px}$).
- Audible / visual feedback when reaching intermediate numbers or target.
- Full keyboard and ARIA support (`aria-live="polite"` status announcements).
- Monospace figures for numerical clarity.

## Edge cases and abuse cases
- Moving beyond upper/lower limits ($< 0$ or $> 999$): rejected.
- Repeated rapid clicks after reaching terminal state: rejected cleanly.
- Tampered move history: validator checks replay step-by-step from `startNumber`. Any calculation discrepancy or invalid step size fails replay validation.
