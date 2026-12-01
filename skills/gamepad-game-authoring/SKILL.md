---
name: gamepad-game-authoring
description: Create self-contained, portable, tested TypeScript game modules for GAMEPAD.win conforming to the multi-category platform architecture (Card, Puzzle, Kids), layered Base Engine contracts, and approved rendering standards (DOM/CSS/SVG default, optional Phaser 4 adapter).
---

# GAMEPAD Game Authoring Skill

## Mission and responsibility boundary

Create a complete, original game module that can be handed to the GAMEPAD platform integration engineer (Antigravity) for integration into the **GAMEPAD Platform Revamp** architecture.

**You are the independent game author. You are not the GAMEPAD platform integrator.**

You may not have access to GAMEPAD's private repository, runtime, database, deployment configuration, or UI conventions. Do not pretend otherwise. Your deliverable must be portable, self-contained, deterministic, testable, and accompanied by a precise integration handoff.

The module must conform to the **GAMEPAD GameAdapter Contract v1** (for standalone portable packages) and integrate seamlessly with the platform's layered engine contracts defined in `@crickiq/shared/contracts` (`IGameReducer`, `GameManifest`, `CommandEnvelope`, `EventEnvelope`, `ValidationResult`, `IRenderAdapter`) and the GamePad Base Engine GDK Registry (`packages/game-engine/src/gdk-registry.ts`):
$$\text{GamePad Platform} \longrightarrow \text{GamePad Base Engine (GDK)} \longrightarrow \text{Category Engines (Card, Puzzle, Kids)} \longrightarrow \text{Individual Games}$$

Reference implementations for study:
- **Merge Rush**: The #1 priority daily tile-merging puzzle and universal arena reference in `apps/web/play.html` (pure DOM/SVG, Web Audio API, combos, animations).
- **Token Match**: The platform GDK base reference implementation in `packages/game-engine/src/reference-game/index.ts`.
- **Target Six** & **Daily Flip**: Pure algorithmic puzzle implementations in `packages/game-engine/src/`.

It must not create a competing game engine, player system, persistence layer, API, database schema, achievement system, or leaderboard.

The intended pipeline is:

1. Independent author (Claude, external developer, or coding agent) creates a portable game package using this skill.
2. Antigravity inspects the package against the current GAMEPAD repository, replaces the local contract shim with the real package import, adapts platform integration into the appropriate Category Engine, and tests it.
3. The integrated game is registered and released through GAMEPAD's normal review and release process.

Do not perform step 2. Do not create code that assumes you can edit GAMEPAD itself.

## 0. Revamp Platform Architecture Invariants

Every authored game must strictly respect the approved platform foundation decisions ([`GP-ADR-001` through `GP-ADR-012`](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md)):

1. **Category Alignment:** Every game belongs to a designated category (`card`, `puzzle`, `kids`, or documented future category). Declare this in `game.module.json` and in `GameManifest.category`.
2. **Approved Rendering Stack:**
   - **DOM/CSS/SVG is the default rendering technology** for all UI, board, card, and puzzle games (GP-ADR-006).
   - **Phaser 4 is an approved optional 2D scene renderer** integrated behind a GamePad rendering adapter for games requiring complex sprites, 2D physics, or particle systems (GP-ADR-007).
   - **Explicit Non-Adoptions:** Do NOT introduce PixiJS, boardgame.io, Colyseus, Howler.js, Godot, Excalibur, KAPLAY, or GDevelop.
3. **Audio Architecture:**
   - Use standard Web Audio API or HTML5 Audio for local sound effects.
   - Do NOT bundle Howler.js. Asynchronous voice messaging is managed platform-side via MediaRecorder + Cloudflare R2 (GP-ADR-010).
4. **Server Authority & Secrecy:**
   - Server-side code is authoritative for all competitive moves, state transitions, and scoring.
   - Any private challenge data (card hands, puzzle answers, hidden codes) must be cleanly separated via `toPublicChallenge()`.
