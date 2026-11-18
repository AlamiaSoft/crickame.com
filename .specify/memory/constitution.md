# GamePad Platform Revamp — Project Constitution

**Version:** 1.0.0 | **Ratified:** 18 November 2026 | **Last Amended:** 18 November 2026  
**Governing ADRs:** [GamePad Architecture Decisions](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md) (GP-ADR-001 through GP-ADR-012)  
**Authoritative Scope:** All design, architecture, specification, and implementation across the GamePad platform monorepo.

---

## 1. Core Principles

### I. Multi-Category Platform Architecture
GamePad is a multi-category gaming platform hosting Card Games (`/card-games`), Puzzle Games (`/puzzle`), Kids Experiences (`/kids`), and future categories. No single game (including Bhaabi Dhola) may dictate or distort platform-wide architecture.
The architecture enforces a strict four-layer hierarchy:
$$\text{GamePad Platform} \longrightarrow \text{GamePad Base Engine} \longrightarrow \text{Category Engines} \longrightarrow \text{Individual Games}$$
Shared contracts, lifecycle hooks, state transition interfaces, and event loggers belong in the Base Engine. Specialized mechanics belong exclusively in Category Engines.

### II. Server Authority & Anti-Cheat
The server is authoritative for all competitive moves, turns, round completions, match outcomes, scores, and rewards. Browser/client state is an unverified visual projection. Client-submitted scores, ranks, or elapsed clocks are strictly untrusted. Replay logs and event streams must be deterministic and verifiable by server-side reducers.

### III. Minimal-API & Consolidated State Invariant
Client templates and PWA views must never create network round-trip waterfalls. Read operations for multi-screen player features must hydrate from a single consolidated session endpoint (`GET /api/session`) returning unified identity, streaks, wallets, career stats, and daily game statuses in a single sub-20ms D1 batch query.

### IV. Environment & Staging Isolation
Staging environments (`gamepad-staging`, `gamepad-admin-staging`, `gamepad-staging-api`) must use dedicated, isolated Cloudflare resources (dedicated D1 database `gamepad-db-staging`, isolated R2 buckets, isolated Durable Object namespaces). Under no circumstances may staging interact with production databases, live user records, or production secrets.

### V. Child Safety & Non-Gambling Invariants
1. **Child Protection:** Child profiles (`/kids`) require age-appropriate content, guardian controls, and strict structural isolation from adult accounts, wallets, progression systems, and unmoderated open communication.
2. **Zero Gambling:** No wagering, chance-based pay-to-play, or casino mechanics. Any promotional reward requires full legal, fraud, and payment review before implementation.

---

## 2. Approved Technology Stack & Boundaries

| Domain | Approved Direction | Explicit Non-Adoptions & Boundaries |
|---|---|---|
| **Language & Monorepo** | TypeScript 5.7+ with strict typing; pnpm workspaces | No JavaScript without types; no unmapped workspace dependencies |
| **Frontend & PWA** | Vite + Tailwind CSS + Workbox Service Worker | Single installable PWA (`play.gamepad.win`); category routes are within the same PWA |
| **API & Edge** | Cloudflare Workers + Hono router | Lightweight edge execution; sub-20ms database queries |
| **Relational Data** | Cloudflare D1 (SQLite at the edge) | Financial tables use `ON DELETE RESTRICT` and `idempotency_key UNIQUE` |
| **Object & Audio Storage** | Cloudflare R2 | Uploads for asynchronous voice messages and game media |
| **Realtime Rooms** | Cloudflare Durable Objects (GP-ADR-003) | **No Colyseus**; no external Node.js multiplayer servers |
| **Rendering** | DOM / CSS / SVG as default (GP-ADR-006); Phaser 4 optional 2D (GP-ADR-007) | **No PixiJS, boardgame.io, Godot, Excalibur, KAPLAY, or GDevelop**; no Phaser in general bundles |
| **Voice Communication** | MediaRecorder + R2 (GP-ADR-010) | **No Howler.js**; live WebRTC voice is deferred (GP-ADR-011) |
| **Testing** | Vitest (unit/integration) + Playwright (E2E) | Minimum 100% test pass rate required on all releases |

---

## 3. Development Workflow & Review Gates

### I. Spec-Driven Development (SDD) Sequence
Every non-trivial capability must follow the GitHub Spec Kit lifecycle:
$$\text{Specify} \longrightarrow \text{Clarify} \longrightarrow \text{Plan} \longrightarrow \text{Checklist} \longrightarrow \text{Tasks} \longrightarrow \text{Analyze} \longrightarrow \text{Implement} \longrightarrow \text{Converge}$$
No implementation PR may be merged without a corresponding feature spec, verification evidence, and updated DAG.

### II. Atomic Task Granularity (1–3 Hours)
All tasks in `tasks.md` and `DAG.md` must be sized for **1 to 3 hours of focused engineering work**. Tasks exceeding 3 hours must be split into atomic subtasks.

### III. Git & Release Governance
- **Working Branch:** All development occurs on `revamp/platform-foundation` or designated feature branches (`feat/revamp-*`).
- **Production Protection:** Direct commits to `main` are prohibited. Merges into `main` require green CI checks, staging smoke tests, and product owner sign-off.
- **Commit Format:** Conventional commits (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`).

---

## 4. Reusable Skill Integration

In accordance with [`skills-during-development.md`](file:///e:/Alamia/crickame.com/skills-during-development.md), engineering workflows must identify repeatable procedures and extract or reuse them via the Alamia Skills System:
- **`skills/cloudflare-isolated-staging`**: For environment setup and migration drills.
- **`skills/gamepad-game-authoring`**: For portable game module creation.
- **`skills/gamepad-platform-feature`**: For platform features touching D1, Hono, Contracts, or Session Store.
