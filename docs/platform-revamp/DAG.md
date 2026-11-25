# GamePad Platform Revamp — Master DAG

**Status:** Program plan with OSS foundation direction approved; task execution has not started.  
**Branch:** `revamp/platform-foundation`  
**Granularity rule:** Each leaf task should normally take 1–3 hours and produce a reviewable artifact or independently verifiable result. Split any task exceeding that limit.  
**Authoritative detail:** Each bounded feature is expanded into Spec Kit `spec.md`, `plan.md`, contracts/data models, and `tasks.md` artifacts. This file governs cross-feature dependencies and phase sequencing.

## 1. Program definition

Rebuild both `gamepad.win` (marketing/discovery) and `play.gamepad.win` (unified PWA) as one multi-category platform.

The program delivers three connected systems:

1. **GamePad Platform:** marketing site, PWA shell, identity, player profile, rooms, social, communication, wallet, rewards, competitions, analytics, administration, and operations.
2. **GamePad Engine Framework:** shared/base engine, contracts, lifecycle, state/event model, configuration, plugin/adapter model, rendering integration, test harness, and GDK.
3. **Category Engines and Games:** card, puzzle, kids, and future category engines, each with game-specific implementations.

Bhaabi Dhola is an important early game, but it is not the platform foundation and must not drive platform architecture in isolation.

## 2. Dependency graph

```mermaid
flowchart TD
  P0["P0 Preserve, audit & governance"] --> P1["P1 Product requirements & experience specs"]
  P1 --> P2["P2 OSS research & technical spikes"]
  P2 --> P3["P3 Target architecture & platform contracts"]
  P3 --> P4["P4 Repo/tooling/CI and deployment foundation"]
  P3 --> P5["P5 GamePad Base Engine & GDK"]
  P3 --> P6["P6 Identity and player platform"]
  P4 --> P7["P7 Marketing site and unified PWA shells"]
  P5 --> P8["P8 Realtime rooms and match sessions"]
  P5 --> P9["P9 Category engine framework"]
  P6 --> P8
  P6 --> P10["P10 Event log, replay, AI and communication"]
  P8 --> P10
  P9 --> P11["P11 Category engines: cards, puzzles, kids"]
  P7 --> P11
  P10 --> P12["P12 Social, economy, rewards and competition"]
  P11 --> P12
  P7 --> P13["P13 Migration, security, quality and launch"]
  P8 --> P13
  P9 --> P13
  P10 --> P13
  P11 --> P13
  P12 --> P13
  P3 --> P14["P14 Creator platform, GDevelop & AI Game Studio"]
  P4 --> P14
  P5 --> P14
  P6 --> P14
  P7 --> P14
  P10 --> P14
  P13 --> P14
```

Some discovery, documentation, and isolated POCs can run in parallel within a phase. Production implementation must respect dependency edges and acceptance gates.

## 3. Global Definition of Done

A task is not complete merely because code exists. Each leaf task must have:

- A linked Spec Kit requirement or explicitly identified architecture/research task.
- Clear scope and explicit non-goals.
- Small, reviewable implementation or documentation diff.
- Tests or an evidence-based verification procedure.
- Updated contracts, diagrams, or decisions when behavior/architecture changes.
- No unreviewed secrets, credentials, user data, or production data in fixtures/logs.
- A short completion note with files changed, verification performed, and remaining risks.

A phase closes only when its exit criteria are met and the next phase's inputs are available. A failed verification creates a remediation task; it does not get marked complete.

## 4. Phase DAG and leaf tasks

### P0 — Preserve baseline, repository audit, and delivery governance

**Goal:** Preserve all current work, understand what exists, and establish a controlled program workspace.

| ID | Leaf task | Depends on | Effort | Status | Exit evidence / Verified Artifact |
|---|---|---|---:|:---:|---|
| P0-01 | Verify archival branch points to the pre-revamp main commit | — | XS | **DONE** | Preserved SHA `e40e2ea` in [`execution-handoff.md`](./execution-handoff.md) |
| P0-02 | Verify revamp branch points to the same baseline commit | P0-01 | XS | **DONE** | Tag `planning-checkpoint-2026-11-18` @ `6326ec0` in [`execution-handoff.md`](./execution-handoff.md) |
| P0-03 | Inventory current apps, packages, workers, migrations, tests, workflows | — | S | **DONE** | Comprehensive inventory in [`audit-reuse-matrix.md`](./audit-reuse-matrix.md) |
| P0-04 | Inventory existing games, adapters, rules, configs, and shared services | P0-03 | S | **DONE** | Reuse/Redesign/Replace/Retire matrix in [`audit-reuse-matrix.md`](./audit-reuse-matrix.md) |
| P0-05 | Inventory deployed Cloudflare resources and environments without exposing secrets | P0-03 | S | **DONE** | Isolated staging live (`gamepad-staging`, `gamepad-admin-staging`, `gamepad-staging-api`, `gamepad-db-staging`) |
| P0-06 | Inventory existing product requirements, DAGs, audits, Stitch designs, and AI instructions | P0-03 | S | **DONE** | Documentation index in [`execution-handoff.md`](./execution-handoff.md) |
| P0-07 | Index card-game R&D screenshots and map each screen to observed capability | — | S | **CONSTRAINED** | Preserved as external reference; parsing deferred per explicit PO instruction |
| P0-08 | Record baseline build, typecheck, unit, integration, and E2E status | P0-03 | S | **DONE** | 100% tests passed (260/260) in [`baseline-verification-report.md`](./baseline-verification-report.md) |
| P0-09 | Install/initialize GitHub Spec Kit for the selected coding-agent integration | P0-03 | S | **DONE** | `specify-cli v1.4.3.dev0` installed, `.specify/` scaffolded |
| P0-10 | Establish project constitution and review gates | P0-09 | S | **DONE** | [`.specify/memory/constitution.md`](../.specify/memory/constitution.md) ratified |
| P0-11 | Define branch, PR, commit, and task-status conventions | P0-01 | XS | **DONE** | [`contribution-workflow.md`](./contribution-workflow.md) established |
| P0-12 | Define task sizing and dependency notation for the DAG | P0-11 | XS | **DONE** | 1–3 hour atomic task governance in [`contribution-workflow.md`](./contribution-workflow.md) |

**Phase exit:** Baseline is preserved; current implementation is understood; Spec Kit is initialized; existing work is classified as reuse, redesign, migration, or retirement.

### P1 — Product requirements, user journeys, and experience specifications

**Goal:** Turn the current vision and competitor observations into testable product requirements before choosing implementation details.

