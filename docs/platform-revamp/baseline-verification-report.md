# GamePad Platform Revamp — Baseline Verification Report

**Verification Date:** 18 November 2026  
**Branch:** `revamp/platform-foundation`  
**Execution Environment:** Windows (x64), Node.js v20, pnpm 10.28.1  
**Verification Tooling:** Vitest v2.1.9, TypeScript 5.7.2, Vite v6.4.6, Workbox v7  

---

## 1. Executive Summary

A complete, non-destructive baseline verification was executed on `revamp/platform-foundation` before introducing any architectural changes or revamp implementations. 

| Verification Stage | Command Executed | Exit Code | Result | Key Metrics |
|---|---|:---:|:---:|---|
| **Typecheck** | `pnpm typecheck` (`tsc -b --force`) | 0 | PASSED | 0 type errors across all packages & apps |
| **Unit & Integration Tests** | `pnpm test` (`vitest run`) | 0 | PASSED | 22 test files passed, 260 tests passed (100%) |
| **Monorepo Build** | `pnpm build` | 0 | PASSED | All packages and apps built; PWA SW generated (64 precache entries) |

---

## 2. Detailed Test Suite Execution

```
 RUN  v2.1.9 E:/Alamia/crickame.com

 ✓ packages/game-engine/tests/platform-streaks.test.ts (9 tests) 6ms
 ✓ packages/game-engine/tests/grand-slam.test.ts (11 tests) 15ms
 ✓ packages/game-engine/tests/daily-flip.test.ts (13 tests) 10ms
 ✓ packages/game-engine/tests/word-ladder.test.ts (18 tests) 45ms
 ✓ packages/game-engine/tests/engine.test.ts (16 tests) 9ms
 ✓ packages/game-engine/tests/number-steps.test.ts (18 tests) 15ms
 ✓ workers/api/tests/games-adapters.test.ts (16 tests) 71ms
 ✓ packages/game-engine/tests/lifecycle.test.ts (34 tests) 9ms
 ✓ apps/web/tests/collectibles.test.ts (8 tests) 7ms
 ✓ workers/api/tests/wallet.test.ts (8 tests) 28ms
 ✓ workers/api/tests/duels-platform.test.ts (6 tests) 30ms
 ✓ workers/api/tests/api.test.ts (39 tests) 60ms
 ✓ packages/game-engine/tests/streak.test.ts (8 tests) 5ms
 ✓ workers/api/tests/migration.test.ts (6 tests) 25ms
 ✓ packages/game-engine/tests/runtime.test.ts (5 tests) 6ms
 ✓ packages/game-engine/tests/badges.test.ts (3 tests) 6ms
 ✓ packages/puzzle-engine/tests/engine.test.ts (4 tests) 6ms
 ✓ packages/content/tests/content.test.ts (8 tests) 14ms
 ✓ workers/api/tests/games.test.ts (8 tests) 367ms
 ✓ workers/api/tests/session-platform.test.ts (1 test) 12ms
 ✓ workers/api/tests/leaderboard.test.ts (3 tests) 14ms
 ✓ packages/game-engine/tests/target-six.test.ts (18 tests) 1109ms

 Test Files  22 passed (22)
      Tests  260 passed (260)
   Duration  1.94s
```

---

## 3. Monorepo Build Execution

- **`packages/shared`**: Built via `tsc`.
- **`packages/puzzle-schema`**: Built via `tsc`.
- **`packages/game-engine`**: Built via `tsc`.
- **`packages/puzzle-engine`**: Built via `tsc`.
- **`packages/content`**: Built via `tsc`.
- **`apps/admin`**: Built via `tsc && vite build` (Vite v6.4.6, 1577 modules transformed, chunk size: 226.73 kB js, 23.50 kB css).
- **`apps/web`**: Built via `tsc && vite build` (Vite v6.4.6, 99 modules transformed, PWA v2.0.0 Workbox service worker generated with 64 precached assets).

---

## 4. Discovered Baseline Risks & Observations

1. **Staging D1 Database ID Overlap:**
   - In [`workers/api/wrangler.toml`](file:///e:/Alamia/crickame.com/workers/api/wrangler.toml#L33), the staging environment configuration references `database_id = "b0d0399a-359e-49e4-af1e-d14f206345d6"`, which is identical to the production database ID.
   - **Remediation:** The revamp staging environment (`gamepad-api-staging`) must require and use a distinct, isolated staging D1 database ID.
2. **CJS Vite Node API deprecation warning:**
   - Minor warning during test runner start (`The CJS build of Vite's Node API is deprecated`). Does not affect test runs or runtime bundles.
