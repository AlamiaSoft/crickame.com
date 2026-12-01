# AI Workspace Instructions (AGENTS.md)

This file contains the foundational rules for all AI agents working in this repository. It is automatically injected into the context of every new conversation.

## 1. The AI Bootstrap Sequence
If you are entering a fresh conversation and do not have full context of this project, you **MUST NOT** immediately inspect the source code or reverse engineer the repository. 

Instead, you must strictly follow this read order:
1. Read .ai/README.md (Master Index)
2. Read .ai/transient/sprint/00-current-state.md
3. Read .ai/permanent/architecture/01-system-architecture.md
4. Read .ai/indexes/repository.md to map concepts to code.
5. Only then may you inspect the source code.

## 2. Documentation Ownership (Knowledge Manager)
- The documentation in .ai/ is strictly maintained by the **Knowledge Manager** agent. 
- If you (the Developer agent) modify the architecture, database models, workflows, or APIs, you must either update the docs yourself, or delegate to the Knowledge Manager.
- Never summarize source code in documentation. Document *intent, invariants, tradeoffs, and failure modes*.

## 3. Minimal-API & Consolidated State Invariant
- When designing read APIs for multi-screen web/PWA features, **always prefer consolidated central session endpoints** (`GET /api/session`) over fragmented micro-endpoints.
- A single edge request must return the unified state (identity, streaks, career averages, today's puzzle status, leaderboard standing) in one sub-20ms D1 query batch.
- Zero client-side round-trip waterfalls. Client templates must hydrate from a single session store.

## 4. Product-Wide Audit Discipline
- When hardcoded seed numbers, dummy personas, or broken selectors are identified on a UI screen, **do NOT perform isolated source edits immediately**.
- First conduct an exhaustive cross-screen audit across all template files (`index.html`, `play.html`, `results.html`, `ranks.html`, `duels.html`, `stats.html`).
- Map all hardcoded fields to a unified domain data model, log the findings in `docs/audits/`, and establish a holistic remediation plan before altering source code.

## 5. Mandatory Skill for New Games & Backlog Implementation
- When asked to create a new game, prototype a mechanic, or implement any candidate from the backlog (`docs/product/CANDIDATE-GAMES-BACKLOG.md`):
- **ALWAYS use the canonical skill `skills/gamepad-game-authoring/` (`SKILL.md`)**.
- **DO NOT create custom or one-off authoring skills** for individual games. Game-specific logic belongs in the prompt brief and resulting `GAME-SPEC.md`, not in fragmented skills.
- All games must be scaffolded from `skills/gamepad-game-authoring/templates/game-module/` (see `skills/gamepad-game-authoring/examples/number-steps/` as the golden reference).
- The authoring phase must produce a portable, zero-platform-dependency package strictly conforming to **GameAdapter Contract v1**, with pure domain logic, a standalone playable preview, and independent unit tests.
- Only after the portable package passes `npm run typecheck` and `npm test` with 100% success may it be integrated into the platform (`packages/game-engine` and `apps/web`).

## 6. Mandatory Skill for Platform Features
- When adding, modifying, or extending platform capabilities (APIs, D1 migrations, session hydration, wallets, entitlements, or telemetry):
- **ALWAYS use the canonical skill `skills/gamepad-platform-feature/` (`SKILL.md`)**.
- Declare your Layer Manifest first to minimize token waste (only touching the layers actually needed: Database, Shared DTO, API Route, or Session Store).
- Follow verified patterns for D1 atomic batching (`references/d1-patterns.md`), financial immutability (`references/idempotent-ledger-rules.md`), and consolidated session reads (`references/session-store-patterns.md`).
- Pass all monorepo typecheck and Vitest suites before concluding.

## 7. Play Platform Visual Direction, Audio & Juice SSOT
- **`docs/design/VISUAL-DIRECTION.md`** is the single authoritative visual, motion, and audio standard for the entire Play Platform (`play.gamepad.win`). Do NOT reference archived legacy design docs in `docs/archive/legacy-design/`.
- Every Play Platform hub, social screen, and game arena MUST consume semantic `--gp-*` tokens (never hardcode legacy `#0B1020`, `#141B33`, or CrickIQ `#c3f400` hexes), inherit the standard **`gamepad-luminous-os`** skin via `bootPlatformBrandSkin()`, and mount `<gamepad-header>` (providing Theme, SFX, BGM, and Master Volume controls).
- Every new game MUST register a bespoke outline-free **Luminous 3D Isometric SVG** icon in `apps/web/src/assets/game-icons.ts`, use a parametric 9-slice board frame (`emblem-3d-svg.ts`), and wire centralized **`SoundEngine`** (ear-safe mobile mastering bus) + **`JuiceDirector`** for core verbs (tap, progress, mismatch/shake, victory celebration).
- **Hard Boundaries:** Marketing pages (`/landing`, `/privacy`, `/terms`) stay untouched by Play Platform skins; Kids Zone (`/kids`, `/piano`, `/bubbles`, `/learn`) maintains COPPA-safe visual isolation when `isolateKids: true`.


