# Phase 06 — Engineering Playbook & Implementation Guidelines

> **Audience:** Antigravity implementation agent, reviewers, and product owner  
> **Source brief:** `docs/rnd/features/phase-06-pm-review-brief.md`  
> **Platform:** GAMEPAD.win  
> **Status:** Implementation guidance; product decisions and safety gates are called out explicitly  
> **Rule:** This document guides implementation. It does not authorize production deployment, domain/DNS changes, irreversible data migrations, or paid services.

## 1. Mission and delivery philosophy

Complete Phase 06 as an incremental, testable expansion of the existing four-game daily platform. Do not treat the five objectives as a single large rewrite. Preserve the existing game experiences and API compatibility while extending shared platform capabilities.

The product promise is anonymous-first, fast daily play across CrickIQ, GridLock, Minefield, and CodeBreak. Players should understand their progress across games without losing the individual identity of each game. Retention mechanics must be fair, explainable, and based on verified server results.

### Required delivery principles

1. **Inspect before changing.** Read repository instructions, the Phase 06 review brief, the approved GAMEPAD.win brand docs, all relevant migrations, API routes, game adapters, frontend screens, tests, and deployment configuration.
2. **Schema before UI assumptions.** Verify real table/column definitions and constraints. Never write SQL based solely on the brief's proposed schema.
3. **Server truth.** The browser may display and animate results, but it must never authoritatively determine scores, durations, wins, streaks, leaderboard rank, or achievement eligibility.
4. **One hydration contract.** Retain the consolidated `GET /api/session` contract. Extend it deliberately; do not create a waterfall of per-widget/per-game requests.
5. **Bounded cost.** Use indexed filters, aggregate queries, batched D1 statements, explicit pagination, and measured query plans. Do not solve performance with unbounded in-memory aggregation or per-player N+1 queries.
6. **Compatibility first.** Preserve existing player IDs, game IDs, challenge codes, historical results, public routes, and existing API response fields. Add new fields additively where possible.
7. **Small PRs with proof.** Each increment must have tests, build/typecheck evidence, migration notes, screenshots or visual checks, and a clear rollback story.
8. **No silent product decisions.** Implement the approved defaults in Section 3. Escalate any decision marked owner-gated instead of guessing.
9. **Do not deploy.** Prepare code and deployment instructions only. Production rollout and domain activation require separate owner authorization.

## 2. Architecture and existing code realities to preserve

The review brief describes a hybrid application:
- React application surfaces and shared components.
- Multi-page Vite HTML game arenas for CrickIQ, GridLock, Minefield, and CodeBreak.
- Cloudflare Worker API and D1 persistence.
- Shared game-engine/package code for common logic.
- Anonymous player identity sent with `X-Player-ID`, with optional Google account linking.

The inspected current Worker code confirms:
- `workers/api/src/db.ts` contains CrickIQ-specific player, daily result, streak, and challenge logic.
- `POST /api/challenges` currently accepts `puzzleId`, `score`, and `attempts` from the client, and passes those values to challenge creation. This is not acceptable as the trust model for new duel modes.
- The existing challenge API and database record are CrickIQ-shaped. Do not assume the proposed `game_id` and timing columns already exist.
- The Worker has a D1 binding and some in-memory fallback behavior for local/testing. Production-critical leaderboard/streak/challenge outcomes must not depend on process-local memory.
- Current game/session storage and existing endpoint shapes must be inspected in full before writing migrations or consolidating new session data.

**Important correction to the source brief:** “Server-authoritative anti-cheat” is a target invariant, not a statement that every current path already satisfies it. The current challenge creation/play request shape accepts client-provided scores and attempts. Phase 06 must close that trust gap for all games, and should assess the legacy CrickIQ path as part of the same security work.

## 3. Product defaults and decision register

Use the source brief's recommended defaults as the working product specification unless they conflict with data integrity, security, fairness, or an explicit owner instruction.

