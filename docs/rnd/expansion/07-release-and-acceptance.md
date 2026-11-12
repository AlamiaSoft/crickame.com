# 07 — Release Plan and Acceptance Gates

## Release slices

### Slice A — Foundation
- Generic contracts, registry and pure runtime added without breaking cricket helpers.
- Game D1 migration and registry seed.
- API discovery, challenge, session, completion and leaderboard routes.
- Unit and D1 integration tests.

### Slice B — GridLock
- Deterministic daily challenge generator.
- Adapter rule validation and scoring.
- Mobile-first games lobby and GridLock route.
- Session recovery, completion result and share flow.
- Keyboard/touch interactions and accessible status.

### Slice C — Operations
- Admin catalogue enable/disable.
- Per-game owner analytics and funnel.
- E2E tests and production verification.
- Activate GridLock only after acceptance.

## Release blockers

- Existing cricket routes, account linking, daily puzzle, duels and admin console regress.
- Client can submit an arbitrary score or completion time.
- Duplicate submissions can award duplicate scores.
- A player can complete another player's session.
- Challenge generation is non-deterministic for the same date or yields an unsolvable board.
- A future challenge is exposed.
- Direct route refresh returns 404.
- Board overflows mobile viewport or cannot be operated without a pointer.
- Admin analytics reports fabricated metrics as real values.
- CI build, typecheck or tests fail.

## Test matrix

| Area | Required checks |
|---|---|
| Generic engine | duplicate registration, invalid manifests, immutable transitions, completed-session command rejection |
| GridLock | all 4 transforms, every generated challenge valid, adjacency, repeat, checkpoint order, blocked/out-of-bounds, full coverage |
| API | missing player, missing DB, unknown/disabled game, session owner mismatch, duplicate start, duplicate completion, invalid path |
| D1 | migration applies, foreign keys, uniqueness, indexes, batch behavior |
| Frontend | loading/error/empty/active/completed, refresh restore, keyboard, touch, share |
| Responsive | 320px, 375px, 430px, tablet and desktop |
| Regression | existing cricket gameplay, duels, Google link, stats, admin, PWA install |
| Security | no client-authoritative score/time, bounded payloads, no future challenge, prepared statements |
| CI | frozen-lockfile install, Vitest, typecheck, lint, all app builds |

## Production checklist

- [ ] CI green on dedicated branch and draft PR.
- [ ] Local/staging migration verified.
- [ ] Worker deployment uses existing D1 binding and no new paid service.
- [ ] Live challenge GET succeeds.
- [ ] Anonymous session start succeeds.
- [ ] Valid path completion returns server-calculated result.
- [ ] Invalid path is rejected.
- [ ] Repeated completion returns the same result.
- [ ] Daily leaderboard includes completed result.
- [ ] In-progress state survives reload and a second device using the same player identity.
- [ ] Per-game streak increments once on completion and does not double-increment on retries.
- [ ] Admin can disable the game.
- [ ] Admin analytics counts actual D1 rows only.
- [ ] PWA direct navigation and refresh work.
- [ ] Existing cricket experience passes regression suite.

Do not merge or enable the game in production until all release blockers are cleared.
