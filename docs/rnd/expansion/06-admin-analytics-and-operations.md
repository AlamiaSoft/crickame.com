# 06 — Admin, Analytics and Operations

## Admin catalogue controls

The owner/admin console should expose a Games management view with:

- Registered games, slug, version and contract version.
- Operational status: draft, active, disabled.
- Challenge generation/availability health.
- Sessions started, completed and abandoned.
- Completion rate and median solve time.
- Unique daily players and returning players by game.
- Score distribution and leaderboard volume.
- API validation failures and error rate.
- Last activity and latest successful completion.

A game can be disabled without deleting its historical sessions or results. Disabling a game blocks new public sessions and challenge discovery; existing results remain readable to the owner.

## Owner KPIs

Platform-wide:

- DAU / WAU / MAU (distinct player IDs, with identity merge caveats documented).
- New vs returning players.
- Game views → session starts → completions → shares funnel.
- D1 / D7 / D30 retention cohorts.
- Sessions per active player.
- Total sessions and unique players by game.
- Cross-pillar usage: cricket-only, games-only and both.
- Share rate and invite/referral conversion.
- Error rate and p50/p95 API latency.
- D1 row growth and query volume.

Per game:

- Daily views, starts, completions and abandons.
- Completion rate.
- Median and p90 solve time.
- Score distribution.
- Unique players and returning players.
- Leaderboard participation.
- Current and maximum per-game player streaks.
- Validation rejection rate.
- Challenge availability and generation failures.

Do not fabricate fallback values for business KPIs. Unknown or unavailable metrics should be null/labelled unavailable, not plausible-looking hardcoded percentages.

## Event taxonomy

Use a bounded allow-list:

- `game_viewed`
- `game_session_started`
- `game_move_submitted`
- `game_session_completed`
- `game_session_abandoned`
- `game_shared`
- `game_error`

Required dimensions: `game_id`, `session_id` where applicable, `challenge_date`, `player_id`, `platform`, `client_version`. Use server timestamps for canonical events. Avoid collecting raw input streams or unnecessary device fingerprints.

## Operational runbook

- Apply migration locally and to staging before code activation.
- Seed/verify the GridLock registry row.
- Confirm registry manifest and DB metadata match.
- Verify UTC date rollover and deterministic challenge generation.
- Check active session uniqueness and duplicate completion behavior.
- Monitor D1 errors, Worker exceptions, validation rejection spikes and completion funnel.
- Disable a broken game via DB status without affecting Cricket IQ.
- Keep a rollback migration only for schema changes that can be safely reversed; preserve player results.

## Admin security

All catalogue mutations and detailed player-level analytics remain behind existing admin middleware. Public endpoints return only active game manifests, public challenge config, the caller's own session and aggregate leaderboard entries.
