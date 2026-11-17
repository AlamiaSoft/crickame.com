# Game Design Specification: Target Six & Word Ladder Duel

Status: DRAFT. Written without repository access. Items marked **[VERIFY]** must be checked against
`contracts.ts`, `registry.ts`, `runtime.ts`, `lifecycle.ts` and the existing games before a branch is cut.

Both games are for the **main GAMEPAD experience** (not `/kids`). Both are deterministic from a seed, so the
daily challenge, friend challenge and server-side score validation use one mechanism: replay the command log.

---
## 1. Target Six

**ID / slug:** `target-six` · **Difficulties:** easy / medium / hard · **Session:** ~4 min

### Rules
- Six positive-integer tiles and a target (101–999). Pick two tiles and an operator (+ − × ÷); both are replaced by the result.
- Subtraction must stay positive; division must be exact. All values stay positive integers.
- Reaching the target ends the game. The player may also submit their closest value.
- Undo and reset are free. The best distance ever reached is kept.

### Generation and difficulty
- Seeded RNG picks 0–3 large numbers (25/50/75/100) and the rest small (1–10).
- An exhaustive solver computes the minimum operations for every reachable value. The target is drawn from values with a solution.
- Difficulty is measured: **easy ≤3 steps, medium 4, hard 5** (`parSteps`). If no target of the requested tier exists after 40 attempts, a puzzle is still returned and tagged with its true tier (never discarded).

### Scoring (max 1250)
| Outcome | Score |
|---|---|
| Exact | 1000 + max(0, 250 − 50 × stepsOverPar) |
| Not exact, submitted | max(0, 800 − 80 × distance) |
| Unfinished | 0 |

`stepsOverPar` counts only steps in the dependency chain of the final tile, so dead-end experiments are not punished.
Stars: 3 = exact at par, 2 = exact over par, 1 = within 10, else 0.

### Share card (spoiler-free)
`🎯 Target Six · Daily 2026-11-17` / `HARD · ✅ Exact in 5 (par 5) ⛳` / `➕✖️➖➗➕`

### Commands / state
Commands: `combine{a,b,op}`, `undo`, `reset`, `submit`. State: tiles, step log, best value/distance, status.

### UI requirements (to build in the repo's framework)
- Six large tiles, operator row, target banner, step history list with undo.
- Touch: tap tile → tap operator → tap tile. Mouse: same, plus drag tile onto tile. Keyboard: Tab/Arrows to move between tiles, Enter/Space to select, `+ - * /` to choose the operator, `Backspace`/`Ctrl+Z` undo.
- Accessibility: tiles are buttons with labels ("Tile 75, selected"); an `aria-live` region announces results and invalid-move reasons; colour never the sole signal; respect `prefers-reduced-motion`; hit targets ≥44px.
- Layouts: portrait mobile (tiles 3×2), tablet/desktop (tiles in a row beside the history panel).

---
## 2. Word Ladder Duel

**ID / slug:** `word-ladder-duel` · **Word length:** 3/4/5 · **Difficulties:** easy / medium / hard · **Session:** ~3 min

### Rules
- Start at one word; each step changes exactly one letter and must be a dictionary word. Words cannot be reused in a ladder.
- Reach the target word. Par is the BFS shortest path, so par is exact and cannot be beaten.
- Undo and reset are allowed and counted (used only as a duel tie-break).

### Generation and difficulty
- Dictionary is **injected** (`buildWordGraph(words)`); the game ships none. Pairs come from the largest connected component for the chosen length, so every puzzle is solvable.
- Difficulty is measured by par: **easy 2–4, medium 5–6, hard 7+**. A dictionary lacking the requested tier yields the closest pair, tagged with its true tier.

### Scoring (max 1000)
`max(100, 1000 − 125 × extraSteps)` when solved, else 0. Stars: 3 = par, 2 = par+1, 1 = solved.
Duel result: higher score wins; tie → fewer undos; otherwise draw.

### Share card (spoiler-free by default)
`🪜 Word Ladder Duel · Daily 2026-11-17` / `⛳ Par 4 · 4 steps` / `🟩🟩🟨🟩` (🟩 closer, 🟨 sideways, 🟥 further).
Words are revealed only for private duels (`revealWords`).

### Commands / state
Commands: `step{word}`, `undo`, `reset`. State: path, undos, status.

### UI requirements
- Ladder column showing the path, start and target pinned, current word with per-letter input.
- Touch: on-screen keyboard or tap a letter to edit it. Mouse/keyboard: type the next word, Enter to submit, Backspace/`Ctrl+Z` undo.
- Accessibility: input has a visible label and error text linked via `aria-describedby`; changed letter is announced; error codes map to friendly text (`not-a-word`, `not-one-letter`, `already-used`, `wrong-length`).

---
## 3. Platform integration map **[VERIFY all rows]**
| Concern | Approach |
|---|---|
| Adapter | `targetSixAdapter` / `createWordLadderAdapter(graph)` conform to `GameAdapterShim`. Replace the shim with the real `GameAdapter` in `src/shared/shim.ts` and re-map the two `adapter.ts` files. |
| Manifest | `TARGET_SIX_MANIFEST` / `WORD_LADDER_MANIFEST`. No audience field is assumed; fields beyond the verified schema must be dropped or mapped. |
| Registry | Register both adapters in `registry.ts` following existing entries. |
| Daily / challenge | `dailySeed(gameId, isoDate)`; the platform supplies the date. Friend challenge = share the seed. |
| Scores / PBs / streaks / achievements | Not implemented here. `computeScore` returns data for the existing services. Any missing service is a gap to report. |
| Server validation | `validateCompletion(config, commands)` replays the log from the seed. |
| Dictionary (Word Ladder) | **Platform gap:** needs a curated, licence-cleared, family-friendly word list per length. None is bundled. |

## 4. Known limitations
- UI components are not included: the frontend framework and design tokens are unverified.
- Browser verification, screenshots, repo build and PR are not done.
- Target Six generation takes ~0.1–0.5 s per puzzle (exhaustive solver); precompute dailies or generate server-side.
- Word Ladder tests use a 3-letter fixture only; tiers beyond easy need a real dictionary to exercise.
