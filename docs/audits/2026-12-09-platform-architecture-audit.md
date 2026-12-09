# GAMEPAD.win — Platform Architecture & Readiness Audit Report

- **Audit Date:** 2026-12-09
- **Audited Branch / Commit:** `feat/game-studio-integration` @ `a13d6b4`
- **Remediation Branch:** `chore/sprint-13-architecture-hardening`
- **Auditor Scope:** End-to-end architecture review across `apps/web` (`play.gamepad.win`), `workers/api` (`api.gamepad.win`), `apps/getaway` (`cards.gamepad.win`), `packages/game-engine`, `database/migrations`, production build artifacts, and monorepo Vitest suite.

---

## 1. Executive Verdict

GAMEPAD.win has established strong domain and edge-computing foundations: shared pure-TypeScript Single Source of Truth (`@crickiq/game-engine`), immutable coin ledger accounting in D1, 20,075 deterministic annual stages generated from seeded PRNGs, COPPA isolation for `/kids`, and 4 revenue-protecting Coin-Funded Passes.

At the same time, rapid feature expansion has introduced **critical P0 security exposures**, **6 failing test suites (10/593 failing tests)**, a **4.80 MB PWA precache payload**, and **monolithic backend/frontend modules**. Closing the P0 security findings and test regressions is mandatory before scaling public traffic or adding paid billing.

### Architecture Scorecard

| Dimension | Score | Verdict |
|---|---:|---|
| **Domain & Shared SOT (`@crickiq/game-engine`)** | **8.5 / 10** | Clean pure-TS catalog, scoring SOT, and pass entitlements shared across client & edge. |
| **Economy & Ledger Integrity (D1)** | **8.0 / 10** | Immutable `credit_ledger`, idempotency keys, atomic pass purchases, extensible `player_entitlement_grants`. |
| **Security & Identity Architecture** | **3.0 / 10** | **Blocker:** Unauthenticated `/api/wallet/grant`, unsigned `X-Player-ID` header impersonation, plaintext `ADMIN_KEY` in Git, permissive CORS. |
| **Performance & Mobile PWA Readiness** | **5.0 / 10** | 4.80 MB PWA precache (`124` entries), 1.23 MB logo PNG, 685.7 KB eager `arcadePlay` chunk loading all 11 engines upfront. |
| **Test & Release Hygiene** | **5.5 / 10** | 65/71 suites pass; 6 suites (10 tests) fail from un-updated Milestone A/B assertions + 3 real regressions. |
| **Maintainability & Modularity** | **5.5 / 10** | Monoliths (`db.ts` 121.3 KB, `App.tsx` 85.7 KB, `session-store.js` 74.5 KB untyped JS), 43 HTML entries with dead pages, dual audio engines. |
| **Multiplayer, UGC & Competitive Depth** | **6.5 / 10** | Strong `GamepadRoomDO` on Cards + deterministic seeds; Ludo/Carrom lack DO rooms, UGC is `localStorage`-only, arcade lacks run attestation. |
| **Overall Platform Maturity** | **6.0 / 10** | **Strong Beta Foundation — Requires Security Hardening & Performance Diet Before Scale.** |

---

## 2. Architectural Strengths (Preserve)

1. **Shared Pure SOT (`packages/game-engine`):** `game-catalog.ts`, `scoring-sot.ts`, and `passes-catalog.ts` drive both UI estimates and server validation (`workers/api`).
2. **D1 Financial & Grant Integrity (`workers/api/src/wallet.ts`):** `credit_ledger` (`UNIQUE idempotency_key`, `ON DELETE RESTRICT`), conditional balance debits, atomic `db.batch()` pass purchases, and normalized `player_entitlement_grants` (`grant_type`, `status`, `expires_at`, `revoked_at`, `ledger_id`).
3. **Minimal-API Session Hydration:** Single `GET /api/session` + `GET /api/catalog/metrics` avoids waterfall latency, backed by reversible optimistic UI on `window.gamepadSession`.
4. **Zero-Backend Deterministic Scale:** `mulberry32` + `hashString` generates 20,075 reproducible daily stages/year (`scripts/generate-year-levels.ts`) plus zero-backend `?duel=`, `?ugc=`, and `?golf_ugc=` sharing.
5. **COPPA & Ad-Revenue Boundaries:** Kids Zone (`/kids`, `/piano`, `/bubbles`) stays isolated from ads, coins, leaderboards, and text reviews; `coin_booster` and `creator_pass` leave ads enabled.

---

## 3. Audit Findings Registry (Live Tracking)