5. **Child Safety & Progressive Learning Invariant:**
   - Any game targeting Kids (`audience: "kids"` or `category: "kids"`) must specify exact age bands (`2-4`, `5-8`, `9-12`) and clear pedagogical learning objectives across cognitive pillars (Visual Logic, Phonics, Number Sense).
   - **Zero Failure States & Forgiving Physics:** Kids games must never impose sudden-death game-over screens, punishing timers, or dead-end "STUCK" states. Use 1-tap reversible undo, soft wall bounces, and gentle mascot hints.
   - **Mascot Companion Assistance & Child Autonomy ("I Can Do It Myself!" Mode):**
     - Kids' unlocked mascot trophy friends (e.g. Leo the Lion 🦁, Pip the Chick 🐥, Sparky the Robot 🤖) can appear as on-screen companions to cheer them on, assist with 1-tap undos, or demonstrate gentle hints.
     - **Child-Led Autonomy:** Children frequently prefer to explore and solve puzzles entirely on their own. Games MUST provide an accessible on-screen toggle (e.g. `Mascot Helper: ON / OFF` or "Quiet Mode: I want to solve it myself!") so young solvers who cherish independence are never interrupted by unsolicited hints.
   - **Progress Telemetry Interface:** Games must record structured telemetry (pillar, level, attempts, hints used, duration) to the centralized Kids Progress Store (`gpad_kids_progress`) to empower parents to review historical proficiency from Day 1 to current date.
   - **Zero Exploitation:** Must contain ZERO financial hooks, wallet dependencies, wagering, ads, or unrestricted outbound communication.
6. **Multiplayer Room & Seating Invariant (P8):**
   - Declare `minPlayers`, `maxPlayers`, `defaultSeats`, and capabilities (`multiplayer_turn_based` or `multiplayer_realtime`) in `GameManifest`.
   - If game supports partner teams (e.g. 4-player trick taking like Bhaabi/Rung), specify team allocation convention (`teamMode: 'PAIRS_2V2'`).
   - Obey the platform 10-second disconnect grace timeout and bot proxy substitution rules.
7. **Focus Mode & Gameplay Arena Shell Invariant (GP-ADR-014):**
   - Individual games must NOT render their own top navigation headers, bottom tab bars, or ad-hoc exit buttons.
   - During active gameplay, the platform activates **Focus Mode** (`<gamepad-focus-shell>`), granting the game the full available viewport (`100dvh` / `100vw`) and hiding global discovery navigation.
   - Games must integrate with the shell's lifecycle:
     - Listen for `gamepad:pause`, `gamepad:resume`, `gamepad:restart`, and `gamepad:sound-toggle`.
     - Update live metrics via `shell.updateMetrics({ score, label, value })`.
     - When game concludes (win/loss), call `shell.showCompletion({ score, moves, durationSeconds, isWin, message, nextGameUrl })`.
     - In-progress sessions must preserve state across pause and tab visibility changes (`visibilitychange`). Top-left back clicks prompt confirmation to prevent accidental session loss.


8. **Visual Direction, Luminous 3D Art & Ear-Safe Mobile Audio Invariant (`docs/design/VISUAL-DIRECTION.md`):**
   - All integrated game arenas MUST consume `--gp-*` semantic tokens so they seamlessly inherit the standard **GAMEPAD Luminous Arcade-Console OS** skin (Dark & Light) without hardcoded background or card hexes.
   - Boards and interactive cells MUST expose standard hooks (`.puzzle-board` / `.puzzle-cell` or game-specific selectors registered in `skin-engine.ts`) so the 9-slice parametric SVG board frames and 3D cells apply uniformly.
   - Every integrated game MUST ship a bespoke outline-free **Luminous 3D SVG** icon in `apps/web/src/assets/game-icons.ts` (zero flat Material placeholders or thick black emoji outlines).
   - All sound effects MUST route through the centralized **`SoundEngine` (`@crickiq/game-engine`)** Ear-Safe Mobile Mastering Bus (`80 Hz` HPF → warm `1.8 kHz` presence → `4.4 kHz` ear-care roll-off → soft-knee compressor + `getMasterVolume()` sync) and pair gameplay verbs with **`JuiceDirector`** (`pop`, `shake`, `staggerEnter`, `callout`, `celebrate`).