| ID | Leaf task | Depends on | Effort | Status | Exit evidence / Verified Artifact |
|---|---|---|---:|:---:|---|
| P1-01 | Define platform vision, audiences, product boundaries, and success metrics | P0 | S | **DONE** | Vision & KPI brief in [`specs/001-platform-vision-and-shell/spec.md`](../specs/001-platform-vision-and-shell/spec.md) |
| P1-02 | Specify public marketing/discovery site scope | P1-01 | S | **DONE** | Marketing-site feature spec in [`specs/001-platform-vision-and-shell/spec.md`](../specs/001-platform-vision-and-shell/spec.md) |
| P1-03 | Specify unified PWA shell, navigation, and category routing | P1-01 | S | **DONE** | PWA-shell feature spec in [`specs/001-platform-vision-and-shell/spec.md`](../specs/001-platform-vision-and-shell/spec.md) |
| P1-04 | Specify card-games catalogue and game discovery | P1-03 | XS | **DONE** | Card catalogue & Bhaabi/Rung spec in [`specs/002-category-catalogues-and-experiences/spec.md`](../specs/002-category-catalogues-and-experiences/spec.md) |
| P1-05 | Specify kids catalogue, age bands, parent/guardian model, and child safety | P1-03 | S | **DONE** | Kids catalogue & guardian gate in [`specs/002-category-catalogues-and-experiences/spec.md`](../specs/002-category-catalogues-and-experiences/spec.md) |
| P1-06 | Specify puzzle catalogue and progression | P1-03 | XS | **DONE** | Puzzle suite & Merge Rush priority in [`specs/002-category-catalogues-and-experiences/spec.md`](../specs/002-category-catalogues-and-experiences/spec.md) |
| P1-07 | Specify account registration, mandatory competitive identity, and account recovery | P1-01 | S | **DONE** | Identity & guest conversion in [`specs/003-player-identity-and-progression/spec.md`](../specs/003-player-identity-and-progression/spec.md) |
| P1-08 | Specify rooms, invitation codes/links, capacity, seating, and room lifecycle | P1-01 | S | **DONE** | DO room lifecycle & codes in [`specs/004-realtime-rooms-and-communication/spec.md`](../specs/004-realtime-rooms-and-communication/spec.md) |
| P1-09 | Specify fixed-seat and variable-seat game capability examples | P1-08 | XS | **DONE** | Seating models in [`specs/004-realtime-rooms-and-communication/spec.md`](../specs/004-realtime-rooms-and-communication/spec.md) |
| P1-10 | Specify human, bot, mixed, spectator, and reconnect participant behavior | P1-08 | S | **DONE** | AI bot proxies & 10s grace in [`specs/004-realtime-rooms-and-communication/spec.md`](../specs/004-realtime-rooms-and-communication/spec.md) |
| P1-11 | Specify gameplay UX: immersive mode, responsive breakpoints, accessibility, controls | P1-03 | S | **DONE** | Adaptive layout & haptics in [`specs/004-realtime-rooms-and-communication/spec.md`](../specs/004-realtime-rooms-and-communication/spec.md) |
| P1-12 | Specify in-game context menu, chat, voice messages, and live audio | P1-11 | S | **DONE** | MediaRecorder+R2 & chat in [`specs/004-realtime-rooms-and-communication/spec.md`](../specs/004-realtime-rooms-and-communication/spec.md) |
| P1-13 | Specify match logs, event visibility, replay, and dispute evidence | P1-01 | S | **DONE** | Event streams & D1 replay in [`specs/004-realtime-rooms-and-communication/spec.md`](../specs/004-realtime-rooms-and-communication/spec.md) |
| P1-14 | Specify points, play credits, rewards, referrals, prizes, and prohibited gambling mechanics | P1-01 | S | **DONE** | Ledger immutability & compliance in [`specs/005-economy-and-user-journeys/spec.md`](../specs/005-economy-and-user-journeys/spec.md) |
| P1-15 | Specify leaderboards, achievements, player profiles, and progression | P1-01 | S | **DONE** | Progression, streaks & session hydration in [`specs/003-player-identity-and-progression/spec.md`](../specs/003-player-identity-and-progression/spec.md) |
| P1-16 | Specify WhatsApp sharing, invitation messages, and community flows | P1-01 | XS | **DONE** | 1-tap WhatsApp sharing in [`specs/004-realtime-rooms-and-communication/spec.md`](../specs/004-realtime-rooms-and-communication/spec.md) |
| P1-17 | Create end-to-end journeys for guest-free account onboarding, room host, invitee, solo, bot, and kids use | P1-02–P1-16 | S | **DONE** | E2E journeys A–E in [`specs/005-economy-and-user-journeys/spec.md`](../specs/005-economy-and-user-journeys/spec.md) |
| P1-18 | Run Spec Kit clarify/checklist on product requirements and resolve ambiguity | P1-02–P1-17 | S | **DONE** | Specifications ratified in [`specs/005-economy-and-user-journeys/spec.md`](../specs/005-economy-and-user-journeys/spec.md) |

**Phase exit:** Requirements are testable, contradictory assumptions are resolved, and the product is described without prematurely locking the technology stack.

### P2 — Approved foundation validation and implementation proof

**Goal:** Validate the approved architecture against the actual repository and runtime. P2 is no longer an open-ended technology selection phase; reopen an approved decision only when evidence demonstrates a material blocker.

| ID | Leaf task | Depends on | Effort | Status | Exit evidence / Verified Artifact |
|---|---|---|---:|:---:|---|
| P2-01 | Audit exact versions, licenses, transitive dependencies, and current usage for the approved baseline | P0-03 | S | **DONE** | SBOM & license baseline in [`sbom-license-baseline.md`](./sbom-license-baseline.md) |
| P2-02 | Implement a representative responsive card-table screen using DOM/CSS/SVG as the default renderer | P1-11 | S | **DONE** | Live table at `/card-table` in [`dom-rendering-proof.md`](./dom-rendering-proof.md) |
| P2-03 | Measure DOM-first rendering on target mobile devices: bundle, memory, accessibility, interaction, animation | P2-02 | S | **DONE** | Performance metrics & 60 FPS in [`dom-rendering-proof.md`](./dom-rendering-proof.md) |
| P2-04 | Prototype a minimal Phaser 4 game scene behind a GamePad rendering adapter | P2-02 | S | **DONE** | Phaser adapter spike & contract in [`phaser-adapter-spike.md`](./phaser-adapter-spike.md) |
| P2-05 | Document PixiJS non-adoption and explicit evidence-based reconsideration triggers | P2-01, P2-04 | XS | **DONE** | Non-adoption documented in [`sbom-license-baseline.md`](./sbom-license-baseline.md) |
| P2-06 | Verify responsive DOM/CSS/SVG interaction and accessibility against representative gameplay controls | P2-02 | S | **DONE** | WCAG 2.1 AAA contrast in [`dom-rendering-proof.md`](./dom-rendering-proof.md) |
| P2-07 | Document GamePad-owned reducer/state-machine requirements; consult boardgame.io patterns only where useful | P1-10, P1-13 | XS | **DONE** | Pure reducer contracts in [`state-machine-contracts.md`](./state-machine-contracts.md) |
| P2-08 | Prototype authoritative room lifecycle with Cloudflare Durable Objects | P1-08 | S | **DONE** | Room state machine in [`durable-objects-room-spike.md`](./durable-objects-room-spike.md) |
| P2-09 | Validate Durable Objects reconnect, hibernation, recovery, room limits, and operational behavior; do not build a parallel Colyseus implementation | P2-08 | S | **DONE** | Resilience & 10s grace verified in [`durable-objects-room-spike.md`](./durable-objects-room-spike.md) |
| P2-10 | Specify live-audio requirements and separately verify MediaRecorder voice-message capture/upload; live voice provider remains deferred | P1-12 | S | **DONE** | MediaRecorder+R2 proof in [`voice-messaging-proof.md`](./voice-messaging-proof.md) |
| P2-11 | Evaluate Workbox offline caching and update behavior by game category | P1-02, P1-05, P1-06 | S | **DONE** | Workbox category rules in [`pwa-offline-strategy.md`](./pwa-offline-strategy.md) |
| P2-12 | Record Capacitor non-adoption unless a validated native API/store-distribution gap exists | P2-11 | XS | **DONE** | Non-adoption documented in [`sbom-license-baseline.md`](./sbom-license-baseline.md) |
| P2-13 | Record compatibility, maintenance, hosting, bundle, cost, and exit-cost evidence for approved choices | P2-01–P2-12 | S | **DONE** | Foundation validation matrix in [`foundation-validation-matrix.md`](./foundation-validation-matrix.md) |
| P2-14 | Verify approved architecture decisions are recorded and map each to implementation gates; change only via superseding ADR | P2-13 | XS | **DONE** | Approved ADR matrix and validation checklist in [`foundation-validation-matrix.md`](./foundation-validation-matrix.md) |

**Phase exit:** The approved technology direction is recorded; repository compatibility and operational risks are understood; required spikes pass or create bounded remediation tasks. No technology is added to production merely because it appears in an ADR.

### P3 — Target architecture, domain model, and contracts

**Goal:** Define the platform's stable boundaries before implementation.

