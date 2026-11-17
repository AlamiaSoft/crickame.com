---
name: gamepad-platform-feature
description: Disciplined protocol and verified implementation patterns for adding full-stack platform features across Cloudflare D1, Hono Workers API, Shared Contracts, and Web Client Session Store with minimal token exploration.
---

# GAMEPAD Platform Feature Authoring Protocol

This skill guides AI agents and engineers through adding, modifying, or extending platform-level capabilities in the GAMEPAD.win codebase (e.g. session endpoints, player wallets, entitlements, telemetry, or game lifecycle hooks).

Follow this workflow to maintain architectural integrity, avoid token waste, and prevent common Cloudflare D1 and edge concurrency pitfalls.

---

## 1. The Token-Efficiency Principle

Do not perform wide, exploratory searches across the repository. Most platform features touch a predictable subset of 4 architectural layers. 

Before inspecting source files or writing code, **declare the Layer Manifest** for your feature:

### The Layer Manifest Matrix

| Layer | Path | Inspect Only If... | Verified Pattern Reference |
| :--- | :--- | :--- | :--- |
| **1. Database** | `database/migrations/` | Adding/altering tables, views, or indexes | [references/d1-patterns.md](file:///e:/Alamia/crickame.com/skills/gamepad-platform-feature/references/d1-patterns.md) |
| **2. Shared Contracts** | `packages/shared/src/types.ts` | Data models cross the client-API boundary | `packages/shared/src/types.ts` |
| **3. API & Edge Worker** | `workers/api/src/` | Adding endpoints, business rules, or auth | [references/hono-api-patterns.md](file:///e:/Alamia/crickame.com/skills/gamepad-platform-feature/references/hono-api-patterns.md) |
| **4. Central Session** | `apps/web/public/session-store.js` | State must hydrate multiple screens/views | [references/session-store-patterns.md](file:///e:/Alamia/crickame.com/skills/gamepad-platform-feature/references/session-store-patterns.md) |

> **Rule:** If a feature only touches Layers 2 and 3 (e.g. an API endpoint using existing tables), **do not create a migration** and **do not modify session-store.js**. Only touch the layers in your manifest.

---

## 2. Standard 5-Step Workflow

### Step 1: Declare the Feature Manifest
State clearly:
1. Feature Name & Objective
2. Layers Touched (e.g., Layers 1, 2, 3, 4)
3. Concurrency / Idempotency requirements (e.g., financial ledger, state mutation)

### Step 2: Layer 1 — Database & Migration (If Touched)
- Create sequential migration: `database/migrations/00XX_<feature_slug>.sql`.
- Follow SQLite / Cloudflare D1 constraints:
  - Financial/audit tables **must use `ON DELETE RESTRICT`** (never cascade financial records).
  - Use `idempotency_key TEXT UNIQUE` for financial or transactional mutations.
  - Foreign keys must be indexed.
  - Use `datetime('now')` for timestamps.
- Validate syntax using `workers/api/tests/migration.test.ts`.

### Step 3: Layer 2 — Shared Contract (If Touched)
- Open `packages/shared/src/types.ts`.
- Export unambiguous TypeScript interfaces for Request DTO and Response DTO.
- Ensure strict types (no implicit `any`, define string literals for statuses/types).
- Run `pnpm typecheck` in `packages/shared/`.

### Step 4: Layer 3 — Worker API Route & Services (If Touched)
- Create or extend domain service under `workers/api/src/<domain>.ts`.
- Mount route in `workers/api/src/index.ts` or appropriate sub-router.
- Invariants:
  - **Batch Queries**: When performing multiple D1 writes or mutations, use `await db.batch([...])` to ensure atomic execution.
  - **Optimistic Concurrency**: Always inspect `results[i]?.meta?.changes` to verify affected rows.
  - **Player Auth Context**: Extract player identity via `c.req.header('X-Player-ID')` with regex validation (`/^[a-zA-Z0-9_-]{8,80}$/`).
  - **Consolidated Session**: If the feature modifies core player profile or wallet state, integrate it into `getSessionState` in `workers/api/src/db.ts` so `GET /api/session` returns the updated state in a single edge call.

### Step 5: Layer 4 — Client Store & UI Hydration (If Touched)
- Update `apps/web/public/session-store.js` to parse the new fields from `session.player` or root session.
- Dispatch standard custom event: `window.dispatchEvent(new CustomEvent('gamepad-<domain>-updated', { detail }))`.
- Client views listen to this event rather than making independent network waterfalls.

---

## 3. Mandatory Verification Checklist

Before considering a platform feature complete, an agent must verify:
- [ ] **Typecheck**: `pnpm typecheck` passes with zero errors across all workspaces.
- [ ] **Test Coverage**: Dedicated test file created in `workers/api/tests/<feature>.test.ts` covering:
  - Happy path.
  - Idempotency & duplicate submission handling.
  - Error states (unauthorized, invalid payload, insufficient balance/resources).
- [ ] **All Tests Green**: `pnpm test` passes 100%.
- [ ] **Knowledge Capture**: Any new schema or API invariant is documented in `.ai/transient/sprint/00-current-state.md` or `.ai/permanent/architecture/`.