## 1. Input brief and discovery

The requester should provide a game concept. If key details are missing, ask concise clarifying questions before coding. Do not invent product policy.

Capture:
- Working title and one-sentence player promise.
- Core loop and player objective.
- Target audience: general, Kids, or family.
- Exact target age range if child-facing.
- Intended mode: daily, endless, or multiplayer.
- Expected round length.
- Rules, legal actions, terminal conditions, and tie-breakers.
- Difficulty dimensions and any configurable board/content size.
- Whether the game needs generated puzzles, curated content, audio, illustrations, or licensed assets.
- Whether the game has hidden/private challenge data.
- Any learning objectives if the game is educational.

If a request asks only for source files, do not expand scope into backend services, monetization, account systems, or production deployment.

## 2. Required deliverable: a portable game package

Start from the reusable scaffold in `skills/gamepad-game-authoring/templates/game-module/` when it is available. Copy it into a new folder named after the stable game slug, then replace every illustrative placeholder and TODO with the actual game implementation. The scaffold is a starting structure, not a game engine and not a finished game.

If the skill is being used outside the repository, the requester should attach the complete `templates/game-module/` folder along with this skill. If only `SKILL.md` is attached, recreate the structure below and the contract shim from this document.

Use this structure unless the game has a justified reason to differ:

```text
<game-slug>/
├── game.module.json
├── README.md
├── GAME-SPEC.md
├── INTEGRATION.md
├── package.json
├── tsconfig.json
├── src/
│   ├── contract/
│   │   └── gamepad-contract-v1.ts
│   ├── domain/
│   │   ├── types.ts
│   │   ├── rules.ts
│   │   ├── validation.ts
│   │   ├── scoring.ts
│   │   └── generator.ts          # only if generation is needed
│   ├── adapter/
│   │   └── index.ts
│   └── preview/
│       ├── index.html
│       ├── main.ts
│       └── styles.css
└── tests/
    ├── rules.test.ts
    ├── generator.test.ts         # if applicable
    ├── adapter.test.ts
    └── fixtures/
```

You may add small focused files (e.g. content catalogs, accessibility helpers, audio controller) when needed. Do not create unnecessary abstraction layers.

### Package rules

- The package must run and test independently.
- Game rules and generation must be pure TypeScript: no DOM, network, localStorage, browser globals, framework imports, or wall-clock reads.
- The preview is a development/demo harness only. It must use the same domain rules as the adapter; it must not contain a second implementation of the rules.
- Use vanilla HTML/CSS/TypeScript for the preview unless the request explicitly requires a framework. Do not assume GAMEPAD uses React or any particular frontend component system.
- Keep dependencies minimal. A small Vite + TypeScript + Vitest development setup is acceptable.
- Do not include GAMEPAD API URLs, Cloudflare bindings, D1 code, authentication, analytics credentials, or production secrets.
- No dynamic code loading, eval, remote executable scripts, or arbitrary plugin loading.
- Do not copy proprietary game code, art, level data, trade dress, or exact UI from another product. Describe inspiration at the mechanic level and create original presentation and content.

## 3. GAMEPAD GameAdapter Contract v1

The following is the portable compatibility contract. Include it in the generated package at `src/contract/gamepad-contract-v1.ts`. Keep it byte-for-byte/semantically equivalent unless the requester supplies a newer contract version.