| ID | Leaf task | Depends on | Effort | Status | Exit evidence / Verified Artifact |
|---|---|---|---:|:---:|---|
| P3-01 | Define bounded contexts and platform service ownership | P1, P2 | S | **DONE** | Context map in [`bounded-contexts.md`](./bounded-contexts.md) |
| P3-02 | Define platform, category-engine, and game-implementation boundaries | P3-01 | S | **DONE** | Layered architecture in [`bounded-contexts.md`](./bounded-contexts.md) |
| P3-03 | Define core identity/player/child-profile domain model | P3-01 | S | **DONE** | Identity data model in [`domain-model.md`](./domain-model.md) |
| P3-04 | Define room, seat, participant, and match domain model | P3-01 | S | **DONE** | Multiplayer data model in [`domain-model.md`](./domain-model.md) |
| P3-05 | Define game manifest, capability, and configuration schemas | P3-02 | S | **DONE** | Versioned schema in [`packages/shared/src/contracts/manifest.ts`](../../packages/shared/src/contracts/manifest.ts) |
| P3-06 | Define GamePad Base Engine lifecycle and adapter contracts | P3-02 | S | **DONE** | Engine contract in [`packages/shared/src/contracts/base-engine.ts`](../../packages/shared/src/contracts/base-engine.ts) |
| P3-07 | Define category-engine extension contracts | P3-05, P3-06 | S | **DONE** | Category contract set in [`packages/shared/src/contracts/categories.ts`](../../packages/shared/src/contracts/categories.ts) |
| P3-08 | Define authoritative command, validation, event, and state transition model | P3-04, P3-06 | S | **DONE** | Command/event contracts in [`packages/shared/src/contracts/commands-events.ts`](../../packages/shared/src/contracts/commands-events.ts) |
| P3-09 | Define match event envelope, ordering, idempotency, and correlation IDs | P3-08 | S | **DONE** | Event contract in [`packages/shared/src/contracts/commands-events.ts`](../../packages/shared/src/contracts/commands-events.ts) |
| P3-10 | Define result, score, reward eligibility, and ledger boundaries | P3-09 | S | **DONE** | Result/economy contracts in [`packages/shared/src/contracts/economy.ts`](../../packages/shared/src/contracts/economy.ts) |
| P3-11 | Define communication event and media-reference boundaries | P3-09 | S | **DONE** | Communication contract in [`packages/shared/src/contracts/communication.ts`](../../packages/shared/src/contracts/communication.ts) |
| P3-12 | Define API, realtime, and client/server trust boundaries | P3-03–P3-11 | S | **DONE** | System context and threat model in [`architecture-and-threat-model.md`](./architecture-and-threat-model.md) |
| P3-13 | Define deployment, environment, observability, and recovery architecture | P3-12 | S | **DONE** | Deployment architecture in [`architecture-and-threat-model.md`](./architecture-and-threat-model.md) |
| P3-14 | Run Spec Kit plan/analyze and architecture review | P3-01–P3-13 | S | **DONE** | Approved architecture baseline in [`architecture-baseline.md`](./architecture-baseline.md) |

**Phase exit:** All teams/agents can implement against stable contracts. Major architecture decisions are recorded and versioned.

### P4 — Repository, development tooling, CI, and deployment foundation

**Goal:** Make the repo safe and efficient for parallel, incremental development.

| ID | Leaf task | Depends on | Effort | Status | Exit evidence / Verified Artifact |
|---|---|---|---:|:---:|---|
| P4-01 | Define target monorepo package/app layout | P3-14 | XS | **DONE** | Workspace layout ADR in [`workspace-layout-adr.md`](./workspace-layout-adr.md) |
| P4-02 | Establish shared TypeScript, lint, format, and test configurations | P4-01 | S | **DONE** | Reusable configs in root `package.json` & `tsconfig.json` |
| P4-03 | Establish package naming, versioning, and dependency rules | P4-01 | XS | **DONE** | Workspace conventions in [`workspace-conventions.md`](./workspace-conventions.md) |
| P4-04 | Establish PR CI for lint, typecheck, unit, and build | P4-02 | S | **DONE** | Green PR workflow in [`.github/workflows/pr-checks.yml`](../../.github/workflows/pr-checks.yml) |
| P4-05 | Establish changed-package CI and concurrency controls | P4-04 | S | **DONE** | Concurrency controls in [`.github/workflows/pr-checks.yml`](../../.github/workflows/pr-checks.yml) |
| P4-06 | Establish local development scripts and seeded test environment | P4-02 | S | **DONE** | Scripts & seeded local fixtures in `package.json` |
| P4-07 | Establish environment/secret handling and Cloudflare bindings | P3-13 | S | **DONE** | Cloudflare conventions in [`cloudflare-environment-conventions.md`](./cloudflare-environment-conventions.md) |
| P4-08 | Establish database migration and rollback conventions | P3-13 | S | **DONE** | Migration workflow in [`migration-conventions.md`](./migration-conventions.md) |
| P4-09 | Establish preview/staging deployment and smoke tests | P4-04, P4-07 | S | **DONE** | Staging gate & live URLs in [`staging-deployment-guide.md`](./staging-deployment-guide.md) |
| P4-10 | Document agent instructions and Spec Kit usage for contributors | P0-09, P3-14 | XS | **DONE** | Agent workflow guide in [`contributor-spec-kit-guide.md`](./contributor-spec-kit-guide.md) |

**Phase exit:** Every later task can be built, tested, previewed, and reviewed without ad-hoc setup.

### P5 — GamePad Base Engine and Game Development Kit (GDK)

**Goal:** Deliver the reusable shared/base engine as a first-class platform product, independent of any one category or game.

| ID | Leaf task | Depends on | Effort | Status | Exit evidence / Verified Artifact |
|---|---|---|---:|:---:|---|
| P5-01 | Define engine package boundaries and public API surface | P3-06 | S | **DONE** | Package spec in [`base-engine-spec.md`](./base-engine-spec.md) |
| P5-02 | Implement game manifest and registry contract | P5-01 | S | **DONE** | Multi-category registry in [`packages/game-engine/src/gdk-registry.ts`](../../packages/game-engine/src/gdk-registry.ts) |
| P5-03 | Implement capability declaration and compatibility validation | P5-02 | S | **DONE** | Capability validator in [`packages/game-engine/src/capabilities.ts`](../../packages/game-engine/src/capabilities.ts) |
| P5-04 | Implement configuration schema registration and validation | P5-02 | S | **DONE** | Config validator in [`packages/game-engine/src/configuration.ts`](../../packages/game-engine/src/configuration.ts) |
| P5-05 | Implement engine lifecycle: load, initialize, ready, start, pause, resume, finish, dispose | P5-01 | S | **DONE** | Lifecycle controller in [`packages/game-engine/src/base-lifecycle.ts`](../../packages/game-engine/src/base-lifecycle.ts) |
| P5-06 | Implement generic game state envelope and versioning | P5-01 | S | **DONE** | State envelope manager in [`packages/game-engine/src/state-envelope.ts`](../../packages/game-engine/src/state-envelope.ts) |
| P5-07 | Implement command/action contract and validation result format | P5-06 | S | **DONE** | Command runner & validation in [`packages/game-engine/src/reducer-runner.ts`](../../packages/game-engine/src/reducer-runner.ts) |
| P5-08 | Implement deterministic reducer/resolution adapter interface | P5-07 | S | **DONE** | Reducer runner in [`packages/game-engine/src/reducer-runner.ts`](../../packages/game-engine/src/reducer-runner.ts) |
| P5-09 | Implement event emission/subscription contract | P5-06 | S | **DONE** | Event emitter in [`packages/game-engine/src/event-emitter.ts`](../../packages/game-engine/src/event-emitter.ts) |
| P5-10 | Implement participant/seat abstraction without card-specific assumptions | P5-01 | S | **DONE** | Seat manager & grace timers in [`packages/game-engine/src/seating.ts`](../../packages/game-engine/src/seating.ts) |
| P5-11 | Implement scoring/result adapter contracts | P5-07 | S | **DONE** | Scoring adapter in [`packages/game-engine/src/scoring-adapter.ts`](../../packages/game-engine/src/scoring-adapter.ts) |
| P5-12 | Implement renderer adapter contract and DOM/canvas host integration | P5-01, P2-14 | S | **DONE** | Render adapter in [`packages/game-engine/src/render-adapter.ts`](../../packages/game-engine/src/render-adapter.ts) |
| P5-13 | Implement plugin/extension registration with version compatibility | P5-02 | S | **DONE** | Plugin registry in [`packages/game-engine/src/extensions.ts`](../../packages/game-engine/src/extensions.ts) |
| P5-14 | Implement engine test harness and fake clock/randomness injection | P5-05–P5-13 | S | **DONE** | Test harness in [`packages/game-engine/src/test-harness.ts`](../../packages/game-engine/src/test-harness.ts) |
| P5-15 | Implement sample reference game demonstrating the complete contract | P5-14 | S | **DONE** | Reference game in [`packages/game-engine/src/reference-game/index.ts`](../../packages/game-engine/src/reference-game/index.ts) |
| P5-16 | Generate GDK documentation, templates, and new-game checklist | P5-15 | S | **DONE** | Developer guide in [`gdk-developer-guide.md`](./gdk-developer-guide.md) |
| P5-17 | Add compatibility tests and semantic versioning policy | P5-16 | S | **DONE** | GDK test suite in [`packages/game-engine/tests/gdk-compatibility.test.ts`](../../packages/game-engine/tests/gdk-compatibility.test.ts) |

