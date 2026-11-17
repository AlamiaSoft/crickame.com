# GAMEPAD.win — Implementation Review & Remediation Brief

> **Review date:** 17 November 2026  
> **Reviewed implementation:** `227f66d` (reported as deployed to Workers)  
> **Purpose:** Record the independent source review, product-architecture gaps, audience-separation direction, and the execution brief for the next engineering pass.  
> **Status:** Review findings and proposed architecture; remediation is not yet authorized for production deployment.

## 1. Executive verdict

The implementation contains useful work, but it is **not ready for full product sign-off**. The Kids trophy experience is a first slice, not yet a reliable platform-wide player progression system or a complete learning platform. Several behaviors do not match their labels or the approved product direction. The wallet migration is only a schema start, and matchmaking has unresolved correctness and verification questions.

Do not discard the work wholesale. Preserve the useful UI and game integrations, but remediate the underlying contracts and persistence before expanding the feature set.

This is a source-level review of the repository at the stated commit. It is not a claim that the deployed production system was fully exercised. The implementation agent reported 170 passing tests and deployment, but those claims were not independently reproduced during this review. Production custom-domain routing and the reported matchmaking failure also remain unverified.

## 2. Findings from the reviewed implementation

### 2.1 Kids awards are browser-local, not player-owned

The current award store uses browser `localStorage` (key `gamepad_kids_awards_v1`). This means:
- Awards are not reliably associated with a player identity.
- Different children sharing a browser can share the same collection.
- Awards do not follow a player across devices or browsers.
- Clearing browser data can erase the collection.
- There is no authoritative server-side record suitable for a persistent profile.

**Required correction:** define player-owned award records with stable player identity, award ID, earned timestamp, source game/session, and an idempotent award event/reference. Treat the browser as a cache/presentation layer, not the system of record. Design child-profile privacy, guardian controls, retention, and access boundaries before storing child learning records.

### 2.2 Award conditions do not consistently match their descriptions

The reviewed code awards the unicorn when a matching-game completion increments the round count to at least one. That is not necessarily a platform-wide first win; it is effectively a first qualifying matching completion. Other sample unlock rules also appear to use puzzle-count thresholds that do not match the human-readable descriptions (for example, an award described as exploring new games can be unlocked by repeating puzzles).

**Required correction:** define a central, testable achievement catalogue and rule engine. Each award needs a precise event, predicate, scope, and description. Examples: `game.completed`, `game.won`, `game.first_played`, `learning.activity_completed`, or `learning.objective_progressed`. Do not label a completion as a win unless the game has an explicit win condition and the result confirms it.

### 2.3 Learning objectives are a narrow prototype

The current learning objective definitions cover a small set of activities and age groupings. They do not yet represent the broader objective taxonomy, age bands, content metadata, evidence, and progression described in the approved Kids roadmap.

**Required correction:** define a reusable learning content model with objectives, activities, age/developmental guidance, prerequisites, difficulty, assessment evidence, feedback, and progress. Keep game score separate from learning evidence. Do not claim mastery based on one quiz score or a single activity.

### 2.4 Kids progression is not yet a platform capability

The current implementation is concentrated in the matching-game flow. The trophy modal and celebrations are useful presentation work, but they do not establish shared progression across all games.

**Required correction:** introduce shared platform events/contracts and integrate games incrementally through adapters. Avoid game-specific copies of score, award, or learning logic.

### 2.5 Ghost matchmaking needs correctness and end-to-end verification

The reviewed implementation searches completed sessions and can fall back to the most recent completed session for the same game. The fallback does not appear to preserve the same-day/ELO selection semantics of the first query. Repeated requests may create duplicate challenge records unless guarded elsewhere. A returned historical opponent/session is not by itself proof that the client can replay a valid ghost duel from start to finish.

**Required correction:** specify matchmaking semantics, eligibility, ordering, deduplication/idempotency, challenge lifecycle, and replay data contract. Add database-backed integration tests covering a real completed-session fixture through API response and client rendering. Verify no self-match, invalid/stale session, or duplicate challenge behavior.

### 2.6 Credits migration is not a complete wallet implementation

Migration `0008_credits_wallet.sql` creates wallet and ledger tables, but the reviewed change does not establish a complete server-authoritative wallet flow. The ledger's cascading relationship to player deletion is also unsuitable for a durable financial/audit history if player deletion can erase transaction history.