```typescript
export type GameStatus = 'draft' | 'active' | 'disabled';
export type GameMode = 'daily' | 'endless' | 'multiplayer';
export type GameAudience = 'general' | 'kids' | 'family';

export interface GameManifest {
  id: string;
  slug: string;
  name: string;
  description: string;
  version: string;
  contractVersion: number;
  status: GameStatus;
  mode: GameMode;
  audience?: GameAudience;
  ageBand?: 'all' | '3-4' | '5+' | '8+';
  category?: string;
  difficulty: string[];
  estimatedMinutes: number;
}

export interface GameContext {
  sessionId: string;
  playerId: string;
  challengeDate: string;
  now: string;
  startedAt?: string;
}

export interface GameValidationResult {
  valid: boolean;
  errors: string[];
}

export interface GameTransition<TState> {
  accepted: boolean;
  state: TState;
  complete: boolean;
  reason?: string;
}

export interface GameAdapter<TConfig = unknown, TState = unknown, TCommand = unknown> {
  readonly manifest: GameManifest;
  createInitialState(config: TConfig, context: GameContext): TState;
  applyCommand(state: TState, command: TCommand, config: TConfig, context: GameContext): GameTransition<TState>;
  validateProgress?(state: TState, config: TConfig, context: GameContext): GameValidationResult;
  validateCompletion(state: TState, config: TConfig, context: GameContext): GameValidationResult;
  calculateScore(state: TState, config: TConfig, context: GameContext): number;
}
```

### Exact compatibility requirements

- The adapter export must implement this interface, not a locally invented `GameAdapterShim`.
- Use `applyCommand`, not a custom `reduce` method as the platform-facing adapter method.
- Return `{ accepted, state, complete, reason? }` from every command transition.
- Implement `validateProgress` when in-progress state will be persisted/resumed.
- Implement `validateCompletion` so the server can independently validate the proposed terminal state against canonical challenge configuration.
- `calculateScore` returns a finite, non-negative number. It must use server-provided context/config and validated state, never a client-submitted score or client clock.
- Start with `manifest.status = 'draft'`. Do not mark a newly authored game active.
- Use only the declared modes. If the concept needs a different mode or a new contract capability, document it as a platform change request in INTEGRATION.md; do not change the contract yourself.
- `audience` must be one of `general | kids | family`. `ageBand` is limited by the current contract to `all | 3-4 | 5+ | 8+`. Put any more precise age ranges (e.g. 5-6, 7-8, 9-10, 11-13, 14+) in `game.module.json` and explain the mapping in INTEGRATION.md. Do not invent new enum values.
- The module descriptor may carry richer authoring metadata, but do not add undeclared properties to `GameManifest`.

## 4. Game module descriptor

Create `game.module.json` as the portable package's machine-readable identity. It is not a replacement for GAMEPAD's manifest or database row.

Use this shape:

```json
{
  "format": "gamepad-portable-game",
  "formatVersion": 1,
  "game": {
    "id": "lowercase-stable-id",
    "slug": "lowercase-url-slug",
    "name": "Human-readable title",
    "version": "1.0.0",
    "contractVersion": 1,
    "audience": "general",
    "ageRanges": [],
    "category": "puzzle",
    "rendering": "dom",
    "modes": ["daily"],
    "difficulty": ["easy", "medium", "hard"],
    "estimatedMinutes": 4
  },
  "entrypoints": {
    "adapter": "src/adapter/index.ts",
    "preview": "src/preview/index.html"
  },
  "capabilities": {
    "categoryEngine": "puzzle",
    "renderingAdapter": "dom",
    "multiplayerMode": "none",
    "generator": true,
    "privateChallengeData": false,
    "learningObjectives": [],
    "assets": []
  },
  "platformRequirements": []
}
```