**Phase exit:** A small reference game can be registered, configured, initialized, played through validated actions, scored, tested, and rendered without depending on card/puzzle/kids domain logic.

### P6 — Identity, player profile, and account security

**Goal:** Establish one trusted identity across all GamePad experiences.

| ID | Leaf task | Depends on | Effort | Status | Exit evidence / Verified Artifact |
|---|---|---|---:|:---:|---|
| P6-01 | Define internal user ID and external identity mapping schema | P3-03 | S | **DONE** | Schema spec in [`identity-schema-spec.md`](./identity-schema-spec.md) |
| P6-02 | Implement Google OAuth authorization-code/credential verification server-side | P6-01 | S | **DONE** | Server verification in [`workers/api/src/auth.ts`](../../workers/api/src/auth.ts) |
| P6-03 | Implement session/token issuance, rotation, expiry, and revocation | P6-02 | S | **DONE** | Session security in [`identity-schema-spec.md`](./identity-schema-spec.md) |
| P6-04 | Implement profile creation and unique display-name policy | P6-03 | S | **DONE** | Profile rules in [`identity-schema-spec.md`](./identity-schema-spec.md) |
| P6-05 | Implement account recovery and provider-linking rules | P6-03 | S | **DONE** | Cross-device recovery in [`workers/api/src/db.ts`](../../workers/api/src/db.ts) |
| P6-06 | Implement player settings, avatar, locale, and preferences | P6-04 | S | **DONE** | Profile patch API in [`workers/api/src/index.ts`](../../workers/api/src/index.ts) |
| P6-07 | Implement account suspension, moderation flags, and risk state | P6-04 | S | **DONE** | Account status model in [`identity-schema-spec.md`](./identity-schema-spec.md) |
| P6-08 | Define parent/guardian and child-profile authorization model | P6-04 | S | **DONE** | Child safety model in [`child-profile-auth-model.md`](./child-profile-auth-model.md) |
| P6-09 | Implement auth UI, account state, and cross-device sign-in flow | P6-02–P6-06 | S | **DONE** | E2E auth flow in [`apps/web/public/session-store.js`](../../apps/web/public/session-store.js) |
| P6-10 | Enforce authenticated identity on competitive and persistent write APIs | P6-03 | S | **DONE** | Auth enforcement tests in [`workers/api/tests/identity-security.test.ts`](../../workers/api/tests/identity-security.test.ts) |

**Phase exit:** Persistent scores, match participation, and competitive actions are always attached to a verified internal GamePad identity. Google is an identity provider, not the database primary key.

### P7 — Public site, unified PWA shell, and design system

**Goal:** Establish the two-domain product experience before game-specific UI.

| ID | Leaf task | Depends on | Effort | Status | Exit evidence / Verified Artifact |
|---|---|---|---:|:---:|---|
| P7-01 | Define design tokens, typography, spacing, color, motion, and themes | P1-11, P3-14 | S | **DONE** | Design system spec in [`design-system-spec.md`](./design-system-spec.md) & CSS tokens in [`apps/web/src/index.css`](../../apps/web/src/index.css) |
| P7-02 | Implement accessible shared component primitives | P7-01 | S | **DONE** | Component primitives in [`apps/web/src/components/primitives/`](../../apps/web/src/components/primitives/) & tests in [`apps/web/tests/primitives.test.ts`](../../apps/web/tests/primitives.test.ts) |
| P7-03 | Implement marketing-site application shell and responsive layout | P7-01 | S | **DONE** | Dedicated marketing shell in [`apps/web/landing.html`](../../apps/web/landing.html) |
| P7-04 | Implement landing, about, category, and SEO metadata templates | P7-03 | S | **DONE** | SEO metadata & JSON-LD schema in [`apps/web/landing.html`](../../apps/web/landing.html) |
| P7-05 | Implement play-app shell and category-aware navigation | P7-01 | S | **DONE** | Universal category navigation & bottom bar in [`apps/web/index.html`](../../apps/web/index.html) & [`apps/web/src/games/lobby.ts`](../../apps/web/src/games/lobby.ts) |
| P7-06 | Implement route structure for /card-games, /bhaabi, /kids, /puzzle, and future categories | P7-05 | S | **DONE** | Route mapping in [`apps/web/src/games/lobby.ts`](../../apps/web/src/games/lobby.ts) & [`apps/web/vite.config.ts`](../../apps/web/vite.config.ts) |
| P7-07 | Implement game catalogue cards, filters, search, and game detail entry | P7-05 | S | **DONE** | Category filter tabs and Merge Rush #1 priority catalogue cards in [`apps/web/index.html`](../../apps/web/index.html) |
| P7-08 | Implement responsive viewport/orientation and immersive gameplay host | P7-05 | S | **DONE** | Universal Game Arena host with pure DOM/SVG Merge Rush engine in [`apps/web/play.html`](../../apps/web/play.html) |
| P7-09 | Implement install prompt, manifest, service worker, and safe update flow | P7-05 | S | **DONE** | PWA manager & safe update flow in [`apps/web/src/components/pwa-prompt.ts`](../../apps/web/src/components/pwa-prompt.ts) & tests |
| P7-10 | Implement offline fallback and per-category caching policies | P7-09 | S | **DONE** | Offline fallback in [`apps/web/offline.html`](../../apps/web/offline.html) and caching rules in [`apps/web/vite.config.ts`](../../apps/web/vite.config.ts) |
| P7-11 | Implement accessibility, reduced motion, keyboard, touch, and screen-reader checks | P7-02, P7-08 | S | **DONE** | WCAG 2.1 AAA focus rings, reduced-motion css, ARIA roles & keyboard controls verified in [`apps/web/tests/pwa-and-states.test.ts`](../../apps/web/tests/pwa-and-states.test.ts) |
| P7-12 | Implement shared loading, error, empty, reconnect, and maintenance states | P7-05 | S | **DONE** | Shared UI state components in [`apps/web/src/components/primitives/states.ts`](../../apps/web/src/components/primitives/states.ts) & tests |

**Phase exit:** The two product surfaces exist as a coherent, responsive experience, with no individual game required to prove the shell. (PHASE P7 COMPLETE).

### P8 — Rooms, seats, multiplayer sessions, and realtime transport

**Goal:** Provide generic room/session infrastructure that obeys game-declared capabilities.

