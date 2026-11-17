# 03 — Platform Integration Guide: Adding a Game

> **Audience:** Antigravity and engineers with access to the GAMEPAD repository.  
> **Boundary:** This guide covers repository-specific integration, not independent game authoring.

External developers and repo-independent agents (including Claude Free without GitHub access) must first produce a portable source package using the [GAMEPAD Game Authoring Skill](../../skills/gamepad-game-authoring/SKILL.md). The package includes pure TypeScript rules, a Contract v1 adapter, deterministic tests, a standalone preview, and an integration handoff. It must not contain GAMEPAD API routes, D1 migrations, registry wiring, or production configuration.

This guide begins after that package is delivered. The integrator must inspect the current repository and reconcile the portable contract with the actual platform source before wiring anything.

This is the required repository onboarding procedure for every new game.

## 1. Define the game before coding

Create a short game spec covering:

- Player promise and 10-second explanation.
- Game mode and daily cadence.
- Rules and legal/illegal moves.
- Puzzle/config schema and schema version.
- Completion conditions.
- Server-side validation approach.
- Scoring formula and tie-breakers.
- Share format and leaderboard dimensions.
- Accessibility, mobile input and offline behavior.
- Abuse cases and rate limits.

A game is not ready for registration until its rules can be validated deterministically on the server.

## 2. Implement an adapter

Implement `GameAdapter<TConfig, TState, TCommand>` in a game-specific module. The adapter must:

- Expose a stable manifest.
- Create a fresh initial state.
- Apply one validated command without mutating its input.
- Return explicit accepted/rejected transition information.
- Validate terminal state against the canonical challenge config.
- Calculate score from server-owned context only.
- Return actionable validation errors that do not reveal hidden answers.
- Implement optional `validateProgress` when resumable client state is persisted; validate partial state separately from terminal completion.

Do not put game-specific conditionals into `GameRegistry` or the generic runtime.

## 3. Register the adapter

Add the adapter to the Worker bootstrap registry. The registry is allow-listed in source control. Add a matching row to the `games` table through a migration/seed. The code manifest and DB row must agree on ID and slug.

The DB row controls whether the game is active. It must never provide executable module paths or arbitrary code.

## 4. Add public and session API routes

Use the shared route conventions:

- `GET /api/games` — active catalogue.
- `GET /api/games/:slug/daily` — public challenge config.
- `POST /api/games/:slug/sessions` — start/resume today's session.
- `POST /api/games/sessions/:sessionId/complete` — submit terminal state.
- `GET /api/games/:slug/leaderboard?date=YYYY-MM-DD` — daily rankings.

New endpoints must validate payload size, type, bounds and player/session ownership. Derive date, start time, completion time and score server-side. Use D1 conditional updates and unique constraints for idempotency.

## 5. Add frontend routes

- Add the game page to Vite's multi-page `build.rollupOptions.input`.
- Add the game to the Games lobby through registry metadata, not duplicated hardcoded cards.
- Use the shared player ID and analytics API.
- Persist only recoverable UI progress locally; server result remains canonical.
- Support direct route loading, refresh, empty/error/loading/completed states and mobile viewports.
- Add a clear return path to the Games lobby and CrickIQ home.

## 6. Add persistence and analytics

Use shared game tables for generic sessions and events. Add game-specific tables only when the game has domain data that cannot be represented safely in the generic session payload. Use new, versioned migrations; never repurpose cricket tables.

Required events:

- `game_viewed`
- `game_session_started`
- `game_move_submitted` (sampled or bounded; avoid logging every pointer event)
- `game_session_completed`
- `game_session_abandoned`
- `game_shared`

Events must not contain sensitive personal data or full gameplay text when unnecessary.

## 7. Required test suite

Every adapter must pass:

- Contract tests shared across all adapters.
- Deterministic unit tests for every rule and boundary.
- Invalid payload, repeated move, out-of-bounds and impossible-state tests.
- Completion validation tests.
- Score formula and tie-breaker tests.
- API integration tests with D1.
- Idempotent completion and cross-player session access tests.
- E2E tests at 320px, 375px, 430px and desktop.
- Accessibility checks for keyboard operation and screen-reader status.
- Build, typecheck, lint and migration checks.

## 8. Release procedure

1. Ship behind DB status `draft`.
2. Apply migration in staging/local D1.
3. Seed a deterministic test challenge.
4. Run adapter contract and API integration suites.
5. Verify admin metrics and error logs.
6. Set status to `active` in the production DB only after sign-off.
7. Verify live challenge, session, completion and leaderboard.
8. Monitor completion rate, errors, repeat play and D1 query volume.

## Adding CardSort later

CardSort must implement its own card model, legal move rules, terminal validator and scoring. It reuses identity, sessions, registry, API conventions, event pipeline, admin catalogue and leaderboard infrastructure. It must not require edits to GridLock or the generic runtime.
