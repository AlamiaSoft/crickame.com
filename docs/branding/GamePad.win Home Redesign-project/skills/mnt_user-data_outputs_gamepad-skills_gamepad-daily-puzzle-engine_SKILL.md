---
name: gamepad-daily-puzzle-engine-legacy-archive
description: ARCHIVED / SUPERSEDED — Consolidated into skills/gamepad-game-designer/references/domain-archetypes.md. Do NOT use this archive copy.
---

> **SUPERSEDED ARCHIVE**: Consolidated into [`skills/gamepad-game-designer/references/domain-archetypes.md`](../../../../skills/gamepad-game-designer/references/domain-archetypes.md).

# Daily Puzzle Engine (Legacy Archive)

## Determinism
- Seed = UTC date as integer (YYYYMMDD) combined with the game id hash. Same puzzle for every player worldwide, resets at 00:00 UTC.
- Use a seeded PRNG (mulberry32). `Math.random()` is banned in generators.
- Puzzle numbering: `#N` = days since the game's launch date.

## Generate, then prove
1. Generate backwards from a solved state, or randomly.
2. Run a solver. Reject unsolvable or trivially solvable puzzles.
3. Record difficulty (solver step count) and store a reference solution for hint and validation.
4. Pre-generate 30 days ahead in a build step and ship as JSON, so play works offline.

## Game module interface
```js
export const game = {
  id: 'gridlogic',
  generate(seed) {},        // returns puzzle
  isValidMove(state, move) {},
  applyMove(state, move) {},
  isSolved(state) {},
  score(result) {},         // deterministic from {ms, moves, hints}
  share(result, n) {}       // spoiler-free string
};
```

## Scoring
Base 1000, minus 2 per second over par, minus 25 per hint, minus 5 per undo, floor 100. Same formula everywhere in a game so leaderboards are fair. Submit `{gameId, puzzleNo, ms, moves, hints, scoreHash}`; the server recomputes the score from the move log and rejects mismatches.

## Streaks
- A streak day = at least one daily solved (any game) that UTC day.
- One free streak freeze per week. Missing a day with a freeze keeps the streak.
- Show the local time to reset. Never reset a streak without a visible warning in the last 2 hours of the day.

## Share text
`GridLogic #342 · 1:42 · 0 hints` plus the URL. No solution hints, no spoilers.

## State persistence
Save progress to localStorage after every move (key: `gp:{gameId}:{puzzleNo}`), restore on reload, clear on next puzzle. Completed dailies cannot be replayed for score.