| ID | Leaf task | Depends on | Effort | Status | Exit evidence / Verified Artifact |
|---|---|---|---:|:---:|---|
| P8-01 | Implement room entity and lifecycle state machine | P3-04, P6-10 | S | **DONE** | Room lifecycle state machine in [`packages/game-engine/src/rooms/room-state-machine.ts`](../../packages/game-engine/src/rooms/room-state-machine.ts) & tests |
| P8-02 | Implement room creation from a validated game manifest/config | P8-01, P5-04 | S | **DONE** | Manifest validation and room creation in [`room-state-machine.ts`](../../packages/game-engine/src/rooms/room-state-machine.ts) & [`room-service.ts`](../../workers/api/src/rooms/room-service.ts) |
| P8-03 | Implement unique room code generation and expiry policy | P8-01 | XS | **DONE** | Unambiguous 6-char code generator and normalizer in [`packages/game-engine/src/rooms/room-code.ts`](../../packages/game-engine/src/rooms/room-code.ts) |
| P8-04 | Implement signed/shareable invitation links and join-by-code | P8-03 | S | **DONE** | Shareable invitation generator in [`room-code.ts`](../../packages/game-engine/src/rooms/room-code.ts) and `/api/rooms/join` API |
| P8-05 | Implement fixed and configurable seat allocation | P8-02, P5-03 | S | **DONE** | Seat allocation, preferred seat selection, and 2v2 partner team assignments in [`room-state-machine.ts`](../../packages/game-engine/src/rooms/room-state-machine.ts) |
| P8-06 | Implement join/leave, duplicate session, and capacity enforcement | P8-05 | S | **DONE** | Duplicate session reconnection and capacity overflow guards in [`room-state-machine.ts`](../../packages/game-engine/src/rooms/room-state-machine.ts) & tests |
| P8-07 | Implement host permissions, room settings, start and close actions | P8-06 | S | **DONE** | Host-only start, close, add bot, remove bot, and automated host transfer in [`room-state-machine.ts`](../../packages/game-engine/src/rooms/room-state-machine.ts) |
| P8-08 | Implement ready state and start-condition validation | P8-07 | S | **DONE** | Ready state toggles and start gate validation in [`room-state-machine.ts`](../../packages/game-engine/src/rooms/room-state-machine.ts) & `/api/rooms/:id/ready` |
| P8-09 | Implement authoritative realtime room transport selected by ADR | P2-14, P8-01 | S | **DONE** | Realtime room state and event sequence transport in [`workers/api/src/rooms/gamepad-room.ts`](../../workers/api/src/rooms/gamepad-room.ts) & `/api/rooms` |
| P8-10 | Implement reconnect, heartbeat, timeout, and seat recovery | P8-09 | S | **DONE** | 10s grace period timeout with AI bot proxy substitution and seat recovery in [`room-state-machine.ts`](../../packages/game-engine/src/rooms/room-state-machine.ts) |
| P8-11 | Implement public room discovery and private-room access control | P8-04, P8-09 | S | **DONE** | Public room discovery (`GET /api/rooms`) and private access code verification in [`workers/api/src/rooms/router.ts`](../../workers/api/src/rooms/router.ts) |
| P8-12 | Implement room UI, waiting lobby, invite/share controls, and seat states | P7-05, P8-02–P8-08 | S | **DONE** | Visual room lobby UI and client controller in [`apps/web/src/rooms/`](../../apps/web/src/rooms/) (`room-client.ts`, `room-lobby-view.ts`) |
| P8-13 | Implement multiple matches within a persistent room where supported | P8-01, P8-09 | S | **DONE** | Persistent room lifecycle, matchCount increment, and rematch lobby transition in [`room-state-machine.ts`](../../packages/game-engine/src/rooms/room-state-machine.ts) |

**Phase exit:** Different games can create rooms using their own declared capacity/mode constraints without platform special cases. (PHASE P8 COMPLETE).

### P9 — Category engine framework and category engines

**Goal:** Build separate specialized engines on the GamePad Base Engine.

| ID | Leaf task | Depends on | Effort | Status | Exit evidence / Verified Artifact |
|---|---|---|---:|:---:|---|
| P9-00 | Refactor cross-screen navigation into unified reusable platform shell components (`<gamepad-header>`, `<gamepad-bottom-nav>`, `<gamepad-drawer>`) | P7-05 | S | **DONE** | Cross-screen audit in [`docs/audits/platform-shell-navigation-audit.md`](../audits/platform-shell-navigation-audit.md), Web Components in [`apps/web/src/components/shell/`](../../apps/web/src/components/shell/), tests in [`apps/web/tests/shell-components.test.ts`](../../apps/web/tests/shell-components.test.ts), all 14 HTML templates migrated & verified on Cloudflare Staging |
| P9-01 | Define category-engine package and extension lifecycle | P5-17 | S | **DONE** | Category engine lifecycle contracts in [`packages/shared/src/contracts/categories.ts`](../../packages/shared/src/contracts/categories.ts) & [`BaseCategoryEngine`](../../packages/game-engine/src/categories/category-engine-base.ts) |
| P9-02 | Implement category engine registration and compatibility checks | P9-01 | S | **DONE** | Semantic major GDK compatibility & category registry in [`CategoryEngineRegistry`](../../packages/game-engine/src/categories/category-registry.ts) & tests in [`packages/game-engine/tests/category-engine.test.ts`](../../packages/game-engine/tests/category-engine.test.ts) |
| P9-03 | Implement card-engine deck, card, hand, rank, suit, and shuffle primitives | P9-01 | S | **DONE** | Standard/custom decks, Fisher-Yates PRNG shuffle & hand sorting in [`packages/game-engine/src/categories/card/deck.ts`](../../packages/game-engine/src/categories/card/deck.ts) & tests in [`category-card-engine.test.ts`](../../packages/game-engine/tests/category-card-engine.test.ts) |
| P9-04 | Implement card-engine dealing, turn order, trick/round, and team abstractions | P9-03 | S | **DONE** | Round-robin/batch dealing, clockwise/counter-clockwise turns, trick resolution, and 2v2 partner teams in [`flow.ts`](../../packages/game-engine/src/categories/card/flow.ts) |
| P9-05 | Implement card-engine hidden-information and legal-move validation contracts | P9-03 | S | **DONE** | Hidden-information state projection in [`secrecy.ts`](../../packages/game-engine/src/categories/card/secrecy.ts), suit-following validation in [`validator.ts`](../../packages/game-engine/src/categories/card/validator.ts), & [`CardCategoryEngine`](../../packages/game-engine/src/categories/card/card-engine.ts) |
| P9-06 | Implement puzzle-engine board/grid/graph abstraction | P9-01 | S | **DONE** | 2D matrix, BFS graph pathfinding, and tile shift/merge line primitives in [`packages/game-engine/src/categories/puzzle/board.ts`](../../packages/game-engine/src/categories/puzzle/board.ts) |
| P9-07 | Implement puzzle-engine move validation, completion, hints, and difficulty contracts | P9-06 | S | **DONE** | Move validation, undo/redo history, progressive hints, and difficulty multipliers in [`puzzle-engine.ts`](../../packages/game-engine/src/categories/puzzle/puzzle-engine.ts) & tests in [`category-puzzle-engine.test.ts`](../../packages/game-engine/tests/category-puzzle-engine.test.ts) |
| P9-08 | Implement kids-engine learning-objective, level, activity, and assessment contracts | P9-01 | S | **DONE** | Learning objectives, 1-3 positive reinforcement stars, and skill mastery assessment in [`packages/game-engine/src/categories/kids/kids-contracts.ts`](../../packages/game-engine/src/categories/kids/kids-contracts.ts) |
| P9-09 | Implement kids-engine age band, accessibility, parent/guardian policy hooks | P9-08, P6-08 | S | **DONE** | Age bands ('4-6', '7-9', '10-12'), parent gate arithmetic challenge, and zero-monetization policy hooks in [`kids-engine.ts`](../../packages/game-engine/src/categories/kids/kids-engine.ts) |
| P9-10 | Implement trivia/quiz category contract as a future-ready reference | P9-01 | S | **DONE** | Timed question rounds, fast-finger bonus, streak multipliers, and client-side answer secrecy masking in [`packages/game-engine/src/categories/trivia/trivia-engine.ts`](../../packages/game-engine/src/categories/trivia/trivia-engine.ts) |
| P9-11 | Implement category-specific configuration schema registration | P9-03, P9-06, P9-08 | S | **DONE** | Declarative schemas (`CardCategorySchema`, `PuzzleCategorySchema`, `KidsCategorySchema`, `TriviaCategorySchema`) & [`CategorySchemaRegistry`](../../packages/game-engine/src/categories/schemas.ts) |
| P9-12 | Implement category engine documentation and starter templates | P9-11 | S | **DONE** | Category engine guide in [`category-engines.md`](./category-engines.md) & starter manifests in [`packages/game-engine/src/categories/templates/starter-templates.ts`](../../packages/game-engine/src/categories/templates/starter-templates.ts) |

