# GAMEPAD.win — Claude Game Authoring & Integration Contract

> **Status:** Engineering instructions for external AI game authors and coding agents; not authorization to deploy or merge.  
> **Scope:** New general-audience games and Kids play-and-learn games.  
> **Repository:** `AlamiaSoft/crickame.com`  
> **Canonical Kids route:** `gamepad.win/kids` (planned; verify actual implementation).  
> **Last reviewed:** 17 November 2026

## 1. Mission

Build a GAMEPAD-compatible **game module**, not a standalone website or isolated HTML/JavaScript toy. Every game must fit the existing monorepo's game engine, registry, runtime, lifecycle, UI, test and deployment architecture. The game must remain testable without a browser and must not implement its own competing player, score, achievement, wallet, or session platform.

Before writing code, inspect the repository at its latest HEAD. Never assume a proposed API exists merely because it appears in this document.

Read:
- `docs/product/GAMEPAD-PLATFORM-DIRECTION.md`
- `docs/product/GAMEPAD-IMPLEMENTATION-REVIEW-AND-REMEDIATION-PLAN-2026-11-17.md`
- `docs/brand/DESIGN_SYSTEM.md`
- `packages/game-engine/src/contracts.ts`
- `packages/game-engine/src/registry.ts`
- `packages/game-engine/src/runtime.ts`
- `packages/game-engine/src/lifecycle.ts`
- The nearest existing active game's source, tests, registration, UI and integration paths.
- Relevant agent instructions and existing build/test scripts.

Classify games as active/draft/disabled/archived using actual repository state. Do not reactivate archived cricket content.

## 2. Verified current engine interfaces (as of this review)

The current `GameManifest` includes:
`id`, `slug`, `name`, `description`, `version`, `contractVersion`, `status` (`draft|active|disabled`), `mode` (`daily|endless|multiplayer`), `difficulty` (string array), and `estimatedMinutes`.

The current `GameAdapter<TConfig,TState,TCommand>` requires:
- `manifest`
- `createInitialState(config, context)`
- `applyCommand(state, command, config, context)`
- Optional `validateProgress(state, config, context)`
- `validateCompletion(state, config, context)`
- `calculateScore(state, config, context)`

`GameContext` currently contains `sessionId`, `playerId`, `challengeDate`, `now`, and optional `startedAt`.

`GameRegistry` allow-lists adapters by stable ID and slug. It rejects duplicates and invalid manifests. It does **not** execute untrusted code from the database.

The runtime provides `createRuntimeSession`, `dispatchRuntimeCommand`, `evaluateRuntimeCompletion`, and `finalizeRuntimeSession`. The current runtime tracks game ID/version, player ID, revision, completion readiness, session status, and state.

The lifecycle module provides a daily-game FSM with `loading`, `playing`, `won`, `lost`, `expired`. **Do not assume** the runtime's `completed` session status and the lifecycle's `won` state are interchangeable. A completed learning activity is not necessarily a win.

These are existing interfaces, **not** a claim that every frontend or game already uses them end to end.

## 3. Game package boundaries

Use this conceptual layout, adapting exact paths to repository conventions after inspection:

```text
<existing game location>/<game-slug>/
  manifest / adapter        # typed engine integration
  rules / generator         # pure deterministic domain logic
  config / content          # validated content and difficulty data
  ui / view                 # browser interaction and rendering
  styles                    # scoped styles / shared design tokens
  tests                     # unit, property, integration and UI tests
```

This is a **logical structure, not a mandate to create new top-level directories**. Follow existing source layout, build entries and naming patterns. If the repository uses a shared adapter folder, register there instead of creating another registry.

Separation of concerns:
- **Engine/rules:** deterministic, side-effect-free functions where practical; no DOM, `localStorage`, network, database, wallet, or UI dependencies.
- **Adapter:** implements the current `GameAdapter` contract and translates game commands/state to runtime operations.
- **UI:** renders state and emits typed commands; never becomes the sole authority for scoring or completion.
- **Platform integration:** uses existing identity, session, result, achievement, learning and API mechanisms. If a mechanism is missing, document the gap and propose the smallest compatible extension.
- **Content:** separate authored questions/puzzles/stories/assets from engine mechanics and validate input.

