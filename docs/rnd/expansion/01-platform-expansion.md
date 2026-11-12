# 01 — Platform Expansion

## Product positioning

CrickIQ is the umbrella product, not a cricket-only codebase and not a generic arcade portal. Cricket remains the acquisition identity; Daily Games creates a second recurring-use reason to visit.

The home experience should make the two pillars obvious without burying the flagship cricket challenge:

- **Today's Wicket** remains the primary cricket action.
- **Daily Games** is a first-class navigation destination.
- The Games lobby lists only games whose registry status is active.
- Each game has its own route, rules, state, result and leaderboard.
- Player identity, language, profile and account linking remain shared.

## Information architecture

| Route | Purpose |
|---|---|
| `/` | CrickIQ home and Today's Wicket |
| `/play.html` | Cricket daily puzzle |
| `/games.html` | Games lobby and game discovery |
| `/gridlock.html` | GridLock daily puzzle |
| `/ranks.html` | Cricket competition rankings (existing) |
| `/stats.html` | Shared player profile; later split cricket and games stats |
| `/duels.html` | Existing cricket friend duels |

Do not rename or repurpose existing cricket routes. New game routes must be explicit multi-page Vite inputs and must work on direct navigation and refresh.

## Games lobby

The lobby is a catalogue view, not a separate product. Each card is driven by registry metadata:

- Name, short description, icon/cover treatment and difficulty.
- Active/coming-soon state.
- Daily challenge availability.
- Player's status today: not started, in progress or completed.
- Primary CTA that opens the game's own route.

Do not hardcode game cards in multiple places. The registry is the single source of truth for game metadata. The API may filter registry entries using persisted enable/disable state.

## Shared platform behavior

All games reuse:

- Existing anonymous player ID and optional Google account linking.
- Existing PWA shell, typography, color tokens and responsive conventions.
- Shared session and result persistence patterns.
- Shared first-party event ingestion, with game-specific dimensions.
- Shared player profile and account continuity.
- Shared daily challenge date policy (UTC by default).
- Common leaderboard response shape and pagination rules.

Game-specific data must remain namespaced by `game_id`; never overload cricket's `puzzles`, `daily_results` or `puzzle_attempts` tables.

## User journey

1. Player opens CrickIQ and sees the cricket challenge plus a clear Games entry.
2. Player opens Games and selects GridLock.
3. The client fetches today's public challenge definition and starts/resumes the player's daily session.
4. The player solves the board.
5. The client submits the proposed solution; the Worker independently validates it.
6. The server computes duration and score, persists the terminal result once, and returns the canonical result.
7. The player sees their score, time, streak/record context and daily leaderboard.
8. Player shares a spoiler-free result link or scorecard.

## Retention principles

- A new shared challenge is released daily at 00:00 UTC for the first release.
- One ranked attempt per player, per game, per UTC date.
- Allow undo/reset before completion, but don't create multiple ranked sessions.
- Streaks must be tracked per game initially; an optional platform-wide visit streak can be introduced only with a clear product definition. Do not silently merge cricket wins and logic-game completions into one streak.
- A game should be useful in a short session and understandable without an account.
- Leaderboards must distinguish game and challenge date.

## UX constraints

- Mobile-first; board must fit common 320–430px viewports without horizontal scrolling.
- Touch, mouse and keyboard interaction must be supported where practical.
- Visible instructions before the first move; no tutorial wall.
- Clear undo/reset affordances and an accessible status announcement.
- Reduced-motion support and adequate contrast.
- Completed state must be recoverable after refresh or account linking.