**Required correction:** review the schema before building transactions. Use an append-only ledger with idempotency keys, explicit transaction types, references, reversals/refunds, balance reconciliation, and retention policy. Do not cascade-delete financial history. Never trust client-supplied balances, prices, or credit costs. Keep real-money purchase and wallet mutation flows out of scope unless separately approved.

### 2.7 Deployment and CI evidence is incomplete

The implementation agent reported:
- API and web deployment to Cloudflare Workers.
- D1 migrations 0007 and 0008 applied.
- 170 tests passing.
- A failed production matchmaking verification attempt.
- Earlier Pages deployment failures before using Worker static assets.

This review did not independently reproduce the test run or validate the live custom domain. The GitHub check/status information available during review did not provide a verifiable green workflow record for the reviewed commit. This is an evidence gap, not proof that deployment or CI is broken.

**Required correction:** provide reproducible test commands/results, deployment identifiers, applied migration versions, custom-domain HTTP checks, and end-to-end smoke-test evidence. Clearly distinguish local tests, CI, staging, and production verification.

## 3. Product architecture: separate adult and Kids destinations

The platform should present two clearly differentiated audience experiences under one GAMEPAD.win brand:

- **GAMEPAD.win** — the general/adult casual-play destination: daily board games, puzzles, social challenges, player statistics, and other general-audience experiences.
- **GAMEPAD.win/kids** — a dedicated Kids destination: child-friendly games, play-and-learn activities, age-aware discovery, simple navigation, and child-appropriate progression.
- **kids.gamepad.win** — a possible friendly subdomain alias or later independently deployed Kids surface, if the product needs stronger technical separation.

Use the correct brand domain spelling: **gamepad.win**. Do not introduce the misspelled `gamespad.win`.

### 3.1 Recommendation: launch the dedicated Kids area as a path first

Start with `gamepad.win/kids` as the canonical Kids route, while keeping the Kids experience visually and navigationally distinct. This is the lowest-risk first step because it can reuse the existing deployment, API, player identity, and shared platform services without immediately introducing cross-subdomain authentication, CORS, cookie, analytics, and operational complexity.

Keep the application routing and deployment architecture capable of mapping `kids.gamepad.win` to the same Kids surface later. If a subdomain is introduced, make one URL canonical and redirect the other consistently; avoid duplicate indexable pages and fragmented analytics.

A subdomain becomes justified when there is a concrete need for one or more of:
- Separate deployment/release cadence or a distinct frontend application.
- Stronger security boundary and independently managed content policies.
- Different hosting, performance, or operational requirements.
- Separate product ownership or a substantially different user journey.

A subdomain is **not** a security boundary by itself. Child privacy and authorization must be enforced in the backend regardless of URL structure.

### 3.2 Experience boundaries

The Kids area should have:
- Its own landing page, navigation, game catalogue, categories, and age-aware discovery.
- A warmer, simpler visual language consistent with the GAMEPAD brand, with Nunito usage scoped to Kids where useful.
- Large touch targets, concise instructions, visual/audio-first interaction where appropriate, and accessibility support.
- No adult leaderboard, social competition, purchase prompts, or advertising patterns exposed to children by default.
- Parent/guardian-controlled settings where needed, including age/content settings and any future child profile management.
- Child-appropriate rewards that are non-monetary and not designed to encourage excessive play.

The general GAMEPAD destination should not be turned into a child-facing interface. It may link to Kids clearly (for example, a “Kids” entry in the main navigation), while Kids should provide a simple, intentional route back to the general platform or a parent area.

### 3.3 Shared platform services, separate experience configuration

Do not fork the platform unnecessarily. Reuse shared services where appropriate:
- Player identity and profile primitives, with explicit child-profile/guardian authorization boundaries.
- Game registry and game runtime contracts.
- Session and score events.
- Achievement/collectible engine.
- Learning objectives, activity evidence, and progress services.
- Analytics with privacy-conscious event design.

Keep experience-specific configuration separate:
- Adult/general and Kids game discovery/catalogue.
- Navigation and visual shell.
- Content moderation and age suitability metadata.
- Feature flags and release controls.
- Monetization eligibility (Kids must not inherit adult monetization behavior by default).