| Topic | Working decision |
|---|---|
| Combined four-game title | **Daily Grand Slam** while there are four active games; do not call the four-game competition Pentathlon yet |
| Combined score | Up to 700 per game plus 200 Grand Slam completion bonus; theoretical cap 3,000 |
| Country filters | Keep Global, Friends, India, Australia, England visible across all game tabs only where the cohort has meaningful supported data; do not fabricate country attributes for players |
| Duel creation | Creator completes the relevant daily game first; challenge locks that verified result |
| Duel sharing | Game-specific share copy, generated from server-confirmed game/result metadata |
| Platform daily streak | Completing at least one eligible daily game preserves/increments it |
| Grand Slam streak | Completing all four eligible daily games on the same UTC date increments it |
| Trophy room | Keep the existing six CrickIQ badges and add four platform-wide badges (10 total); do not silently delete earned achievements |
| Midnight behavior | Do not implement a 5-minute grace until the backend can safely support date-pinned sessions. Current date validation and game lifecycle behavior must be reconciled first. Default to strict UTC cutover with a clear expired state if no safe grace implementation is proven |
| Domain | Prepare environment-driven canonical-origin support and a migration plan; do not perform actual DNS, routes, redirects, OAuth or production cutover without explicit approval |
| Legacy-domain destination | Product recommendation is the GAMEPAD.win hub, not forcing all legacy traffic into the CrickIQ arena. Preserve path/query intent where feasible; identity handoff must be safe and tested |

### Score policy clarification

The brief's wording “1,000-Point Daily Platform Index” conflicts with the 700-per-game and 3,000-total cap table. Use **Daily Grand Slam Score** as the product label and document the scoring scale as four game scores (max 2,800) plus 200 bonus (max 3,000). Do not call it a 1,000-point total unless product changes the scoring formula.

The 700-per-game allocations are proposals, not automatically correct scoring formulas. Before coding, inspect each game's actual score model, duration semantics, move/guess counts, and completion rules. Define deterministic normalization formulas and version them. Never compare incomparable raw game values directly.

## 4. Shared data/API contract

### 4.1 GET /api/session

Treat `GET /api/session` as the canonical bootstrap contract for a signed-in or anonymous player. Extend it additively with clearly versioned/namespaced objects, for example:

- `platform.today`: UTC date, eligible games, completion count, daily streak and Grand Slam status.
- `platform.streaks`: current/best platform daily streak and current/best Grand Slam streak.
- `platform.summary`: safe summary values required by the shell.
- `games[]`: active game IDs/status and per-game player summary needed by the current page.
- `leaderboardSummary`: the player's own rank/score summary for default cohort/timeframe, where available.
- `duelSummary`: active and recent duel counts/cards summary, without secrets or unnecessary opponent data.
- `careerSummary`: compact per-game totals and achievement summary.

These are illustrative shapes, not permission to break the existing response contract. Inspect current `GET /api/session` types and consumers, record the existing schema, then extend with optional fields and update shared types. Do not return all leaderboard rows or a full career history in the session payload. Session hydration is for compact bootstrap data; dedicated paginated endpoints may be used for explicit drill-downs.

Avoid a thundering herd: one bootstrap request per page/app lifecycle, request deduplication, cancellation/timeout handling, and no duplicate hydration when React and legacy arena scripts coexist.

### 4.2 Server trust and identity

- Treat `X-Player-ID` as an anonymous player identifier, not proof of identity or permission.
- Validate its syntax and length; rate-limit sensitive mutations by player and network signals where practical.
- Never trust client-provided score, attempts, elapsed time, winner ID, streak, rank, country, or achievement IDs.
- Derive all result facts from authoritative D1 rows written by game-specific server handlers.
- Client-side elapsed timers can be UX aids only. The server should validate start/finish timestamps and bound impossible durations.
- Google account linking must preserve a single canonical player identity and use transactional/atomic reassignment or explicit merge rules. Do not create duplicated/contradictory career results.
- Do not expose email, Google subject, internal player identifiers beyond existing public contract, or private cohort metadata in leaderboard/duel payloads.

### 4.3 UTC invariants

