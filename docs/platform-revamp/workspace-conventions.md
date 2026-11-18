# GamePad Workspace Conventions, Naming, and Dependency Rules (P4-03)

**Version:** 1.0.0  
**Phase:** P4 — Repository, development tooling, CI, and deployment foundation  
**Status:** RATIFIED  

---

## 1. Package Naming Conventions

All monorepo packages follow the `@crickiq/*` (or aliased `@gamepad/*`) namespace during the migration period to ensure seamless pnpm workspace linking without breaking current imports.

| Package / App | Scope / Name | Purpose |
|---|---|---|
| `packages/shared` | `@crickiq/shared` | Platform contracts, DTOs, Envelopes, Error Codes |
| `packages/base-engine` | `@crickiq/base-engine` (or `game-engine`) | GamePad Base Engine & GDK (pure lifecycle, reducer, render adapter) |
| `packages/card-engine` | `@crickiq/card-engine` | Card Category Engine (tricks, trump, penalty, hands) |
| `packages/puzzle-engine` | `@crickiq/puzzle-engine` | Puzzle Category Engine (grids, moves, solvers, Merge Rush) |
| `packages/kids-engine` | `@crickiq/kids-engine` | Kids Category Engine (safe bands, audio guidance) |
| `packages/content` | `@crickiq/content` | Seeded content banks, decks, and audio registries |
| `workers/api` | `@crickiq/api` | Cloudflare Edge Worker API & Durable Objects |
| `apps/web` | `@crickiq/web` | Player PWA Shell |
| `apps/admin` | `@crickiq/admin` | Admin & Moderation Dashboard |

---

## 2. Versioning & Dependency Rules

1. **Workspace Protocol (`workspace:*`):** Internal package dependencies must always use pnpm workspace resolution (`"workspace:*"` or `"link:../..."`).
2. **Deterministic Locking:** The repository uses `pnpm-lock.yaml` with frozen lockfile enforcement in CI (`pnpm install --frozen-lockfile`).
3. **No Circular Dependencies:** A lower-tier package may NEVER import from a higher-tier package:
   - `packages/shared` imports nothing internal.
   - Domain engines import ONLY `packages/shared` (and `base-engine`).
   - UI (`apps/*`) and Workers (`workers/*`) import shared contracts and engines.
4. **Third-Party Dependency Discipline:**
   - Permissive licenses only (MIT, Apache-2.0, BSD-3-Clause).
   - Zero GPL / AGPL dependencies.
   - Non-adoptions are strictly enforced (No PixiJS, boardgame.io, Colyseus, Howler.js, Capacitor, etc.).

---

## 3. TypeScript Compilation Standards

- All packages must extend standard strict compiler options:
  - `"strict": true`
  - `"noImplicitAny": true`
  - `"exactOptionalPropertyTypes": false` (for practical DTO optionality)
  - `"moduleResolution": "bundler"` or `"node"`
- Workspace-wide typechecking is executed via `pnpm typecheck` (`tsc -b --force`). All packages must build with 0 warnings or errors.
