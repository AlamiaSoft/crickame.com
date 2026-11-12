# Next Games Roadmap

**Status:** Implementation in progress on `feat/minefield-codebreak` — not merged or deployed.  
**Platform status:** Generic games expansion and GridLock have been merged into `main` and deployed to Cloudflare (owner-confirmed, 12 November 2026).

## Objective

Add two more short-session, mobile-first games to validate the reusable game engine and increase daily return visits, sharing and cross-game engagement. Both games should reuse the existing catalogue, adapter/runtime contract, session lifecycle, persistence, analytics, admin controls, leaderboard and share infrastructure wherever the contract fits.

## Recommended additions

### 1. Minefield — daily deduction puzzle

A compact, original grid-deduction game inspired by the broad logic of minesweeper, with original presentation and rules.

- Reveal safe cells and use adjacent-number clues to infer mine locations.
- Daily seeded board shared by all players; optional randomized practice boards.
- Score based on completion, time and mistakes, with server-side validation.
- Shareable result grid and friend challenge using the exact same board.
- Difficulty tiers can vary board size and mine density.
- Strong fit for quick daily sessions and replay.

**Why this game:** It adds deduction and risk assessment, distinct from GridLock's path tracing. It is recognizable, easy to understand and naturally supports a daily puzzle and shareable result.

### 2. CodeBreak — short code-cracking challenge

A fast logic game where players infer a hidden sequence from structured clues (e.g. correct symbol in the correct position, correct symbol in the wrong position).

- Daily deterministic secret code shared by all players.
- Small number of attempts, with clear clue feedback after each guess.
- Multiple difficulty levels through code length, symbol set and repetition rules.
- Server-side answer validation and scoring; never expose the secret in client payloads.
- Shareable spoiler-free attempt pattern and friend challenge.
- Practice mode can generate fresh codes without affecting ranked results.

**Why this game:** It offers a different mental mechanic from both GridLock and Minefield, has very low asset/hosting requirements, and is suitable for short sessions and head-to-head challenges.

## Shared product rules

- One official ranked daily attempt per game/player/day; paid users do not buy extra ranked attempts.
- Unlimited or credit-funded practice can be added later; practice never affects official rankings.
- Same daily puzzle/configuration for all ranked players, generated deterministically by UTC challenge date.
- Server-authoritative validation and scoring; no client-supplied leaderboard scores.
- Result sharing must not reveal the answer or secret state.
- Reuse the shared player identity, analytics, admin catalogue and game lifecycle.
- Keep each game as an isolated adapter/module; avoid game-specific conditionals in the generic engine.
- Add tests for deterministic generation, all rules, invalid input, replay, concurrency and UTC rollover.
- Measure starts, completions, abandonment, solve time, shares, repeat play and cross-game retention.

## Suggested implementation order

1. **Minefield first:** validate a grid-based deduction mechanic and strengthen reusable grid-game patterns.
2. **CodeBreak second:** validate a non-grid, clue-driven game adapter and ensure the engine is not accidentally coupled to GridLock's board model.

Minefield and CodeBreak are being implemented together on the owner-requested dedicated review branch. Both remain `draft` in the migration until reviewed and explicitly enabled. No production deployment is part of this work.

## Acceptance criteria for each game

- New game appears in the game catalogue and can be enabled/disabled through admin controls.
- Daily challenge is deterministic and identical for all ranked players in the same UTC date.
- Practice boards/codes are fresh and do not enter official leaderboards.
- Backend validates every move/guess and calculates final score.
- Resume/reload and completed-result rendering work correctly.
- WhatsApp/share output is spoiler-free.
- Analytics and admin KPIs record views, starts, completions, abandons and shares.
- Existing Cricket IQ and GridLock flows remain regression-tested.
- Worker/D1 query and write patterns are measured; no unbounded per-move event writes.

## Scope boundary

These are candidate specifications, not implementation authorization. Confirm the two game choices and their detailed rules before implementation. The credits economy and capacity/load-testing proposal is documented separately in [Credits Economy and Capacity Planning](../features/credits-economy-and-capacity-planning.md).