- Daily game challenge date is a UTC calendar date. All streak, eligibility, Grand Slam bonus, and daily leaderboard calculations must use the server's UTC date.
- Persist/derive a canonical `challenge_date` on every eligible game session/result.
- A result must be counted once for its player, game, and challenge date.
- Never let browser timezone change daily scoring or reset.
- Weekly boundaries must be explicitly defined and tested (ISO Monday 00:00 UTC through Sunday 23:59:59.999 UTC, if consistent with current product logic).

## 5. Objective 1 — Multi-game leaderboards and Daily Grand Slam

### Product behavior

- Add an All Games default selector plus CrickIQ, GridLock, Minefield, CodeBreak.
- Preserve existing Daily / Weekly / All-Time timeframe behavior and supported cohort pills.
- In All Games, show total Daily Grand Slam Score, game completion count, bonus eligibility, and tie-break details.
- In single-game mode, show the game's existing meaningful score/metric and do not mix it with other games.
- Personal sticky rank panel should explain the player's own state, for example “2 of 4 solved today” and “Grand Slam bonus: not yet earned”.
- Avoid exposing personal ranking as a fabricated position when the user has no eligible score.

### Backend design

1. Inspect all source tables and current leaderboard queries. Record indexes, row cardinality expectations, result lifecycle, and what constitutes a valid completed/solved game.
2. Define a pure, deterministic score-normalization module in shared game-engine code. Include formula version, max score, rounding, and tie behavior.
3. Use server-side completed result rows only. Exclude abandoned, invalid, duplicate, test, draft, and ineligible sessions.
4. For every game, produce a normalized per-player/per-date result record or aggregate from authoritative source tables. Prefer a small materialized daily result table only if indexed live aggregation is not viable at expected scale; document why.
5. The Grand Slam bonus is awarded exactly once when all four distinct active game IDs have qualifying completed results for the same player and UTC date.
6. Weekly and all-time aggregate logic must define whether Grand Slam bonus contributes and must avoid double counting.
7. Tie-break ordering from the brief: total score DESC, games solved DESC, total duration ASC, earliest last-solved timestamp ASC. Add a final stable deterministic tie-break (e.g. player ID) so repeated queries return stable ordering.
8. Country filters require trusted country/cohort data with a documented source, consent/privacy review, and fallback behavior. Never infer country from a nickname or accept arbitrary client-supplied country labels.
9. Return ranked pages from an indexed query with a hard maximum page size and stable cursor/offset strategy. Do not hydrate every leaderboard row in `GET /api/session`.

### Acceptance tests

- Four distinct completed game results yield 2,800 game points plus exactly 200 bonus.
- Three results yield no Grand Slam bonus.
- Duplicate sessions/results for one game do not count twice.
- An abandoned or lost session does not count as solved.
- Result on UTC date D does not leak into D+1.
- Normalized score formula is deterministic, bounded, versioned, and independently unit-tested.
- Ties follow the exact declared ordering.
- All Games totals equal the sum of qualifying per-game scores + eligible bonus.
- Single-game views do not accidentally return mixed scores.
- Cohort filters do not show invented or unauthorized geographic attributes.
- Empty leaderboard and player-not-ranked states are explicit.

## 6. Objective 2 — Multi-game 1v1 duels

### Product behavior

- Challenge creation is initiated from the Duels screen or a game's victory state.
- The creator must have a server-verified completed result for the chosen game and challenge date before a challenge can be created.
- Share links identify a challenge code and target game route. The challenge lookup response—not the URL alone—determines the correct game and challenge metadata.
- Existing CrickIQ challenge links and records must remain compatible.
- Challenge cards show game, opponent, date, state, and outcome. Avoid leaking private player information.

### Security-critical implementation

The current API request shape takes client `score` and `attempts`. Do not extend that pattern to other games. Refactor challenge creation so the client submits only intent, e.g. `gameId` and `challengeDate`, while the Worker looks up the creator's authoritative completed result and snapshots it into the challenge.