**Phase exit:** Card, puzzle, kids, and trivia mechanics are distinct packages with shared base contracts and no forced common mechanics. (PHASE P9 COMPLETE).

### P10 — Match events, logs, replay, AI players, and communication

**Goal:** Build platform-wide capabilities around authoritative matches.

| ID | Leaf task | Depends on | Effort | Status | Exit evidence |
|---|---|---|---:|---|---|
| P10-01 | Implement append-only match event envelope and sequence ordering | P3-09, P8-09 | S | **DONE** | Event ordering & tamper-evident FNV-1a hash chaining in [`event-log.ts`](../../packages/game-engine/src/matches/event-log.ts) & [`match-events-persistence.test.ts`](../../packages/game-engine/tests/match-events-persistence.test.ts) |
| P10-02 | Persist authoritative actions and state transitions | P10-01 | S | **DONE** | In-memory & D1 durable stores in [`event-log.ts`](../../packages/game-engine/src/matches/event-log.ts) & verified in [`match-events-persistence.test.ts`](../../packages/game-engine/tests/match-events-persistence.test.ts) |
| P10-03 | Implement periodic state snapshots and restore | P10-02 | S | **DONE** | Periodic snapshot interval & fast restore manager in [`snapshots.ts`](../../packages/game-engine/src/matches/snapshots.ts) & [`match-events-persistence.test.ts`](../../packages/game-engine/tests/match-events-persistence.test.ts) |
| P10-04 | Implement match result finalization and immutable result record | P10-02 | S | **DONE** | Immutable finalizer and `ERR_MATCH_FINALIZED` guard in [`finalizer.ts`](../../packages/game-engine/src/matches/finalizer.ts) & [`match-events-persistence.test.ts`](../../packages/game-engine/tests/match-events-persistence.test.ts) |
| P10-05 | Implement deterministic replay reader and event timeline | P10-03 | S | **DONE** | Deterministic timeline scrubber and step forward/backward in [`replay.ts`](../../packages/game-engine/src/matches/replay.ts) & [`match-events-persistence.test.ts`](../../packages/game-engine/tests/match-events-persistence.test.ts) |
| P10-06 | Implement exportable JSONL logs with redaction/access control | P10-01 | S | **DONE** | JSONL stream exporter with spectator hand redaction and integrity verification in [`jsonl-exporter.ts`](../../packages/game-engine/src/matches/jsonl-exporter.ts) & [`match-events-persistence.test.ts`](../../packages/game-engine/tests/match-events-persistence.test.ts) |
| P10-07 | Implement AI participant interface and server-side bot execution | P5-10, P8-09 | S | **DONE** | Autonomous server bot participant and simulated latency in [`bot-interface.ts`](../../packages/game-engine/src/ai/bot-interface.ts) & [`match-ai-bots.test.ts`](../../packages/game-engine/tests/match-ai-bots.test.ts) |
| P10-08 | Implement game-specific strategy/difficulty adapter contract | P10-07, P9-01 | S | **DONE** | Card & puzzle heuristics across Novice, Intermediate, Expert in [`bot-strategies.ts`](../../packages/game-engine/src/ai/bot-strategies.ts) & [`match-ai-bots.test.ts`](../../packages/game-engine/tests/match-ai-bots.test.ts) |
| P10-09 | Implement bot turn scheduling, timeout, and fallback behavior | P10-07 | S | **DONE** | Turn delay scheduler and 10s fallback grace period in [`bot-scheduler.ts`](../../packages/game-engine/src/ai/bot-scheduler.ts) & [`match-ai-bots.test.ts`](../../packages/game-engine/tests/match-ai-bots.test.ts) |
| P10-10 | Implement text chat as a separate communication stream | P8-09 | S | **DONE** | Decoupled room chat stream with burst rate limiting in [`chat-service.ts`](../../packages/game-engine/src/communication/chat-service.ts) & [`match-communication-safety.test.ts`](../../packages/game-engine/tests/match-communication-safety.test.ts) |
| P10-11 | Implement voice-message recording, upload, metadata, and playback | P10-10 | S | **DONE** | 15s/256KB voice note contracts and 7-day retention in [`voice-notes.ts`](../../packages/game-engine/src/communication/voice-notes.ts) & [`match-communication-safety.test.ts`](../../packages/game-engine/tests/match-communication-safety.test.ts) |
| P10-12 | Implement live audio signaling/room membership using selected WebRTC architecture | P2-10, P8-09 | S | **DONE** | Live audio signaling coordinator & speaking indicators in [`webrtc-signaling.ts`](../../packages/game-engine/src/communication/webrtc-signaling.ts) & [`match-communication-safety.test.ts`](../../packages/game-engine/tests/match-communication-safety.test.ts) |
| P10-13 | Implement mute, block, report, moderation, and retention controls | P10-10–P10-12 | S | **DONE** | Profanity filtering, mute/block sets, and report queue in [`moderation.ts`](../../packages/game-engine/src/communication/moderation.ts) & [`match-communication-safety.test.ts`](../../packages/game-engine/tests/match-communication-safety.test.ts) |
| P10-14 | Implement in-game context menu and communication overlays | P7-08, P10-10 | S | **DONE** | Native `<gamepad-communication-overlay>` component in [`communication-overlay.ts`](../../apps/web/src/components/shell/communication-overlay.ts) & [`communication-and-replay-components.test.ts`](../../apps/web/tests/communication-and-replay-components.test.ts) |
| P10-15 | Implement match log viewer and replay UI | P10-05, P7-08 | S | **DONE** | Native `<gamepad-replay-viewer>` component in [`replay-viewer.ts`](../../apps/web/src/components/shell/replay-viewer.ts) & [`communication-and-replay-components.test.ts`](../../apps/web/tests/communication-and-replay-components.test.ts) |

**Phase exit:** A match can be audited and replayed; AI participants are server-side; communication is separated from game-state authority and has moderation/privacy controls. (PHASE P10 COMPLETE).

### P11 — Game implementations and category experiences

**Goal:** Prove that the platform and engines can host diverse games without bespoke platform rewrites.

