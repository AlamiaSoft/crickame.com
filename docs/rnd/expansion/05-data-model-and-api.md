# 05 — Data Model, API and Security

## D1 tables

### games

Stores operational metadata, not executable code.

- `id` primary key; stable code identifier.
- `slug` unique route identifier.
- `name`, `description`, `version`, `contract_version`.
- `status`: draft, active, disabled.
- `mode`, `display_order`, timestamps.

### game_sessions

One ranked session per player/game/UTC challenge date.

- `id` primary key.
- `game_id` FK to games.
- `player_id` FK to players.
- `challenge_date` canonical UTC date.
- `status`: active, completed, abandoned.
- `started_at`, `completed_at`.
- `state_json` and monotonically increasing `revision` for resumable, validated progress.
- `duration_seconds`, `score`, `result_json`.
- unique constraint on `(game_id, player_id, challenge_date)`.

### game_player_stats

Per-game player totals and streaks, updated by D1 triggers on session creation and the one-way active → completed transition. Tracks current/max streak, last completed UTC date and started/completed session totals.

### game_events

Append-only operational event stream:

- event ID, game ID, session ID, player ID.
- event name and bounded JSON payload.
- server timestamp.
- unique index for one canonical completion event per session.

Add game-specific tables only where a normalized relationship or query pattern requires them. Do not store a leaderboard as client-authored rows.

## API

All player endpoints use the existing `X-Player-ID` anonymous-first identity header. This preserves CrickIQ's current identity model but is not cryptographic proof of identity: anonymous IDs are client-held and can be spoofed by a determined attacker. Do not attach cash prizes or sensitive entitlements to anonymous-only leaderboard positions. For prize-bearing competition, require a signed server-issued player credential or a verified linked account.

### `GET /api/games`

Returns active manifests and daily availability metadata. Must not expose draft/disabled games publicly.

### `GET /api/games/:slug/daily`

Returns today's public challenge. The Worker chooses date using UTC server time. Future challenge dates cannot be requested by changing client clocks or query parameters.

### `POST /api/games/:slug/sessions`

Creates or resumes the unique daily session for the player. Returns session ID, status, server start timestamp and any persisted result.

### `GET /api/games/sessions/:sessionId`

Returns the caller's own persisted session state, revision and canonical result. Player ownership is mandatory.

### `PUT /api/games/sessions/:sessionId/state`

Persists an incomplete state after adapter `validateProgress`. Requires the expected revision; stale writes receive 409 with the current server revision/state. State JSON is size-bounded and session ownership is enforced.

### `POST /api/games/sessions/:sessionId/complete`

Accepts only the game's proposed terminal state. The Worker resolves the session owner and canonical challenge config, rejects sessions after the UTC challenge date expires, validates the state using the adapter, derives elapsed time, computes score and conditionally marks the session completed.

A completed session returns its stored result on retries. A different player cannot complete or inspect another player's session.

### `GET /api/games/:slug/stats`

Returns the caller's per-game streak and session totals. Stats are updated atomically by the session-completion trigger.

### `GET /api/games/:slug/leaderboard?date=YYYY-MM-DD`

Returns ranked completed sessions for that game/date. Validate date syntax and restrict historical window/page size.

## Security requirements

- Never accept score, rank, completion timestamp, duration or player ID from the request body as authoritative.
- Require a non-empty player ID; validate length and allowed characters before database use.
- Validate session ownership on every read/write.
- Limit request body size and array lengths before expensive work.
- Rate-limit session creation and completion endpoints at the edge.
- Use D1 constraints plus conditional updates for race-safe idempotency.
- Never expose future challenge payloads.
- Keep adapter allow-list in code; never dynamically import a module path from DB/user input.
- Keep admin game management behind the existing admin authentication middleware.
- Avoid logging PII; use internal player IDs and bounded event metadata.
- Use prepared statements exclusively.

## Idempotency and concurrency

A unique daily session constraint prevents multiple ranked attempts. Completion uses:

```sql
UPDATE game_sessions
SET status = 'completed', ...
WHERE id = ? AND player_id = ? AND status = 'active';
```

If no row changes, reload the row. If already completed, return the stored result. Otherwise return a conflict. Insert the completion event in the same D1 batch/transaction where supported and protect it with a unique constraint.

## Compatibility

Persist `game_version` and `challenge_schema_version` per session. Historical results must remain readable after an adapter update. Breaking changes require a new adapter version and migration/compatibility plan.