Do not build a new authentication service, global game registry, generic state manager, scoring backend, trophy database, or monetization system inside one game.

## 4. Required game manifest and metadata

Use the real current `GameManifest` type as the source of truth. Provide all required fields with stable identifiers. IDs and slugs must be lowercase and valid under the existing registry validator. Do not rename a published game ID casually.

For new games, propose additional metadata **separately** when not supported by the existing type:
- Intended audience: general, kids, or both.
- Age suitability and content guidance.
- Genre/category and discovery tags.
- Supported input modes (touch, mouse, keyboard, accessible alternatives).
- Supported play modes and difficulty/configuration.
- For learning games: subject, learning objective IDs, prerequisites, content language, assessment evidence.
- Whether a game has an explicit win/loss condition or merely a completion condition.

**Do not silently add unknown fields to `GameManifest` and assume the registry supports them.** If audience/learning metadata is not implemented, propose a backward-compatible typed extension and associated registry/discovery tests. Keep existing game IDs and consumers working.

New games must default to `draft` or the repository's equivalent inactive state until explicitly approved for activation.

## 5. Gameplay and runtime rules

- Implement typed configuration, state and command models.
- Initialize through `createInitialState`; do not hard-code a global player/session.
- Process actions through `applyCommand`, returning `accepted`, updated state, `complete`, and rejection reason as appropriate.
- Reject invalid/out-of-turn/duplicate actions without corrupting state.
- Validate persisted progress when applicable and independently validate completion.
- Calculate score deterministically from valid state/config; define direction, range, ties, and fairness.
- Keep completion, win/loss, score and learning assessment semantically distinct.
- Support session reload/resume when the existing runtime supports it; do not invent incompatible persistence.
- Avoid `Math.random()` or wall-clock reads inside deterministic rules; pass a seed/config or explicit context time where needed.
- Treat client-submitted state, score and elapsed time as untrusted for competitive/authoritative results.
- Never mutate a finalized/terminal session.
- Do not make ranked daily results depend on purchasable hints, extra attempts or credits.
- For puzzle generators, expose explicit difficulty/grid-size parameters and evaluate output quality without discarding valid easy boards merely because they are unsuitable for a hard level. Classify/reuse candidates appropriately where feasible.
- Avoid infinite generation loops; bound work and provide deterministic fallback/error behavior.

## 6. Frontend and visual integration

- Reuse GAMEPAD's current layout shell, typography, tokens, shared navigation, game controls, result presentation and responsive methodology where they exist.
- General destination: `gamepad.win`. Kids destination: planned `gamepad.win/kids`; do not assume the route is already live.
- Use the brand system (Space Grotesk + Nunito Sans; optional Nunito scoped to Kids).
- Preserve a game's distinct visual identity without creating a separate brand.
- Support narrow mobile, tablet portrait/landscape, desktop, ultrawide, and large displays with fluid sizing and appropriate maximum widths.
- Support touch, keyboard, focus visibility, text scaling, reduced motion and readable contrast.
- Use scoped styles; do not override global layout or break other games.
- No unnecessary third-party frameworks, heavyweight libraries, external asset dependencies or unlicensed content.
- For Kids: simple navigation, large targets, visual/audio instructions where useful, encouraging feedback, no shaming, and no child-facing purchase prompts or adult competitive patterns.

## 7. Platform events and progression

Use actual existing event/result contracts where present. If absent, propose a minimal reusable contract rather than calling game-specific trophy functions directly.

Distinguish events such as:
- `game.started`
- `game.completed`
- `game.won` (only when a verified win condition exists)
- `game.personal_best_improved`
- `learning.activity_completed`
- `learning.objective_evidence_recorded`

Each event should have a stable identity/reference and enough context for idempotent downstream processing. Do not invent event persistence or claim cross-device awards work without verifying server-side ownership.

Achievements must be awarded from explicit rules and not from vague labels. A game should publish valid result evidence, not decide unrelated platform-wide rewards on its own.