A game must declare its intended audience and age suitability in registry metadata. Do not rely only on frontend filtering to keep unsuitable games out of Kids.

## 4. Target shared architecture

Build toward these distinct but connected capabilities:

1. **Player Identity & Profiles** — stable player identity, profile boundaries, guardian/child relationships where applicable, and privacy-aware data access.
2. **Game Registry & Runtime** — game IDs, audience suitability, age guidance, categories, capabilities, and integration contracts.
3. **Session & Score Engine** — authoritative game sessions, completion/win semantics, personal bests, and game-specific scoring adapters.
4. **Achievement Engine** — reusable event-driven rules, award catalogue, idempotent unlocks, player-owned persistence, and presentation events.
5. **Learning Engine** — learning objective taxonomy, activity/content metadata, assessment evidence, progress, and cautious mastery estimates.
6. **Recommendation Engine** — later-stage recommendations based on reliable signals, explainable rules, and privacy constraints.
7. **Experience Shells** — general/adult GAMEPAD and Kids UI shells that consume shared services but have distinct discovery, navigation, and policies.

Do not build all of this as a large speculative rewrite. Establish the contracts and deliver one tested vertical slice at a time.

## 5. Remediation sequence

### P0 — Stabilize and verify current release
- Reproduce the reported test suite and record exact commands/results.
- Verify deployed API and web Worker versions, D1 migration state, and custom-domain routing.
- Reproduce the matchmaking failure and document the actual cause.
- Confirm existing games, daily challenges, player records, and current production flows have not regressed.

### P1 — Fix progression and achievements
- Define platform events and game adapters.
- Define precise award conditions and matching descriptions.
- Add server-side player-owned award persistence and idempotency.
- Migrate existing local awards carefully where feasible; do not silently discard local progress.
- Add cross-game tests and shared-profile tests.

### P2 — Establish Kids experience boundary
- Implement the `/kids` route and dedicated Kids landing/discovery shell.
- Add audience/age-suitability metadata to the game registry and enforce it server-side where relevant.
- Keep adult/general discovery and Kids discovery separate.
- Define parent/guardian controls and child-data handling before adding richer child profiles or learning records.
- Keep `kids.gamepad.win` as an optional later alias, not a reason to fork the application prematurely.

### P3 — Expand the learning model
- Define learning objectives and content/activity metadata.
- Map existing Kids games to objectives they genuinely practise.
- Capture assessment evidence separately from game scores.
- Prototype one end-to-end learning vertical slice before expanding the catalogue.

### P4 — Repair matchmaking
- Define deterministic selection and fallback behavior.
- Add idempotency/deduplication and lifecycle rules.
- Test database-backed selection, API response, and client replay/rendering end to end.

### P5 — Review wallet schema separately
- Audit migration 0008 and any deployed data before changing it.
- Design append-only ledger and retention semantics.
- Do not implement payments, real-money purchases, or wallet mutations in this remediation unless a separate owner-approved task explicitly authorizes them.

## 6. Execution rules

- Work on a dedicated branch from the latest `main`; do not make direct commits to `main`.
- Inspect current code, migrations, tests, deployment configuration, and the latest main history before editing. The reviewed commit may no longer be HEAD.
- Preserve useful working changes. Do not perform broad rewrites or destructive migrations.
- Write or update concise architecture/spec documents before changing shared data contracts.
- Split work into small, reviewable commits and report changed files.
- Run targeted tests after each slice, then the full suite.
- Add tests for failure paths, duplicate events, multiple players, multiple children under one guardian (if supported), and cross-game behavior.
- Do not claim production verification from a successful build or unit test.
- Do not deploy to production, apply destructive migrations, alter real player data, or enable payment/reward issuance without explicit owner approval.
- If a requirement is ambiguous or a privacy/security decision is needed, stop and report the decision required rather than inventing policy.

## 7. Acceptance criteria

The remediation is not complete until:
- Existing general games and daily challenge flows still work.
- Kids has a dedicated, discoverable `/kids` experience and does not leak adult-only games/features into its catalogue.
- Game audience suitability is represented in registry/data contracts, not just hidden by frontend links.
- Achievement unlocks are tied to exact, documented events and are player-owned, persistent, and idempotent.
- Learning evidence is separate from game scores and tied to explicit objectives.
- Matchmaking behavior is deterministic, deduplicated, and verified end to end against a database-backed fixture.
- Wallet schema risks are documented and no real-money behavior is accidentally enabled.
- Tests, migration status, deployment status, and remaining risks are reported with evidence.

