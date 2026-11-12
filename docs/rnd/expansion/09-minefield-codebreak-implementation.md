# Minefield and CodeBreak — Implementation Notes

**Status:** Implemented on `feat/minefield-codebreak`; draft PR #2; not merged or deployed.  
**Activation:** Both game rows are seeded as `draft` and must be explicitly activated through admin game controls after review.

## Shared integration

Both games are allow-listed in the Worker registry and use the shared game session lifecycle. The Worker creates the UTC daily challenge, starts/resumes one player/game/date session, applies commands through the adapter, validates progress, persists revisioned state, and evaluates completion server-side. The generic command endpoint does not persist per-move analytics events.

The API now resolves each challenge through an explicit game-ID-to-generator map. The generic game engine remains independent of game-specific rules.

## Minefield

- 8×8 board, 10 mines, deterministic UTC-date seed.
- Cell 0 is always safe and opened as the initial clue.
- Reveal and flag are separate commands. A revealed cell cannot be flagged; a flagged cell must be unflagged before reveal.
- Adjacent clues are calculated in the Worker and stored in the validated state.
- Revealing a mine ends the run. Revealing every safe cell wins.
- Mine layout seed is a non-enumerable server-only property and is omitted from the public challenge response.
- Score is time-based with a small flag penalty; losses score zero and do not appear on the ranked leaderboard.

## CodeBreak

- Four-symbol sequence drawn from A–F, with repeats allowed.
- Eight guesses per daily challenge.
- Feedback reports exact-position and misplaced-symbol counts, calculated server-side with duplicate-aware matching.
- Repeated guesses and malformed sequences are rejected.
- The secret is a non-enumerable server-only property and is omitted from the public challenge response.
- A correct sequence wins; exhausting all attempts loses. Losses score zero and do not appear on the ranked leaderboard.

## Security boundaries

- Clients submit commands, not scores or clue counts.
- The Worker applies commands using canonical daily configuration and validates resulting state before persistence.
- Minefield clue maps are checked against the server's mine layout.
- CodeBreak feedback is recomputed against the server's secret before state is accepted.
- Completion is validated by the adapter and score is computed using server timestamps.
- Anonymous player IDs remain client-held identifiers, not cryptographic identity. Do not attach cash prizes or valuable entitlements to these leaderboards.

## Review and release checklist

- [ ] Run `pnpm install --frozen-lockfile`.
- [ ] Run `pnpm test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build`.
- [ ] Apply migration `0099_seed_minefield_codebreak.sql` to a disposable/staging D1 database.
- [ ] Confirm both games appear as draft and are absent from the public catalogue until enabled.
- [ ] Enable each game in staging and verify daily challenge, start/resume, commands, reload, win/loss, idempotent completion, leaderboard exclusion for losses, and share output.
- [ ] Verify 320px, 375px, 430px and desktop layouts, keyboard operation, screen-reader announcements and reduced-motion behavior.
- [ ] Confirm public daily JSON contains neither Minefield seed nor CodeBreak secret.
- [ ] Inspect D1 write volume and admin analytics.
- [ ] Activate in production only after owner approval; deploy independently after migration and staging sign-off.

## Known limitations to address before public launch

- Anonymous player IDs can be spoofed; this is inherited from the current platform identity model.
- There is no dedicated edge rate limit for command submissions in this change.
- Browser end-to-end tests and a staging D1 migration have not yet been run in this environment.
- The Minefield board uses a fixed medium configuration in v1; difficulty tiers remain a future balancing task.