| ID | Severity | Category | Finding | Evidence / File(s) | DAG Task | Status |
|---|---|---|---|---|---|---|
| `AUD-01` | **P0 Critical** | Security | Public unauthenticated `POST /api/wallet/grant` lets any caller mint arbitrary Coins | `workers/api/src/wallet.ts:1519-1551` | `T1.1` | Verified Closed |
| `AUD-02` | **P0 Critical** | Security | Unsigned `X-Player-ID` header trust model across wallet, scoring, and review writes | `workers/api/src/session-auth.ts`, `wallet.ts`, `scoring.ts`, `games.ts` | `T1.3` | Verified Closed (`ADR-008`) |
| `AUD-03` | **P0 Critical** | Security | Plaintext `ADMIN_KEY` committed in Git (`crickiq-admin-secret-2026`, `gamepad-admin-secret-2026`) | `workers/api/wrangler.toml`, `apps/web/wrangler.jsonc` | `T1.2` | Verified Closed (Repo Clean; Rotate CF Secrets Pre-Deploy) |
| `AUD-04` | **P0 Critical** | Security | Origin-reflecting CORS (`origin => origin \|\| '*'`) with `credentials: true` | `workers/api/src/index.ts:71-76` | `T1.1` | Verified Closed |
| `AUD-05` | **P0 High** | Security | No edge rate-limiting on write endpoints; client-triggered `/api/wallet/reward-drop` | `workers/api/src/rate-limit.ts`, `index.ts`, `wallet.ts` | `T1.4` | Verified Closed |
| `AUD-06` | **P1 High** | Reliability | 6 failing Vitest suites (10/593 failing tests): 3 stale Milestone A/B assertions + 3 regressions | `scoring-sot.test.ts`, `routes.test.ts`, `shell-components.test.ts`, `kids-progress.test.ts`, `fullscreen.test.ts`, `api.test.ts` | `T2.1`, `T2.2` | Verified Closed |
| `AUD-07` | **P1 High** | Release | No enforced full-monorepo Vitest + typecheck CI gate blocking broken commits | `.github/workflows/pr-checks.yml` | `T2.3` | Verified Closed |
| `AUD-08` | **P1 High** | Performance | 4.80 MB PWA precache (`124 entries`) & 2.1 MB unoptimized PNGs (`gamepad-logo.png` 1.23 MB, OG 568 KB, icon-512 287 KB) | `apps/web/vite.config.ts`, `apps/web/public/assets/` | `T3.1` | Verified Closed (`620.68 KiB` / `15 entries`) |
| `AUD-09` | **P1 High** | Performance | 685.7 KB monolithic `arcadePlay` JS chunk eagerly imports all 11 engines + 3 Studio modals | `apps/web/src/arcade-suite/App.tsx` | `T3.2` | Verified Closed (`388.86 kB` / `106.86 kB` gz, `ADR-009`) |
| `AUD-10` | **P1 Medium** | Architecture | Dual audio engines (`arcade-suite/game/audio.ts` vs platform `SoundEngine`) bypass header mixer | `apps/web/src/arcade-suite/game/audio.ts` | `T3.3` | Verified Closed (`EarSafeMasterBus` + `gpad_sound_muted` sync) |
| `AUD-11` | **P1 Medium** | Maintainability | Backend monolith `workers/api/src/db.ts` (121.3 KB) & out-of-order migration `0099_seed_minefield_codebreak.sql` | `workers/api/src/db/*`, `database/migrations/README.md` | `T4.1` | Verified Closed (`0.3 KB` barrel + 7 domain modules `<34 KB`) |
| `AUD-12` | **P1 Medium** | Maintainability | Untyped `apps/web/public/session-store.js` (74.5 KB) outside Vite TS + dead legacy HTML pages (43 entries) | `apps/web/src/services/session-store.ts`, `apps/web/vite.config.ts` | `T4.2` | Verified Closed (`session-store-*.js` 14.01 kB gz; precache `592.93 KiB` / `15 entries`; pruned `games.html`, `card-table.html`) |
| `AUD-13` | **P1 Medium** | Maintainability | 2,360-line `apps/web/src/arcade-suite/App.tsx` (85.7 KB) orchestrating 11 engine lifecycles in one component | `apps/web/src/arcade-suite/App.tsx`, `game/hudDefaults.ts`, `game/engineMount.ts`, `components/{StudioPickerModal,PauseOverlay,ArcadeControlBar}.tsx` | `T4.3` | Verified Closed (`App.tsx` `54.5 KB`; `arcadePlay` `391.25 kB` / `107.61 kB` gz; `perf-budget.test.ts` guarded) |

---

## 4. Sprint 14 Strategic Backlog (P2 — Post-Hardening Growth & Retention)

1. **Leaderboard Anti-Cheat (`runToken` + Duration Telemetry):** Issue a short-lived `runToken` when a run starts and require elapsed duration sanity checks on `POST /api/scores/record` to prevent ceiling-score spoofing.
2. **Elo Rating UI Clarity:** Label Elo strictly as *Duel Rating (Unranked until 1st PvP Match)* or hide it outside PvP/Duel surfaces so solo players are not confused by static `1200`.
3. **Creator Studio D1 Cloud Sync & Community Gallery:** Persist Creator Studio levels (`arcadeUgc.ts`, `golfUgc.ts`) into a `ugc_levels` D1 table so paid `creator_pass` holders keep creations across devices and feed a playable *Community Levels* browser.
4. **Live Board Multiplayer (`GamepadRoomDO`):** Extend `GamepadRoomDO` WebSocket room invites to **Classic Ludo, Turbo Ludo, and Carrom Strike**.
5. **Fiat Monetization Bridge & Retention Funnel:** Wire Stripe/Paddle webhooks into existing `player_entitlement_grants` (`grant_type: 'subscription' | 'iap'`) and surface D1/D7 retention + pass conversion telemetry in Admin Analytics.
