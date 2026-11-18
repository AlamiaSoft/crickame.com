---
name: gamepad-platform-feature
description: Disciplined protocol and verified implementation patterns for adding full-stack platform features across Cloudflare D1, Hono Workers API, Durable Objects, R2, Shared Contracts, and Central Session Store conforming to the GamePad platform revamp.
---

# GAMEPAD Platform Feature Authoring Protocol

This skill guides AI agents and engineers through adding, modifying, or extending platform-level capabilities in the GAMEPAD.win multi-category gaming platform (e.g. session endpoints, player profiles, Durable Object multiplayer rooms, voice messages, wallets, or category engine hooks).

Follow this workflow to maintain architectural integrity, avoid token waste, and prevent common Cloudflare D1, Durable Objects, and edge concurrency pitfalls.

---

## 1. The Token-Efficiency Principle

Do not perform wide, exploratory searches across the repository. Platform features touch a predictable subset of 6 architectural layers.

Before inspecting source files or writing code, **declare the Layer Manifest** for your feature:

### The Layer Manifest Matrix

| Layer | Path | Inspect Only If... | Verified Pattern Reference |
| :--- | :--- | :--- | :--- |
| **1. Relational Database** | `database/migrations/` | Adding/altering D1 tables, views, or indexes | [references/d1-patterns.md](file:///e:/Alamia/crickame.com/skills/gamepad-platform-feature/references/d1-patterns.md) |
| **2. Shared Contracts** | `packages/shared/src/contracts/` or `types.ts` | Data models, DTOs, commands, or events cross client-API-room boundaries | `packages/shared/src/contracts/` |
| **3. API & Edge Worker** | `workers/api/src/` | Adding Hono routes, business logic, identity security, or auth guards | [references/hono-api-patterns.md](file:///e:/Alamia/crickame.com/skills/gamepad-platform-feature/references/hono-api-patterns.md) & `docs/platform-revamp/identity-schema-spec.md` |
| **4. Central Session & UI Primitives** | `apps/web/public/session-store.js` & `apps/web/src/components/primitives/` | State hydration, shared UI states (loading, error, empty, reconnect), or accessible design primitives | [references/session-store-patterns.md](file:///e:/Alamia/crickame.com/skills/gamepad-platform-feature/references/session-store-patterns.md) & `apps/web/src/components/primitives/states.ts` |
| **5. Realtime Rooms (DO)** | `workers/api/src/rooms/` (or DO packages) | Room lifecycle, turn timers, or WebSockets | GP-ADR-003 & Durable Objects patterns |
| **6. Media & Audio Storage**| Cloudflare R2 | Uploading/retrieving voice notes or audio media | GP-ADR-010 (MediaRecorder + R2) |

> **Rule:** If a feature only touches Layers 2 and 3 (e.g. an API endpoint using existing tables), **do not create a migration** and **do not modify session-store.js**. Only touch the layers in your manifest.

---

## 2. Standard 6-Step Workflow

### Step 1: Declare the Feature Manifest & Revamp Category
State clearly:
1. Feature Name & Category (`core`, `card`, `puzzle`, or `kids`)
2. Layers Touched (e.g. Layers 1, 2, 3, 4)
3. Concurrency / Idempotency / Secrecy requirements (e.g. financial ledger, turn timer, secret challenge)
4. Child Safety Check: Does this feature touch Kids experiences? If yes, assert strict separation from adult wallets and open communication.

### Step 2: Layer 1 — Relational Database & Migrations (If Touched)
- Create sequential migration: `database/migrations/00XX_<feature_slug>.sql`.
- Follow SQLite / Cloudflare D1 constraints:
  - Financial/audit tables **must use `ON DELETE RESTRICT`** (never cascade financial records).
  - Use `idempotency_key TEXT UNIQUE` for financial or transactional mutations.
  - Foreign keys must be indexed.
  - Use `datetime('now')` for timestamps.
- Validate syntax using `workers/api/tests/migration.test.ts`.
- **Environment Isolation Invariant:** Staging migrations must apply to `gamepad-db-staging` only (never production). Refer to [`skills/cloudflare-isolated-staging/SKILL.md`](file:///e:/Alamia/crickame.com/skills/cloudflare-isolated-staging/SKILL.md).

### Step 3: Layer 2 — Shared Contract (If Touched)
- Open `packages/shared/src/contracts/` (or `types.ts` for legacy DTOs).
- Export unambiguous TypeScript interfaces for Request DTO, Response DTO, Command envelopes, or Event payloads.
- Ensure strict types (no implicit `any`, define string literals for statuses/types).
- Run `pnpm typecheck` in `packages/shared/`.

### Step 4: Layer 3 — Worker API Route & Services (If Touched)
- Create or extend domain service under `workers/api/src/<domain>.ts`.
- Mount route in `workers/api/src/index.ts` or appropriate sub-router.
- Invariants:
  - **Batch Queries**: When performing multiple D1 writes or mutations, use `await db.batch([...])` to ensure atomic execution.
  - **Optimistic Concurrency**: Always inspect `results[i]?.meta?.changes` to verify affected rows.
  - **Player Auth Context**: Extract internal GamePad player identity via `c.req.header('X-Player-ID')` with regex validation (`/^[a-zA-Z0-9_-]{8,80}$/`). Google Auth is an identity provider, not the internal player ID.
  - **Consolidated Session**: If the feature modifies core player profile, streak, or wallet state, integrate it into `getSessionState` in `workers/api/src/db.ts` so `GET /api/session` returns the updated state in a single sub-20ms edge call.

### Step 5: Layer 4 — Client Store, Design Primitives & UI States (If Touched)
- Update `apps/web/public/session-store.js` (or typed module) to parse new fields from `session.player` or root session.
- Dispatch standard custom event: `window.dispatchEvent(new CustomEvent('gamepad-<domain>-updated', { detail }))`.
- For UI states, use the shared accessible primitives in `apps/web/src/components/primitives/`:
  - `createLoadingState` / `createErrorState` / `createEmptyState` / `createReconnectBanner` / `createMaintenanceState` (`states.ts`).
  - `createButton`, `createCard`, `createBadge`, `AccessibleModal`.
  - For PWA events, use `pwaManager` from `apps/web/src/components/pwa-prompt.ts`.

### Step 6: Layer 5 & 6 — Realtime Rooms (DO) & Media (R2) (If Touched)
- **Cloudflare Durable Objects & Room State Machine (P8):**
  - Implement server-authoritative room state machine using `RoomStateMachine` (`packages/game-engine/src/rooms/room-state-machine.ts`).
  - Rooms lifecycle: `LOBBY` -> `STARTING` -> `IN_MATCH` -> `MATCH_ENDED` -> `LOBBY` (multi-match persistent room).
  - Enforce 10-second bot grace period (`evaluateGraceTimeout`): substitute with AI bot proxy if disconnected during active match; reclaim seat seamlessly upon reconnect.
  - Expose room endpoints via `workers/api/src/rooms/router.ts`: `POST /api/rooms`, `GET /api/rooms` (public discovery), `POST /api/rooms/join`, `POST /:id/ready`, `POST /:id/start`, `POST /:id/rematch`.
- **R2 Voice Media:** Validate MIME type (`audio/webm`, `audio/mp4`), enforce maximum duration/file-size limits, store metadata in D1, and generate scoped presigned or proxy URLs.

---

## 3. Product & Safety Invariants

1. **Server Authority:** Game outcomes, scoring, turns, and rewards must be validated on the server. Never trust client claims.
2. **Child Safety:** Child profiles (`/kids`) must have guardian controls and zero hooks into cashable rewards, financial wallets, or unmoderated audio/chat.
3. **Non-Gambling:** No wagering, betting, or chance-based pay-to-play mechanics.
4. **Environment Isolation:** Staging environments (`gamepad-staging`, `gamepad-admin-staging`, `gamepad-staging-api`) must use isolated D1 and R2 resources. Never point staging to production databases.

---

## 4. Mandatory Verification Checklist

Before considering a platform feature complete, an agent must verify:
- [ ] **Typecheck**: `pnpm typecheck` passes with zero errors across all workspaces.
- [ ] **Test Coverage**: Dedicated test file created in `workers/api/tests/<feature>.test.ts` covering:
  - Happy path.
  - Idempotency & duplicate submission handling.
  - Error states (unauthorized, invalid payload, insufficient balance/resources).
- [ ] **All Tests Green**: `pnpm test` passes 100%.
- [ ] **Staging Verified**: Staging deployment verified on `gamepad-staging` without impacting production.
