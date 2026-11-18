# GamePad Platform Revamp — Repository Audit & Reuse Matrix

**Audit Date:** 18 November 2026  
**Audited Branch:** `revamp/platform-foundation`  
**Governing ADRs:** [GamePad Architecture Decisions](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md)  
**Program Status:** Active Execution — Phase B  

---

## 1. Executive Summary

This matrix audits all components, packages, services, migrations, and assets in the monorepo. Per the program principles: **nothing is deleted blindly; existing capabilities are categorized for direct reuse, structured redesign, targeted replacement, or controlled retirement**.

---

## 2. Component & Architecture Matrix

| Monorepo Component | Files / Scope | Audit Findings | Decision | Action & Target Architecture |
|---|---|---|:---:|---|
| **`packages/shared`** | `types.ts`, `constants.ts` | Shared domain primitives and response interfaces. | **REUSE & EXTEND** | Retain shared DTOs; add multi-category player profile, unified identity, and Base Engine contract interfaces. |
| **`packages/game-engine` (Core)** | `runtime.ts`, `lifecycle.ts`, `contracts.ts`, `events.ts`, `prng.ts` | Implements GameAdapter Contract v1; has deterministic PRNG, turn states, and result formats. | **REDESIGN** | Refactor into the GamePad Base Engine (`packages/base-engine`). Formalize GDK, capability manifests, and render-adapter interfaces. |
| **`packages/game-engine` (Streaks/Badges/Wallet)** | `streak.ts`, `platform-streaks.ts`, `badges.ts`, `grand-slam.ts` | Well-tested platform-level streak calculation, daily grand slam, and collectible logic. | **REUSE** | Retain in Base Engine / Platform Services; hydrate via unified session store. |
| **`packages/game-engine` (Existing Games)** | `games/daily-flip`, `games/number-steps`, `games/target-six`, `games/word-ladder` | Portable, zero-platform-dependency game modules with unit test coverage. | **REUSE** | Migrate into the Puzzle Category Engine (`packages/puzzle-engine`). |
| **`packages/puzzle-engine`** | `engine.ts`, `GridLock` mechanics | Implements 4x4 GridLock logic, seed generation, and solver. | **REUSE** | Core of the Puzzle Category Engine (`packages/puzzle-engine`). |
| **`packages/puzzle-schema`** | Zod schemas | Zod validation schemas for puzzles and daily challenges. | **REUSE** | Retain for runtime API request/response validation. |
| **`packages/content`** | Questions, hints, seed content | Cricket and general trivia data sets. | **REUSE** | Retain for trivia/learning category expansions. |
| **`workers/api` (Core Hono & Auth)** | `index.ts`, `auth.ts`, `db.ts` | Cloudflare Worker + Hono, Google OAuth ID token verification, D1 query client. | **REUSE & HARDEN** | Retain Hono router and Google Auth; ensure internal GamePad player UUID is decoupled from Google subject/email. |
| **`workers/api` (Session & Wallet)** | `wallet.ts`, `GET /api/session` | Consolidated session endpoint, idempotent ledger transactions. | **REUSE** | Keep sub-20ms D1 atomic batch session hydration invariant. |
| **`workers/api` (Multiplayer/Rooms)** | In-memory / ad-hoc state | Current room management lacks durable state and reconnect durability. | **REPLACE** | Replace with Cloudflare Durable Objects (`packages/realtime-rooms`) as approved in GP-ADR-003. |
| **`apps/web` (PWA Shell & Vite)** | `vite.config.ts`, `index.html`, Workbox PWA | Fast Vite bundler with Tailwind CSS and Workbox service worker caching. | **REUSE & REDESIGN** | Retain Vite + Tailwind + Workbox. Redesign layout into category-aware routes (`/card-games`, `/puzzle`, `/kids`). |
| **`apps/web` (Game Clients)** | `apps/web/src/games/*` | DOM/SVG game renderers (Daily Flip, Target Six, Word Ladder, Number Steps, GridLock). | **REUSE** | Retain DOM/CSS/SVG rendering (GP-ADR-006). Encapsulate in Base Engine render adapter contracts. |
| **`apps/web` (Voice Messaging)** | *Not yet implemented* | Needed for in-game audio messages. | **NEW (GP-ADR-010)** | Build MediaRecorder client + Cloudflare R2 upload service. |
| **`apps/admin`** | Vite + Tailwind admin UI | Operations dashboard for daily puzzle release and system status. | **REUSE & EXTEND** | Retain for game configuration and room/player moderation. |
| **`database/migrations`** | 13 D1 SQL migrations | Schemas for users, streaks, wallets, leaderboards, puzzles, and audit ledgers. | **REUSE & EXTEND** | Preserve existing migration lineage (0001–0013). Add future migrations for multiplayer rooms, category metadata, and kids profiles. |

---

## 3. Detailed Reuse Matrix

### 3.1 Direct Reuse Candidates (Keep As-Is)
- **Deterministic PRNG:** `packages/game-engine/src/prng.ts` (Mulberry32 PRNG for daily seeds).
- **Streak & Platform Metrics:** `packages/game-engine/src/platform-streaks.ts` and `streak.ts`.
- **Existing Portable Games:** Daily Flip, Number Steps, Target Six, Word Ladder, GridLock, Minefield, Codebreak.
- **Idempotent Ledger:** D1 transaction pattern in `workers/api/src/wallet.ts` and `0010_ledger_audit_immutability.sql`.
- **Build Pipeline:** pnpm workspaces, TypeScript project references (`tsconfig.base.json`), Vitest test runner.

### 3.2 Redesign Candidates (Refactor to Revamp Architecture)
- **GameAdapter Contract v1 $\rightarrow$ GamePad Base Engine:**
  - Transition from standalone `GameAdapter` to `GamePadBaseEngine` lifecycle hooks (`initialize`, `executeCommand`, `step`, `serializeState`, `getReplayLog`).
  - Decouple card-specific seating/rules from puzzle/kids mechanics by formalizing category engine layers.
- **Frontend Routing & PWA Shell:**
  - Consolidate disparate HTML entry points (`play.html`, `games.html`, `kids.html`, `ranks.html`) into unified category-driven router under `play.gamepad.win`.
- **Session Store (`session-store.js`):**
  - Modularize the 55 kB standalone script into typed frontend TypeScript modules with reactive subscriptions.

### 3.3 Replace Candidates (Modernize)
- **Realtime Networking:**
  - Replace ephemeral WebSocket handling with Cloudflare Durable Objects to guarantee server-authoritative room state, turn timers, and reconnect resilience.
- **Shared Staging Database ID:**
  - Replace the shared `b0d0399a-359e-49e4-af1e-d14f206345d6` in `workers/api/wrangler.toml` with an isolated staging database ID.

### 3.4 Retire Candidates (Safely Deprecate)
- Legacy CrickIQ-specific hardcoded brand strings and unmanaged mock fixtures that violate the unified GamePad domain model.
- Disposable one-off scripts superseded by standard pnpm scripts and skill workflows.

---

## 4. Reusable Skill Opportunities

Identified repeatable procedures from this audit:
1. **Monorepo Baseline Audit & Reuse Classification:** Repeatable procedure for inventorying legacy monorepos and compiling non-destructive reuse matrices.
2. **Cloudflare Multi-Environment Isolation:** Pattern for configuring isolated staging D1/R2/DO bindings without impacting production.