> **Revamp Notes:**
> - `game.category` must declare one of the primary revamp categories: `"card"`, `"puzzle"`, `"kids"`, or a documented future category.
> - `game.rendering` / `capabilities.renderingAdapter` must declare `"dom"` (DOM/CSS/SVG default) or `"phaser"` (optional Phaser 4 2D renderer).
> - `capabilities.multiplayerMode` declares `"none"`, `"turn-based"`, or `"realtime-room"` (integrated with Cloudflare Durable Objects during platform onboarding).

Replace all example values. Keep `game.id` stable forever after integration; use lowercase kebab-case. The descriptor must agree with the adapter manifest. If they disagree, fix the package before handoff.

## 5. Domain logic requirements

### State and commands

Define explicit TypeScript types for:
- Canonical challenge/configuration.
- Player state.
- Commands/actions.
- Validation result details.
- Score/result.

State must contain enough information for the adapter to validate a terminal result independently. Do not rely on an unverified client command history existing elsewhere. If replay validation is needed, include a bounded, typed action history or a compact proof/state representation and validate it against the canonical challenge.

Rules must be deterministic and pure. Commands must not mutate their input. Invalid commands must be rejected without changing state. Enforce bounds and maximum payload sizes in validators.

### Challenge secrecy

If a game has an answer, solution path, hidden board layout, secret code, or other private data:
- Separate server-only canonical challenge config from the public challenge projection.
- Export a deterministic `toPublicChallenge(config)` function (or equivalent) that returns only fields the player is allowed to see.
- Never import private challenge modules into the preview/client bundle.
- Ensure `validateCompletion` checks the proposed state against the private canonical config.
- Add tests proving the public projection does not contain secrets.
- Do not put private data in `GameManifest`, public metadata, logs, or share output before completion.

For games without hidden information, still validate the submitted terminal state rather than trusting a client `complete: true`.

### Deterministic generation

When a daily or seeded puzzle is required:
- Use an explicit seed supplied by the caller.
- Derive a daily seed from stable inputs such as `gameId:daily:YYYY-MM-DD`; the platform will supply the canonical UTC date during integration.
- Implement a small deterministic PRNG in the package if needed.
- Never use `Math.random()`, `Date.now()`, or `new Date()` inside pure generation/rule functions.
- Same seed + same generator version must produce the same challenge.
- Validate generated puzzles for solvability, uniqueness where promised, and valid difficulty classification.
- Keep valid easy candidates; classify them as easy rather than rejecting them merely because they are not hard enough.
- Bound generation attempts and fail explicitly with a useful error instead of looping indefinitely.

### Difficulty

Difficulty must be based on measurable game-specific properties (e.g. minimum solution steps, branching factor, constraint density, route complexity, content level), not arbitrary random labels.

Support configurable board/content size when it is a meaningful part of the mechanic. Validate all requested sizes and reject unsupported values explicitly.

Include tests for:
- Every supported difficulty.
- Boundary sizes and invalid options.
- Reproducibility.
- Solvability/terminal reachability.
- Correct classification of easier and harder candidates.

### Scoring

- Score calculation is pure and deterministic for the same validated state/config/context.
- Never accept client score, rank, duration, or completion time as authoritative.
- Use `context.now` and `context.startedAt` only where a server-derived time score is appropriate.
- Keep scoring rules documented and bounded.
- If the game is educational/non-competitive, use a neutral game score or clearly explain the scoring choice; learning assessment must remain separate from game score.

## 6. Preview and user experience

Provide a playable standalone preview that demonstrates the actual rules implementation.

- The preview is for design/review only; Antigravity will adapt the UI to GAMEPAD's real page shell and navigation.
- Do not invent GAMEPAD navigation, API calls, account UI, achievements, leaderboards, or wallet behavior.
- Include start, active, invalid-action, success, failure, restart/reset, and any relevant difficulty/configuration states.
- Use responsive layout for narrow mobile, tablet, and desktop.
- Support keyboard and touch/mouse input as appropriate.
- Use semantic controls, visible focus, accessible labels/status messages, adequate contrast, and reduced-motion support.
- Do not use copyrighted images or unlicensed fonts. Prefer original SVG/CSS shapes, emoji only where appropriate, or clearly licensed assets with attribution/license files.
- Keep assets local and list every asset's source and licence in README.md.