For opponent completion, the Worker must bind the opponent's authoritative result to:
- the same game;
- the same challenge date / puzzle instance;
- the opponent player ID;
- a valid completed state;
- a result that has not already been used in another conflicting attempt, according to duel policy.

Do not accept client-supplied `opponentScore`, `opponentAttempts`, `durationSeconds`, `winnerId`, or status.

### Data model and migration

The proposed `game_id`, creator/opponent metrics are only a starting point. Inspect `challenges` schema and existing challenge code, then design fields sufficient for each game's authoritative result snapshot and formula version. Prefer a game-agnostic result snapshot (with normalized comparison fields and a compact metrics JSON only if schema conventions permit) over columns that are permanently CrickIQ-shaped.

Migration requirements:
- Additive, backward-compatible D1 migration.
- Existing rows default to `crickiq` and retain legacy puzzle/result references.
- Add required indexes for challenge code, creator, opponent, game/date and status lookup patterns.
- No destructive table recreation or historical data loss.
- Test migration against a copy/fixture of the current schema and representative existing rows.
- Include down/rollback guidance (D1 migrations may not be trivially reversible; provide a compensating migration/back-up/restore procedure).

### Game comparison rules

Use the source brief's archetypes as product direction, but define exact deterministic comparisons from actual server result schema:
- CrickIQ: higher server-calculated score, then fewer attempts, then lower verified elapsed time.
- GridLock: solved beats unsolved; then lower verified completion duration; then fewer resets/moves only if those fields are persisted and authoritative.
- Minefield: cleared beats uncleared; then lower verified duration; then fewer faults/mistakes only if persisted.
- CodeBreak: solved beats unsolved; then fewer submitted rows/attempts; then lower verified duration.

Document treatment of abandoned opponent sessions, ties, creator replay, same-player challenges, expired challenges, duplicate submissions, and challenge-date rollover. Prefer explicit terminal states over ambiguous boolean flags.

### Acceptance tests

- Client cannot fabricate or alter creator/opponent metrics.
- Creator without a completed result cannot create a result-locked duel.
- Only the intended opponent or allowed public-link participant can complete the opponent slot, according to defined product policy.
- Same player cannot play both sides to farm a result.
- Correct game arena loads from server-validated challenge metadata.
- Existing CrickIQ challenge code and URLs remain usable.
- Repeated opponent submissions are idempotent or rejected safely.
- All outcome/tie-break paths have tests for all four games.
- Rate limits and invalid/expired challenge behavior are tested.

## 7. Objective 3 — Career stats, streaks, and achievements

### Metrics model

Build the career dossier from server-authoritative result/session records. Separate:
- **Played/started:** valid game sessions started.
- **Completed:** game reached a terminal outcome.
- **Solved/cleared/won:** game-specific success condition achieved.
- **Win/completion rate:** use a documented denominator; never silently use “started” for one game and “completed” for another.
- **Best time:** only valid successful results.
- **Median time:** define percentile calculation and sample minimum; omit or display “—” when insufficient data.
- **Accuracy/flawless:** only if fault/error events are reliably persisted.
- **Current/best streak:** per-game UTC date sequence, clearly distinguish from platform streaks.

### Two-tier streak model

- **Platform Daily Streak:** increments when at least one of the four eligible daily games is successfully completed on a UTC date. A date with no successful game breaks the sequence.
- **Grand Slam Streak:** increments only when all four eligible daily games are successfully completed on the same UTC date. Missing one game breaks the sequence.
- Process each player/date once. Multiple games or repeated session submissions must not increment twice.
- Define first-day initialization and backfill behavior for players with historical results.
- A streak is a derived business metric; do not trust local storage or UI state to maintain it.
- Prefer deriving streaks from indexed daily completion facts, with cached counters only if their update is transactional/idempotent and can be recomputed.

### Trophy room

Retain the six existing Cricket-specific badges and add four platform-wide achievements. Award each badge server-side with a stable achievement ID and auditable criteria. Do not rename or revoke already earned achievements. Criteria should be reachable, explainable, and resistant to trivial farming. Badge labels/descriptions must not imply cash rewards or wagering.