| ID | Leaf task | Depends on | Effort | Status | Exit evidence |
|---|---|---|---:|---|---|
| P11-01 | Define card-game implementation template and acceptance suite | P9-12 | S | **DONE** | Card game template adapter in [`card-game-template.ts`](../../packages/game-engine/src/categories/card/card-game-template.ts) & [`category-card-template.test.ts`](../../packages/game-engine/tests/category-card-template.test.ts) |
| P11-02 | Document and verify Bhaabi Dhola rules, variants, seating, scoring, and penalties | P1, P9-04 | S | **DONE** | Official Bhaabi specification in [`bhaabi-dhola-rules.md`](./games/bhaabi-dhola-rules.md) |
| P11-03 | Implement Bhaabi Dhola game adapter/rules/state machine | P11-02 | S | **DONE** | Authoritative Bhaabi state machine, ♠A invariant, and Thoka resolution in [`rules.ts`](../../packages/game-engine/src/games/bhaabi/rules.ts) & [`bhaabi-dhola.test.ts`](../../packages/game-engine/tests/bhaabi-dhola.test.ts) |
| P11-04 | Implement Bhaabi game configuration and allowed player-count validation | P11-03 | S | **DONE** | 3–6 player validation and turn guards in [`validation.ts`](../../packages/game-engine/src/games/bhaabi/validation.ts) & [`bhaabi-dhola.test.ts`](../../packages/game-engine/tests/bhaabi-dhola.test.ts) |
| P11-05 | Implement Bhaabi gameplay renderer and responsive table UI | P11-03, P7-08 | S | **DONE** | Interactive felt table, bot scheduler, sound synthesis, and Thoka banners in [`card-table.html`](../../apps/web/card-table.html) & [`bhaabi.ts`](../../apps/web/src/games/bhaabi.ts) |
| P11-06 | Implement Bhaabi bot strategy levels | P11-03, P10-08 | S | **DONE** | Tiered heuristics (short-suit clearing, Thoka liability dump) in [`bot-strategies.ts`](../../packages/game-engine/src/ai/bot-strategies.ts) & [`bhaabi-dhola.test.ts`](../../packages/game-engine/tests/bhaabi-dhola.test.ts) |
| P11-07 | Implement Rung-style fixed four-player card game as a separate game adapter (Coming Soon / Deferred) | P9-04, P8-05 | S | Coming Soon | Fixed-seat game tests (Coming Soon) |
| P11-08 | Implement GridLock as a puzzle-engine game adapter | P9-07 | S | To Do | GridLock adapter tests |
| P11-09 | Implement a matching game as the first kids-engine reference | P9-08 | S | To Do | Matching game tests |
| P11-10 | Implement an age-aware story/comprehension game reference | P9-08 | S | To Do | Assessment flow tests |
| P11-11 | Verify all reference games use the same identity, rooms where relevant, events, results, and analytics contracts | P11-03–P11-10 | S | To Do | Cross-game integration report |
| P11-12 | Measure new-game onboarding effort against GDK target | P11-11 | XS | To Do | New-game effort report |
| P11-13 | Brand & game icon integration: evaluate and adopt SVG brand icon pack from docs/brand/gamepad-brand-icon-pack-v3 across game cards, hubs, and HUD to replace emoji icons | P11-05, P7-08 | S | To Do | Icon pack integration & UI asset verification |

> [!NOTE]
> **Rung (Court Piece) Status:** Kept as "Coming Soon" in the UI and roadmap to focus immediate platform delivery on 4-player Bhaabi Dhola.
> **Brand & Game Icons Integration:** Individual game emoji icons will be upgraded across game cards, category hubs, and HUDs using the official dark-first SVG brand icon pack located in `docs/brand/gamepad-brand-icon-pack-v3`.

**Phase exit:** At least one real game in each initial category proves the architecture. Card-specific mechanics do not leak into puzzle/kids engines; puzzle/kids logic does not leak into the base engine.

### P12 — Player progression, social, economy, referrals, and competitions

**Goal:** Deliver a safe shared engagement layer without gambling mechanics.

| ID | Leaf task | Depends on | Effort | Exit evidence |
|---|---|---|---:|---|
| P12-01 | Define separate score, play-credit, and promotional reward ledgers | P3-10 | S | Ledger model |
| P12-02 | Implement immutable credit transaction ledger and balance projection | P12-01 | S | Ledger tests |
| P12-03 | Implement game points, XP/progression, streaks, and achievement events | P10-04 | S | Progression tests |
| P12-04 | Implement global and game/category-specific leaderboards | P10-04, P12-03 | S | Ranking tests |
| P12-05 | Implement shareable match result cards and deep links | P7-05, P10-04 | S | Share flow tests |
| P12-06 | Implement friend invitations and referral attribution | P6-04, P12-05 | S | Referral tests |
| P12-07 | Implement WhatsApp share templates and community entry points | P12-05 | XS | WhatsApp UX tests |
| P12-08 | Implement non-cashable play-credit purchase flow with payment verification | P12-02 | S | Payment reconciliation tests |
| P12-09 | Implement reward eligibility rules and abuse/fraud checks | P12-01, P6-07, P10-04 | S | Reward eligibility tests |
| P12-10 | Define legal/compliance gate for any cashable prize or promotional reward | P1-14 | S | Written approval checklist |
| P12-11 | Implement sponsored/skill competition framework only after compliance approval | P12-04, P12-09, P12-10 | S | Competition tests |
| P12-12 | Implement wallet/reward UI with clear non-cashable vs cashable labels | P12-01–P12-11 | S | Economy UX E2E |
| P12-13 | Implement child-profile separation from adult wallet, referrals, and cash rewards | P6-08, P12-12 | S | Child safety tests |

**Phase exit:** Player progression is shared across games; credit and reward balances are auditable and separated; no wagering or chance-based paid play is introduced.

### P13 — Admin, content operations, analytics, security, quality, and launch

**Goal:** Make the complete platform operable, measurable, secure, and releasable.

| ID | Leaf task | Depends on | Effort | Exit evidence |
|---|---|---|---:|---|
| P13-01 | Define admin roles and least-privilege permission matrix | P3-12 | XS | RBAC matrix |
| P13-02 | Implement game/category/configuration administration | P5-04, P13-01 | S | Admin config tests |
| P13-03 | Implement player, room, match, and moderation operations views | P6, P8, P10, P13-01 | S | Operations console |
| P13-04 | Implement game content and kids content publishing workflow | P9, P13-02 | S | Editorial workflow |
| P13-05 | Implement analytics event taxonomy and privacy rules | P3-09 | S | Analytics schema |
| P13-06 | Implement platform/game/category dashboards and funnel metrics | P13-05 | S | Analytics dashboard |
| P13-07 | Conduct threat modeling and security review of auth, rooms, actions, logs, and rewards | P3-12, P6, P8, P10, P12 | S | Security findings |
| P13-08 | Test rate limits, replay attacks, duplicate actions, room-code abuse, bot abuse, and reward fraud | P13-07 | S | Abuse test report |
| P13-09 | Test privacy, child safety, moderation, and data retention controls | P10-13, P12-13 | S | Safety verification |
| P13-10 | Test mobile browser/device matrix, PWA install, offline modes, and responsive layouts | P7, P11 | S | Device QA report |
| P13-11 | Run load/soak tests for room concurrency, event persistence, and reconnect storms | P8, P10 | S | Capacity report |
| P13-12 | Verify backups, restore, migration rollback, and incident recovery | P4-08, P10-03 | S | Recovery drill |
| P13-13 | Complete legal/payment review for launch geography and all reward mechanics | P12-10 | S | Launch compliance sign-off |
| P13-14 | Establish production observability, alerts, dashboards, and incident runbooks | P4-09, P13-05 | S | Operations readiness |
| P13-15 | Run end-to-end acceptance across marketing site, PWA, identity, rooms, category engines, games, and rewards | P7–P13 | S | Release acceptance report |
| P13-16 | Deploy staged release, validate smoke tests, and approve production rollout | P13-07–P13-15 | S | Release record |
| P13-17 | Post-launch review and prioritized remediation DAG | P13-16 | XS | Stabilization backlog |

**Phase exit:** Production readiness is demonstrated with security, privacy, performance, recovery, operational, and product acceptance evidence.

### P14 — Creator platform, GDevelop templates, and AI Game Studio

**Goal:** Add user-generated games without replacing the existing GamePad engines or compromising the platform's security boundaries. Support both visual/no-code creation through optional GDevelop integration and conversational AI-assisted creation through reusable agents, tools, and skills. Both paths publish into the shared GamePad catalogue.

**Dependencies:** P3 platform contracts; P4 delivery/sandbox foundation; P5 Base Engine/GDK; P6 creator identity/permissions; P7 PWA/catalogue shell; P10 agent-native tools and audit/event foundations; P13 security, moderation, operations, and launch controls. Product discovery and isolated prototypes may begin earlier, but public publishing depends on the relevant security and moderation gates.

