# 04 — GridLock Game Specification

## Product definition

GridLock is a compact daily path-logic puzzle. The player traces one continuous orthogonal path across a square board, starts at checkpoint 1, visits numbered checkpoints in order, never revisits a cell and fills every playable cell exactly once before reaching the final checkpoint.

This uses a familiar numbered-path puzzle concept but has original CrickIQ rules presentation, UI and implementation. Do not reproduce LinkedIn Zip branding, assets, copy or puzzle data.

## Rules

- Board is a 5 × 5 grid for the first release.
- Every cell is playable in v1; the schema supports blocked cells for future difficulty.
- The path starts at the cell marked 1.
- The player moves only up, down, left or right.
- A cell can appear at most once in the path.
- Numbered checkpoints must be visited in ascending order.
- The path must visit all playable cells exactly once.
- The final cell must be the final checkpoint.
- Diagonal moves, teleports, revisits and out-of-bounds cells are invalid.
- Undo removes the most recent step. Reset restores the initial path.

## Challenge model

Public challenge fields:

- game ID and challenge date.
- board size.
- start cell and end cell.
- ordered checkpoint cell indexes.
- blocked cell indexes (empty in v1).
- schema version and difficulty.

Cell indexes are row-major: `index = row * size + column`. Public config contains no private answer or precomputed solution path. The server validates the submitted route against the rules.

The initial daily generator uses a deterministic, date-seeded dihedral transform of a valid serpentine Hamiltonian route and varies the number/positions of interior checkpoints. This gives daily variation without risking an unsolvable generated board. The construction route itself is never returned. Generator output must be covered by tests for all eight board symmetries and representative dates.

## Completion and score

The server derives elapsed seconds from `started_at` and its own clock. Client duration and client score are ignored.

Initial scoring:

```text
score = max(100, 1000 - min(900, elapsedSeconds * 2))
```

All valid solutions use the same number of visited cells in v1. Rank by:

1. Score descending.
2. Server-measured duration ascending.
3. Server completion timestamp ascending.

Do not include client-supplied mistake counts in ranked scoring. If move/mistake penalties are introduced, the Worker must record and validate those actions server-side first.

## UX

- Board centered and sized to fit mobile viewport.
- Numbered checkpoints visually distinct from ordinary cells.
- Current path visible with high-contrast connector/cell states.
- Current next checkpoint clearly indicated.
- Tap or drag to extend path; tapping an earlier path cell may backtrack to that point.
- Undo and reset controls.
- Progress indicator (visited / playable cells).
- Accessible status updates and keyboard arrows.
- Completion state shows score, time, daily rank and share action.
- Refresh restores the active session and local path draft; server validates completion again.

## Failure handling

- Challenge unavailable: show retry and Games lobby link.
- Session creation unavailable: disable ranked play and explain why; never pretend a score will sync.
- Invalid path: return field-level validation errors; keep the player's draft.
- Duplicate completion: return stored canonical result.
- Expired/previous-day session: reject new completion and direct player to results/history when implemented.