Suggested four platform badges:
- **Daily Regular:** platform daily streak milestone.
- **Grand Slam Architect:** first four-game daily completion.
- **Grand Slam Streak:** multi-day consecutive Grand Slam milestone.
- **Four Corners:** meaningful completion milestones across all four game modes.

Do not ship achievements with undefined thresholds. Put thresholds in a documented config and test boundaries.

### Acceptance tests

- One eligible game per date updates platform streak exactly once.
- Four eligible games update both platform and Grand Slam streak exactly once.
- Three games update platform streak but not Grand Slam streak.
- Missing UTC date breaks the relevant streak.
- Duplicate result delivery does not change streaks or badge awards.
- Legacy cricket stats and six badge IDs remain available.
- Per-game aggregation handles zero data, one result, losses, abandoned sessions, and large history.
- Stats response does not leak data belonging to another player.

## 8. Objective 4 — Explicit game state and motion system

### State machine

Build a shared finite-state contract, but do not force all games into identical internal mechanics. Shared lifecycle states may be:
- `loading`
- `playing`
- `won`
- `lost`
- `expired`

A transition is an explicit event with a validated source state and destination. Define game-specific rules for when `lost` occurs (e.g. attempts exhausted, mine triggered, concession). Keep domain/game rules inside each adapter; keep shared lifecycle orchestration in the shared engine.

Avoid storing contradictory state in independent booleans. Derive flags such as `isWon` from the canonical state. Make terminal states immutable except for explicit reset/new-day flows.

### Midnight and grace-window decision

Do not add a five-minute grace window only in the UI. The current Worker validates challenge date and may reject commands after UTC rollover. If a grace window is desired later, it requires backend support that binds a session to its original challenge date, guarantees no new-day puzzle contamination, defines a fixed expiry timestamp, and makes replay/idempotency safe.

For this delivery, preserve strict UTC server enforcement. At rollover:
- mark the old session expired in the UI;
- stop accepting old-date commands;
- preserve the last server-confirmed state/result;
- show a clear “New Daily Drop Ready” CTA;
- let players inspect their previous result without making it count for the new day.

### Motion system

- Use CSS transitions/Web Animations API for standalone arenas when that avoids shipping a large animation library to each HTML entry point.
- Use Framer Motion only where React already uses it or where its value outweighs bundle and complexity costs. Do not add it to the whole app by default.
- Define shared timing/easing tokens and reusable small primitives (reveal, feedback shake, success reveal, button press).
- Respect `prefers-reduced-motion: reduce`; reduced mode should remove nonessential movement and preserve state feedback.
- Avoid continuous motion, excessive confetti, flashing, or motion that delays input.
- Keep gameplay responsive; animate presentation after state is committed, never delay server submission or state persistence for animation.
- Use animation end/cancel handling so interrupted transitions cannot leave the UI in an inconsistent state.
- Do not promise identical physics across CSS and Framer Motion; align visual behavior and timing, not implementation-specific spring algorithms.
- Countdown emphasis may be subtle, but do not create urgent/pressure-inducing pulsing by default.

### Acceptance tests

- State transition table and invalid transitions are unit-tested.
- Every game maps server session hydration to the correct state.
- Rollover during active play cannot submit an old-date command successfully.
- Reduced-motion mode suppresses nonessential movement.
- Interrupted/rapid interactions do not duplicate actions or strand visual states.
- Motion does not change game rules, score, or request ordering.
- Desktop and mobile visual checks cover all four arenas and key terminal states.

## 9. Objective 5 — Canonical domain readiness and cutover

This is a separate operational release, not part of the ordinary code rebrand PR.

### Pre-cutover work allowed

- Centralize canonical web/API origins in environment-driven configuration.
- Remove stale hard-coded canonical and Open Graph URLs from templates.
- Generate canonical metadata consistently from the configured public origin.
- Update sitemap/robots generation to use the configured canonical origin.
- Prepare Cloudflare routing and OAuth allowlist checklist.
- Add automated tests for origin selection, route generation, and redirect mapping.
- Document old origin inventory, rollback, cache/service worker considerations, and monitoring.
- Keep existing production origins operational until explicit cutover approval.