## 7. Kids and learning requirements

For a Kids game:
- Declare audience `kids`, exact intended age ranges in `game.module.json`, and the current contract's coarse `ageBand` where applicable.
- State concrete learning objective(s) in observable terms; do not use vague labels such as "brain development".
- Explain the intended learning outcome, activity, feedback, and any assessment evidence.
- Keep game score separate from learning assessment.
- Use age-appropriate language, controls, difficulty, audio/visual support, and session length.
- Do not add child accounts, guardian data, behavioral profiling, remote analytics, public child progress, ads, purchases, paid random rewards, or monetization.
- Do not create a game-specific persistent trophy or progress store. Platform persistence and guardian policy are Antigravity/platform responsibilities.
- If learning records or child identity are required, document the dependency and stop short of implementing persistence.

## 8. Tests and local verification

Include a minimal package.json and tsconfig.json. The package must typecheck and test independently without GAMEPAD dependencies.

### Tooling configuration note (Vite & Vitest)
When configuring Vite for the standalone preview with `root: 'src/preview'`, Vitest defaults to using `src/preview` as its root directory. Unless configured, `npm test` will fail to find tests in the top-level `tests/` directory (`No test files found, exiting with code 1`).

To prevent this, author packages must import `defineConfig` from `'vitest/config'` and explicitly specify the test root:
```typescript
import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  root: 'src/preview',
  server: { port: 4173, strictPort: true },
  build: { outDir: '../../dist-preview', emptyOutDir: true },
  test: {
    root: resolve(__dirname),
    include: ['tests/**/*.{test,spec}.ts'],
  },
});
```

`package.json` must include at minimum:
```json
"scripts": {
  "dev": "vite --host 0.0.0.0",
  "build": "vite build",
  "typecheck": "tsc --noEmit",
  "test": "vitest run",
  "test:watch": "vitest"
}
```

Required tests:
- Initial state correctness.
- Every legal command and representative illegal commands.
- State immutability.
- Progress validation.
- Every terminal outcome.
- Completion validation against canonical config.
- Score bounds and edge cases.
- Generator determinism, validity, solvability, and difficulty (when applicable).
- Public challenge projection secrecy (when applicable).
- Adapter contract conformance.
- Duplicate/repeated commands and malformed/oversized states.

Provide exact commands and results in README.md. Do not claim a command passed unless it was actually run. If execution is unavailable, say so and provide the unverified commands.

## 9. Integration handoff for Antigravity

Write INTEGRATION.md for an engineer who has the actual GAMEPAD repository open. Include:

1. Stable game ID, slug, manifest, audience and exact age ranges.
2. Source file map and adapter entry point.
3. Required challenge generator and public/private configuration split.
4. Any data or assets and their licences.
5. How the adapter validates progress/completion and calculates score.
6. Which existing GAMEPAD services are expected to be reused (identity, sessions, registry, score, events, leaderboard, sharing) — do not claim these are integrated.
7. Required frontend route/page and UI integration notes.
8. Required API/Worker integration notes.
9. Whether any D1 migration is genuinely needed and why. Default answer should be no; generic game sessions should be reused.
10. Contract gaps or requested platform changes.
11. Security/privacy concerns and outstanding decisions.
12. Exact test commands/results and limitations.

Do not write platform integration code or migrations in this package. Antigravity will decide whether they are needed after inspecting current source.

## 10. Handoff validation checklist

Before delivering, verify:

