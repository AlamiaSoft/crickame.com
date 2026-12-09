# Lesson 01 — `/api/wallet/grant` & Permissive CORS Hardening (`AUD-01`, `AUD-04`)

- **Date:** 2026-12-09
- **Resolved In:** Sprint 13 / `T1.1`
- **Root Cause:**
  1. `POST /api/wallet/grant` was mounted directly on `walletRouter` without an admin authorization guard, letting any player mint unbounded Coins via `X-Player-ID` and buy Coin-Funded Passes (`vip_all_access`, `ad_free`) for free.
  2. Global `cors()` reflected any incoming `Origin` (`origin: (origin) => origin || '*'`) alongside `credentials: true`.
  3. `/api/admin/*` allowed falling back to `DEFAULT_ADMIN_KEY` even if `ENVIRONMENT === 'production'` when `ADMIN_KEY` was absent.
- **Invariant Enforced (`workers/api/src/security.ts`):**
  1. All admin endpoints and `/api/wallet/grant` must validate credentials via `isAdminAuthorized(c)` (constant-time `timingSafeEqual`), failing closed in `ENVIRONMENT === 'production'` whenever `ADMIN_KEY`/`ADMIN_TOKEN` is unset.
  2. `resolveAllowedCorsOrigin` restricts `Access-Control-Allow-Origin` exclusively to explicit GAMEPAD.win origins, configured `env.WEB_APP_URL`, and localhost only outside production.
- **Verification Rule:** `workers/api/tests/security.test.ts` permanently asserts `401` on unauthenticated/production-fallback `/api/wallet/grant` calls and strict origin rejection.