### Identity migration warning — do not ship naive query-string ID handoff

The brief proposes reading `crickiq_player_id` from old-origin localStorage and placing it in `?migrate_pid=<player_id>` on the new origin. This is **not a safe zero-loss guarantee**:
- Player IDs in URLs can leak through browser history, referrer headers, logs, analytics, screenshots, and copied links.
- A client-supplied ID on the new domain must not automatically be treated as an authenticated or trusted identity.
- A malicious user could attempt to claim another player's ID if the API accepts it without proof.

Preferred safe migration design:
1. On the legacy origin, call an authenticated/validated migration endpoint with the existing player ID and current browser context.
2. The server issues a short-lived, single-use, cryptographically random migration token bound to that player ID and intended new origin.
3. Redirect with the opaque token only (never the raw player ID).
4. The new origin exchanges the token server-side; the token is consumed atomically, expires quickly, and cannot be replayed.
5. New origin establishes the new local identity only after successful exchange.
6. Log migration success/failure without logging tokens or raw personal data.
7. Retain a recovery path through Google account linking and explicit user support for cases where the old origin is inaccessible.

If this secure bridge cannot be implemented and tested, do not claim zero data loss. Explain that browser-origin local storage cannot be read cross-origin and provide a controlled migration/recovery process.

### Owner-gated operations

Do not:
- attach domains or change DNS;
- create/modify Cloudflare Workers routes or Pages custom domains;
- switch API host or rewrite production API origins;
- enable redirects or change canonical production origin;
- change Google OAuth authorized origins/callbacks;
- invalidate old service-worker caches;
- deploy production;
without explicit approval and confirmation of registrar/Cloudflare readiness.

### Cutover acceptance checklist

- All old/new web/API origins inventoried.
- Domain ownership and DNS/Cloudflare account readiness verified by owner.
- Same-origin API routing tested in staging; CORS behavior and cookie/auth behavior verified.
- Migration token is one-use, short-lived, opaque, origin-bound, and replay-tested.
- Google OAuth origin and callback configuration verified.
- Service-worker scope and cache migration plan tested.
- Canonical tags, OG URLs, sitemap, robots, and share links verified on staging.
- 301/302 behavior preserves supported paths and query parameters safely.
- Rollback plan and monitoring thresholds documented.
- Production cutover only after owner approval.

## 10. Recommended implementation sequence and dependencies

Do not blindly follow the brief's serial chain if independent foundation work can be done safely. Recommended order:

### Step 0 — Discovery and contract baseline (mandatory)
- Read all repository instructions and transient handoffs.
- Inventory migration sequence, D1 schema, game session/result write paths, session payload, routes, game adapters, test suite, and deployment settings.
- Produce a short baseline report: actual schemas, existing endpoint fields, authoritative result definitions, data gaps, current tests/build.
- Resolve conflicts between the review brief and actual code before implementation.

### Step 1 — Shared lifecycle/state foundation
- Introduce explicit state model and transition tests.
- Map each game's current hydration and submission lifecycle to it.
- Add motion primitives and reduced-motion behavior.
- Avoid any scoring/streak/domain work in this PR.

### Step 2 — Career data and streak aggregation
- Define result fact contract for each game.
- Implement idempotent UTC daily completion aggregation.
- Extend session hydration additively.
- Build per-game stats and platform streaks.
- Add platform badges after achievement criteria and data coverage are verified.

### Step 3 — Daily Grand Slam scoring and leaderboards
- Lock exact per-game normalization formulas after inspecting source mechanics.
- Implement server-side aggregation and deterministic tie breaks.
- Add filters and paginated leaderboard API/UI.
- Verify free-tier query footprint with indexes/query plans and realistic fixtures.