## 8. Additional requirements for Kids learning games

A Kids game must declare:
- Intended age/developmental band and adjustable difficulty.
- Specific learning objective(s), not merely a broad subject label.
- What observable evidence an activity collects.
- How feedback explains mistakes without shame.
- Reading/audio/language/accessibility requirements.
- Content provenance, licensing and appropriateness.

Keep learning evidence separate from game scores. Do not equate one correct answer or a single score with mastery. Do not collect a child's real name, precise age, contact details or sensitive information unless an approved product/privacy design explicitly requires it. Do not expose individual learning data publicly.

No targeted ads, gambling mechanics, loot boxes, payment prompts, competitive pressure or manipulative streak mechanics in Kids.

## 9. Quality gates and tests

Minimum verification:
1. Manifest/registry registration and duplicate/invalid metadata handling.
2. Deterministic initial state for a known config/seed.
3. Valid commands, invalid commands, and repeated commands.
4. Progress validation and completion validation, including forged or malformed state.
5. Score correctness, boundaries, ties, and no unintended ranked advantage.
6. Lifecycle and terminal-state immutability.
7. Difficulty/grid-size/content edge cases; bounded generator performance.
8. Multiple players/sessions without state leakage.
9. UI interactions, keyboard/touch behavior, and browser refresh where supported.
10. Kids/adult audience filtering and objective metadata if applicable.
11. Regression coverage for existing active games and shared contracts.

Run repository scripts as supported: `pnpm test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build`, plus focused tests. Record exact commands, results, and any failures. Do not falsely claim checks passed or that production was verified.

## 10. Claude workflow: inspect -> specify -> implement -> verify

**Step A — Repository reconnaissance:** identify latest HEAD, package structure, active game examples, engine contracts, registry wiring, route/build entries, API/session persistence, and test conventions. Produce a concise integration map with actual file paths. Highlight missing hooks instead of assuming they exist.

**Step B — Game specification:** before coding, propose a one-page spec: target audience, core loop, rules, win/completion conditions, scoring, play modes, difficulty, content/assets, age suitability/learning objectives (Kids), and exact platform integration points. State any contract changes and obtain approval for material shared-architecture changes.

**Step C — Implementation:** create a dedicated feature branch; implement pure rules and tests first, then adapter, registry integration, frontend, result events and optional learning metadata. Prefer small changes and no unrelated refactors.

**Step D — Validation:** execute focused and full tests; inspect browser output at representative viewports; verify no archived content reactivation, no regression in existing games, and no client-authoritative competitive score submission.

**Step E — Handoff:** provide branch/PR, base SHA, file list, architecture diagram or integration map, gameplay demonstration, exact tests, unresolved gaps, screenshots/viewport coverage, and explicit production readiness status.

Do not merge or deploy without owner approval. Do not run destructive migrations or change live data. No payment or wallet mutations. Do not build speculative shared abstractions just to support one game.

## 11. Copy-paste starter prompt for Claude

> You are a senior TypeScript game engineer integrating a new game into the existing GAMEPAD.win monorepo, not building a standalone site. Read `docs/product/GAMEPAD-GAME-AUTHORING-CONTRACT.md`, the platform direction, brand system, current engine contracts/registry/runtime/lifecycle, and the closest active game implementation. Audit the current HEAD and produce an integration map before editing.
>
> **Game concept:** [NAME AND CORE MECHANIC]  
> **Audience:** [GENERAL / KIDS / BOTH]  
> **Mode:** [DAILY / ENDLESS / MULTIPLAYER, AS SUPPORTED]  
> **Difficulty and grid/content parameters:** [DETAILS]  
> **For Kids:** [AGE BAND, OBJECTIVES, EVIDENCE, ACCESSIBILITY]
>
> First deliver a concise game specification, existing integration paths, proposed file layout, test plan, and any missing contracts. Do not assume planned platform capabilities are already implemented. After approval, work in a dedicated branch and implement deterministic rules, a typed GameAdapter, registry integration, responsive UI, tests, and evidence-based handoff. Preserve current games and platform data. Do not deploy or merge.
