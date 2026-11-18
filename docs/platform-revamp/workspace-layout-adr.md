# GamePad Workspace Layout and Monorepo Architecture ADR (P4-01)

**Status:** APPROVED  
**Deciders:** Principal Software Architect, Technical Lead  
**Date:** 18 November 2026  
**Context:** Phase P4 — Repository, development tooling, CI, and deployment foundation  

---

## 1. Context and Problem Statement

The platform is transitioning from a cricket-specific puzzle app (`crickiq`) into **GamePad.win**: a multi-category gaming platform supporting Card Games (Bhaabi, Court Piece, Mendicot), Puzzle Games (Merge Rush, Daily Flip, Word Ladder, Target Six), and Kids Games (Math, Memory, Colors). 

We need a monorepo workspace layout that:
1. Prevents circular dependencies between domain rules and multiplayer transport.
2. Isolates pure computational domain logic (Base Engine, Category Engines) from edge infrastructure (Cloudflare D1, Durable Objects, R2).
3. Supports independent versioning, rapid testing, and minimal token consumption for AI agents.

---

## 2. Decision: 4-Tier Monorepo Package Topology

We organize the monorepo into 4 strictly ordered dependency tiers using `pnpm-workspace.yaml`:

```text
e:/Alamia/crickame.com/
├── apps/
│   ├── web/                    # Tier 4: Player PWA Shell (Vite, Tailwind, DOM/CSS/SVG)
│   └── admin/                  # Tier 4: Admin & Moderation Console (Vite, React, Lucide)
├── packages/
│   ├── shared/                 # Tier 1: Platform DTOs, Envelopes, Error Codes, Common Contracts
│   ├── base-engine/            # Tier 1: GamePad Base Engine & GDK (Lifecycle, Reducer Runner, Render Adapter)
│   ├── card-engine/            # Tier 2: Card Category Engine (Tricks, Melds, Dealing, Penalty Logic)
│   ├── puzzle-engine/          # Tier 2: Puzzle Category Engine (Grids, Move Budgets, Solvers, Merge Rush)
│   ├── kids-engine/            # Tier 2: Kids Category Engine (Audio Prompts, Age Bands, Child Safety)
│   └── content/                # Tier 3: Static Decks, Challenge Banks, Audio Manifests
├── workers/
│   └── api/                    # Tier 3: Cloudflare Edge Worker (Hono, D1, Durable Objects, R2)
├── database/
│   ├── migrations/             # Sequential Forward SQL Migrations (0001_... to 00XX_...)
│   └── rollbacks/              # Inverse Rollback SQL Migrations
└── skills/                     # Reusable AI Agent Engineering Skills & Protocols
```

---

## 3. Dependency Graph & Constraints

```mermaid
graph TD
    AppWeb["apps/web"] --> PkgShared["packages/shared"]
    AppWeb --> PkgBase["packages/base-engine"]
    AppWeb --> PkgCard["packages/card-engine"]
    AppWeb --> PkgPuzzle["packages/puzzle-engine"]
    AppWeb --> PkgKids["packages/kids-engine"]
    
    AppAdmin["apps/admin"] --> PkgShared
    
    WorkerAPI["workers/api"] --> PkgShared
    WorkerAPI --> PkgBase
    WorkerAPI --> PkgCard
    WorkerAPI --> PkgPuzzle
    WorkerAPI --> PkgKids
    WorkerAPI --> PkgContent["packages/content"]
    
    PkgCard --> PkgBase
    PkgPuzzle --> PkgBase
    PkgKids --> PkgBase
    
    PkgBase --> PkgShared
    PkgContent --> PkgShared
```

### Invariant Dependency Rules:
1. **Tier 1 (`packages/shared`, `packages/base-engine`):** Zero monorepo dependencies (except `base-engine` consuming `shared`). Absolutely NO browser DOM, Node I/O, or Cloudflare bindings.
2. **Tier 2 (`card-engine`, `puzzle-engine`, `kids-engine`):** Pure deterministic state machines. May only depend on `packages/base-engine` and `packages/shared`.
3. **Tier 3 (`workers/api`, `packages/content`):** Owns edge persistence and orchestration. May consume Tier 1 and Tier 2.
4. **Tier 4 (`apps/web`, `apps/admin`):** Presentation only. Consumes shared contracts and engine types. State mutations flow through edge API or Durable Object WebSockets.

---

## 4. Consequences and Verification

- **Fast Testing:** Pure engine packages execute tests in milliseconds with 0 mocks.
- **Agent Token Efficiency:** An agent authoring a game module or category feature only needs to read `packages/shared/src/contracts/` and the target category engine.
- **Compatibility:** Monorepo builds cleanly via `pnpm build` and typechecks with `pnpm typecheck` (`tsc -b --force`).