| ID | Leaf task | Depends on | Effort | Status | Exit evidence / Verified Artifact |
|---|---|---|---:|:---:|---|
| P14-01 | Create creator-platform product spec: audiences, journeys, template/remix model, AI creation, KPIs, and non-goals | P1, owner approval | S | **To Do** | Spec Kit feature spec |
| P14-02 | Define creator project, engine adapter, template provenance, version, license, remix permission, and published-build contracts | P3, P14-01 | S | **To Do** | Versioned contracts and ADR |
| P14-03 | Evaluate GDevelop and Phaser AE integration boundaries, versions, licenses, APIs/CLI, cloud-service dependencies, agent interoperability, asset/tool access, and self-hosting/portability limits | P2, P14-01 | S | **To Do** | Engine and external-service integration assessment |
| P14-04 | Build a bounded GDevelop web-editor integration spike using GamePad identity/project handoff; do not fork or rebrand before evidence | P14-03, P6 | S | **To Do** | Working isolated editor proof and gap report |
| P14-05 | Prove GDevelop export/build packaging and isolated GamePad playback without requiring the editor at runtime | P14-03, P4, P7 | S | **To Do** | Reproducible build and sandboxed playback proof |
| P14-06 | Define template intake, license/asset provenance review, moderation, attribution, and remix eligibility workflow | P14-01, P14-02, P13 | S | **To Do** | Template governance spec/checklist |
| P14-07 | Create 5–10 original GDevelop templates covering distinct game mechanics and document their assets/licenses | P14-04, P14-06 | M | **To Do** | Reviewed GamePad template collection |
| P14-08 | Implement creator project storage, template forking, ownership, version history, and remix lineage | P14-02, P6, P4 | S | **To Do** | Project service and tests |
| P14-09 | Implement creator asset upload/processing with quotas, validation, scanning, and provenance | P14-02, P4, P13 | S | **To Do** | Secure asset pipeline |
| P14-10 | Implement engine adapter registry and GDevelop project/export adapter | P14-02, P14-05 | S | **To Do** | Adapter contract and integration tests |
| P14-11 | Define AI Game Studio architecture: adaptive discovery and versioned GDD, hosted agents, bring-your-own-agent/local workspace, orchestration, approval checkpoints, and agent boundaries | P14-01, P14-02, GP-ADR-013 | S | **To Do** | AI Studio, GDD, and BYOA architecture spec |
| P14-12 | Define typed creator tools, capability discovery, creative asset-tool interfaces, and approved WebMCP/Remote MCP operations; assess a scoped GamePad CLI for local agents | P14-11, P10, P6 | S | **To Do** | Tool schemas, CLI scope, auth tests, audit events |
| P14-13 | Create portable, versioned agent skills/instructions for discovery/GDD, template selection, GDevelop, Phaser, creative assets, testing, publishing, and Kids safety | P14-11, P14-12 | S | **To Do** | Agent skill packages with fixtures/evaluation tests |
| P14-14 | Implement isolated agent workspace and constrained patch/build/test/preview tool execution | P14-11, P14-12, P4, P13 | S | **To Do** | Disposable sandbox and security test report |
| P14-15 | Prototype adaptive discovery → approved GDD → agent build → creative asset use → preview/playtest, including one hosted-agent and one bounded BYOA/local-agent path where feasible | P14-13, P14-14 | S | **To Do** | End-to-end AI/BYOA creation demo with recorded evidence |
| P14-16 | Implement creator preview, build validation, publish request, moderation state, and immutable release artifacts | P14-05, P14-08, P14-10, P13 | S | **To Do** | Publish pipeline and lifecycle tests |
| P14-17 | Integrate public creator/template/game pages into the shared GamePad catalogue with attribution and reporting | P7, P14-02, P14-16 | S | **To Do** | Catalogue and creator-page E2E |
| P14-18 | Implement remix permissions, source attribution, lineage display, and opt-in template sharing | P14-06, P14-08, P14-17 | S | **To Do** | Remix/provenance E2E |
| P14-19 | Run end-to-end tests for template → fork → edit → preview → publish → play → remix across GDevelop and AI-assisted paths | P14-07, P14-15–P14-18 | S | **To Do** | Creator journey acceptance report |
| P14-20 | Complete sandbox escape, origin isolation, asset abuse, agent permission, child safety, quota, and moderation review | P14-09, P14-14, P14-16–P14-19, P13 | S | **To Do** | Security/safety sign-off |

**Phase exit:** A user can start from an approved template or create/modify a supported game with an AI agent, preview and validate it, publish a versioned build into GamePad, and allow others to remix it under explicit permissions. The published game runs in an isolated execution context and cannot access privileged platform services. GDevelop remains optional; existing GamePad-native games continue to use the Base/Category Engine architecture.

## 5. Initial Spec Kit feature backlog

Use one Spec Kit feature directory per bounded capability. Proposed sequence:

| Spec ID | Feature | Main dependencies |
|---|---|---|
| 001 | Product vision, platform scope, and experience map | P0 |
| 002 | OSS foundation and architecture decisions | 001 |
| 003 | Platform domain model and shared contracts | 002 |
| 004 | Monorepo foundation and delivery pipeline | 003 |
| 005 | GamePad Base Engine and GDK | 003, 004 |
| 006 | Identity and player profiles | 003, 004 |
| 007 | Marketing site and unified PWA shell | 003, 004 |
| 008 | Room and multiplayer session platform | 005, 006 |
| 009 | Category engine framework | 005 |
| 010 | Card category engine | 008, 009 |
| 011 | Puzzle category engine | 009 |
| 012 | Kids category engine and guardian controls | 006, 009 |
| 013 | Match event log, snapshots, and replay | 005, 008 |
| 014 | AI/computer player service | 005, 008 |
| 015 | In-game chat and voice capabilities | 008 |
| 016 | Player progression, leaderboard, and achievements | 006, 013 |
| 017 | Wallet, play credits, and reward ledger | 006, 013 |
| 018 | Social, referrals, WhatsApp sharing, and communities | 006, 007 |
| 019 | Bhaabi Dhola game implementation | 010, 013, 014 |
| 020 | Rung-style fixed-seat card game implementation | 010, 013, 014 |
| 021 | GridLock and puzzle game integrations | 011, 013 |
| 022 | Kids matching and learning game integrations | 012, 013 |
| 023 | Admin, analytics, moderation, and operations | 006–018 |
| 024 | Security, compliance, QA, and production launch | 019–023 |
| 025 | Creator platform, GDevelop integration, and AI Game Studio | 003–018, 023–024 |

The feature sequence is a planning index, not a requirement to serialize all work. Tasks may run in parallel when their contracts and prerequisites are complete.

## 6. Execution policy

- Start with P0 only. Do not start product implementation while P0/P1 decisions remain ambiguous.
- For each feature: Spec Kit specify → clarify → plan → checklist → tasks → analyze → implement → converge.
- Implement only a small bounded batch at a time; avoid launching too many concurrent GitHub Actions workflows.
- Keep tasks in dependency order. Parallelize only independent leaf tasks.
- Update this DAG when a dependency changes, a task is split, or an ADR changes the plan.
- Every completed leaf task must link to a PR/commit and verification evidence.
- Do not mark a phase complete based on documentation alone when the phase requires executable proof.
- Re-estimate tasks after the first implementation batches; keep leaf tasks small.
- Any cashable reward or prize feature remains blocked until the explicit compliance gate is passed.
- Any kids feature remains blocked until the child safety and guardian-control requirements are reviewed.
- Creator projects, AI-generated code, and third-party templates are untrusted. Public publishing remains blocked until sandbox isolation, license/provenance, moderation, and creator-permission gates pass.
- GDevelop remains an optional authoring integration. Do not fork it or make it a mandatory runtime until P14 evidence and a superseding ADR justify that change.
- AI agents must use scoped, auditable tools and versioned skills; no unrestricted production credentials, shell, filesystem, or network access.

## 7. Immediate next batch

Execute only these P0 tasks first:

1. P0-01 — Verify archive branch SHA.
2. P0-02 — Verify revamp branch SHA.
3. P0-03 — Inventory repository.
4. P0-06 — Inventory existing docs, designs, and agent instructions.
5. P0-07 — Index the Rung/Bhaabi research screenshots.
6. P0-08 — Record baseline checks.

Then initialize Spec Kit and complete P0-09 through P0-12. Do not begin P1 implementation until the baseline and governance are reviewed.
