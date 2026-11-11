# ADR-002: Server-Side Guess Validation & Anti-Cheat Puzzle Schema

## Status
**Accepted**

## Context
In client-side puzzle games (like the original Wordle clone implementations), the entire solution is often delivered in JavaScript bundles or JSON network payloads. Any user with DevTools or a simple browser extension can inspect the payload, extract the daily answer, achieve an instant 1/6 score, and post inflated scores to leaderboards or social networks, ruining social competition.

## Decision
1. **Server-Side Validation**:
   - The client never receives `correct_answer`, `accepted_variants`, or unrevealed future hints in `GET /api/puzzles/daily`.
   - The player submits each guess to `POST /api/puzzles/:id/attempts`.
   - The Cloudflare Worker validates the guess against normalized answer variants and returns a boolean result, remaining attempts count, and only the next progressive hint.
   - The full answer and trivia explanation are returned only after the puzzle is terminal (solved or 6 failed attempts).
2. **Database Integrity Protection**:
   - Scores are submitted exclusively by the server upon resolving the game. The client cannot forge a `daily_results` record directly.
   - A unique constraint on `(puzzle_id, player_id)` in `daily_results` prevents replaying a finished puzzle for extra points.

## Consequences
- **Positive**: Total immunity to client-side payload inspection. Uncompromised leaderboard integrity.
- **Trade-offs**: Requires active network connectivity for guess submission (though the frontend retains local optimistic attempt history for smooth offline-to-online recovery).