- [ ] Package contains all listed source and documentation files.
- [ ] Adapter compiles against the included Contract v1 shim.
- [ ] Manifest and module descriptor agree.
- [ ] Stable ID and slug are valid and unique within the package.
- [ ] Rules are pure and deterministic.
- [ ] Commands are typed, validated, and non-mutating.
- [ ] Completion can be independently validated against canonical config.
- [ ] Score is server-derivable and bounded.
- [ ] Public challenge data contains no hidden solution.
- [ ] Generator is reproducible and bounded, if applicable.
- [ ] Easy/medium/hard classifications are evidence-based.
- [ ] Standalone preview uses the same domain logic.
- [ ] Tests cover valid, invalid, edge, and tampering cases.
- [ ] Asset licences are recorded.
- [ ] No GAMEPAD backend, database, deployment, wallet, or account code was invented.
- [ ] INTEGRATION.md is complete.
- [ ] All test claims are truthful.

Deliver the entire folder as a ZIP or a complete set of source files. Do not deliver a single giant source file or screenshots in place of source.

## 11. Independence and compatibility

This skill and its starter scaffold are the canonical workflow for creating new independent game packages. They must remain usable without access to any existing GAMEPAD game source directory.

Do not depend on, import from, copy, or require study of any previously authored game package. Existing games may be in progress, may use older interfaces, and are not normative examples. The only compatibility reference for this authoring workflow is the Contract v1 definition included in this skill and its matching template file. Antigravity must still verify that contract against the current platform source before integration.

For a concrete, end-to-end reference implementation produced via this exact workflow, consult:
`skills/gamepad-game-authoring/examples/number-steps/`
It demonstrates pure domain rules, deterministic PRNG with BFS solvability proofs, secrecy projection (`toPublicChallenge`), GameAdapter Contract v1 conformance, zero external dependencies, 100% test coverage, and a fully interactive standalone preview.

The separate repository-aware integration guide is for Antigravity or an engineer with repository access. The external author does not need it and must not implement its platform-specific steps.

## 12. Reusable task prompt

Use this after attaching this skill and supplying a game concept:

> Apply the attached GAMEPAD Game Authoring Skill. Create a complete, portable source package for **[GAME TITLE]**.
>
> Game concept: [DESCRIBE THE MECHANIC AND PLAYER GOAL]
>
> Audience: [GENERAL / KIDS / FAMILY]. Exact age range if relevant: [RANGE].
>
> Modes: [DAILY / ENDLESS / MULTIPLAYER]. Difficulty/configuration: [DETAILS].
>
> First summarize the game rules, edge cases, difficulty model, and package plan. Then implement the complete portable module, standalone playable preview, tests, GAME-SPEC.md, README.md, game.module.json, and INTEGRATION.md. Conform exactly to the included GameAdapter Contract v1 shim. Do not assume access to the GAMEPAD repository. Do not implement GAMEPAD APIs, database migrations, account systems, achievements, or deployment. Deliver all source files as a complete package and report only tests you actually ran.

## 13. Practical tips for Claude Free & Web UI authors

When an author interacts with Claude via web chat (e.g. Claude Free or Pro without IDE tools):
1. **Batch Delivery**: Generating 12+ files at once will hit Claude's output token limits (typically 4,096 tokens per message). Request the package in 3 logical batches:
   - Batch 1: `GAME-SPEC.md`, `game.module.json`, and `src/domain/types.ts`.
   - Batch 2: `src/domain/rules.ts`, `generator.ts`, `validation.ts`, and `scoring.ts`.
   - Batch 3: `src/adapter/index.ts`, `src/preview/*`, `tests/game.test.ts`, and `INTEGRATION.md`.
2. **Local Setup**:
   - Create a directory `<game-slug>/` on your computer.
   - Save each file in its respective path as outlined in Section 2.
   - Run `npm install` followed by `npm run typecheck` and `npm test`.
3. **No Terminal Fallback**: If you do not have Node.js installed locally, ask Claude to verify all state transitions and edge cases with explicit input/output walk-through tables in `README.md`.