---

## 8. Agent implementation prompt

Use the following as the next engineering task prompt. Execute only the scoped remediation approved by the owner; do not interpret this document as permission to deploy or to implement every future platform capability.

> You are the senior engineer responsible for remediating GAMEPAD.win after an independent source review.
>
> **First inspect, then plan, then implement.** Read:
> - `docs/product/GAMEPAD-PLATFORM-DIRECTION.md`
> - `docs/product/GAMEPAD-IMPLEMENTATION-REVIEW-AND-REMEDIATION-PLAN-2026-11-17.md`
> - `docs/brand/DESIGN_SYSTEM.md`
> - Repository agent instructions, current game registry, identity/session/score code, migrations, and all relevant tests.
>
> Start from the latest `main`, create a dedicated branch, and confirm the actual HEAD SHA. Do not assume the reviewed commit is still HEAD. Do not commit directly to main.
>
> **Phase 0 — Evidence and baseline**
> 1. Reproduce the reported test suite using documented commands.
> 2. Inspect current deployment configuration and identify which environment is actually deployed. Do not deploy.
> 3. Verify the current custom domain and worker routing with safe read-only checks where possible.
> 4. Reproduce and isolate the matchmaking verification failure.
> 5. Record baseline behavior for existing active games and daily challenges.
>
> **Phase 1 — Design contracts**
> 1. Propose platform event contracts for game started/completed/won, personal-best improved, learning activity completed, and learning objective progress.
> 2. Define player-owned achievement persistence, idempotency, and migration from localStorage without silently losing existing local awards.
> 3. Define game registry audience metadata and Kids catalogue filtering/enforcement.
> 4. Define the minimum learning objective/activity/evidence model.
> 5. Review wallet migration 0008; recommend a safe append-only ledger/retention correction, but do not enable payments or wallet mutations.
> 6. Present a short implementation plan and any unresolved privacy/security decisions. Do not invent child-data or guardian-consent policy.
>
> **Phase 2 — Implement in small vertical slices**
> - Preserve the current visual work where sound.
> - Fix award labels and predicates so every description exactly matches its unlock condition.
> - Make achievement processing idempotent and player-scoped.
> - Introduce shared contracts/adapters rather than embedding platform logic only in matching.ts.
> - Add the dedicated Kids route at `/kids` with its own landing/discovery/navigation shell. Keep `gamepad.win` as the general destination. Treat `kids.gamepad.win` as a future alias/independent deployment option; do not create a second app or cross-subdomain auth complexity without a demonstrated need.
> - Ensure game audience and age-suitability metadata is part of the registry/data contract; do not rely only on hiding links in the browser.
> - Keep child-facing experience free of adult monetization prompts, paid random rewards, and adult social/leaderboard patterns by default.
> - Keep learning assessment/progress separate from game score.
> - Correct matchmaking selection, fallback, deduplication, and lifecycle semantics; add database-backed API-to-client integration tests.
> - Do not activate real-money wallet behavior.
>
> **Phase 3 — Validation**
> - Run targeted tests after each change and the complete suite at the end.
> - Add regression tests for multiple players, duplicate completion events, multiple games, local progress migration, Kids/adult catalogue separation, matchmaking fallback/idempotency, and existing daily challenge flows.
> - Run type checks, lint, build, and migration validation where supported.
> - Use browser rendering checks for general and Kids surfaces at mobile, tablet, desktop, and wide viewports.
> - Do not claim success from build output alone. Capture actual test output and describe what was not verified.
>
> **Hard boundaries**
> - No production deployment.
> - No destructive migration or real player-data rewrite.
> - No payment integration, credit purchases, wallet mutations, or live reward issuance.
> - No new learning games beyond the scoped vertical slice.
> - No changes to daily challenge rules, leaderboard fairness, or existing game IDs unless separately approved.
> - Stop and ask for an owner decision where privacy, guardian controls, retention, or product policy is undefined.
>
> Deliver: a concise plan before implementation; branch name and base SHA; changed-file summary; migration notes; exact test commands/results; browser verification evidence; known limitations; and a clear list of owner decisions still required. Keep the branch reviewable and open a PR rather than merging it.