### Step 4 — Secure multi-game duels
- Refactor trust model so metrics are derived from server data.
- Add additive schema migration, backwards compatibility, idempotency, and rate limits.
- Implement all four game adapters and game-specific comparison rules.
- Integrate victory CTAs and tailored share copy.

### Step 5 — Domain cutover readiness (no cutover)
- Implement configuration and metadata readiness only after app behavior is stable.
- Design and test safe identity migration.
- Deliver a separate operational checklist and wait for owner approval to execute production cutover.

The order of Steps 2–4 may be adjusted only if the discovery report proves a dependency; record that reasoning in the PR.

## 11. Engineering workflow and PR standards

- Use a dedicated branch per coherent increment; do not put all five objectives in one PR.
- Keep changes focused and avoid opportunistic unrelated refactors.
- Every schema change requires a numbered D1 migration, index rationale, fixture test, compatibility notes, and rollback/restore instructions.
- Update shared TypeScript types and runtime validation together.
- Validate all external API inputs; use allowlists for game IDs, cohort IDs, filters, page size, and state transitions.
- Use parameterized SQL only.
- Add request correlation IDs and structured error behavior where consistent with existing patterns; do not log secrets/tokens.
- Do not add a paid API, analytics vendor, animation SDK, or new infrastructure without approval.
- Update README/architecture/API docs when behavior contracts change.
- PR description must state: scope, invariants, schema change, API change, data backfill, security review, tests/builds, visual validation, query cost considerations, rollout and rollback.
- Leave PRs unmerged unless owner explicitly authorizes merge.

## 12. Required test matrix

At minimum include:

**Unit**
- score normalization boundaries and versioning;
- state machine legal/illegal transitions;
- UTC date/week range boundaries;
- platform and Grand Slam streak rules;
- duel comparison and tie-break logic;
- migration token expiry/replay/target-origin behavior;
- leaderboard cursor/tie ordering.

**Worker/API integration**
- anonymous player flows;
- Google-linked identity compatibility;
- server-derived result snapshots;
- duplicate/replayed submissions;
- invalid game IDs, dates, session IDs and payloads;
- D1 missing/failed binding behavior;
- migration/backfill against representative legacy data.

**E2E**
- one full daily play path for each game;
- 1/4, 3/4, and 4/4 completion states;
- stats view with empty and historical data;
- leaderboard All Games and each game filter;
- challenge creation, opponent completion, tie/win/loss for each game;
- midnight rollover behavior;
- reduced-motion mode;
- legacy challenge links;
- mobile and desktop breakpoints.

**Performance/cost**
- inspect indexes for every new query predicate and sort;
- explain D1 query plans or use available profiling;
- avoid full-table scans for per-request session hydration;
- benchmark realistic row counts, response size, and number of statements;
- record the estimated read/write footprint; do not assert “free-tier safe” without evidence.

## 13. Definition of Done for each increment

A Phase 06 increment is done only when:
- Acceptance criteria are mapped to tests and all pass.
- Existing tests remain green; new tests cover normal, edge, and adversarial inputs.
- TypeScript, lint, build, and CI pass.
- No authoritative metric is computed by the client.
- No backward compatibility or historical record regression is observed.
- Migrations are tested and safe to apply on a copy of existing data.
- Visual checks include desktop/mobile and light/dark themes where relevant.
- Accessibility/reduced-motion checks are recorded.
- API/session contract documentation is updated.
- PR includes evidence and a rollback note.
- Production changes remain unexecuted pending approval.

## 14. Agent final report format

For each PR, report:
1. Objective and scope delivered.
2. Actual files changed.
3. Schema/API contract changes.
4. Security/trust model changes.
5. Tests run and exact outcomes.
6. Build/typecheck/lint/CI status.
7. Query/index/performance notes.
8. Visual/accessibility evidence.
9. Migration/backfill/rollback plan.
10. Deferred items, assumptions, and owner decisions still required.
11. Explicit statement that no production deploy/domain/DNS change was performed.

**Guiding principle:** make GAMEPAD.win feel like one platform without making its four games indistinguishable; make progress comparable without trusting the browser; and make every rollout reversible and evidenced.
