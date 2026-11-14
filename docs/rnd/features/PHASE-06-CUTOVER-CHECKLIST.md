# Phase 06 — Canonical Domain Operational Cutover Checklist & Playbook

> **Target Canonical Domain:** `https://gamepad.win`  
> **Legacy Origin:** `https://crickiq-web.amr-shah.workers.dev` (and `https://crickiq.com`)  
> **API Origin:** `https://crickiq-api.amr-shah.workers.dev` (Transitioning to `https://api.gamepad.win`)  
> **Status:** READY FOR OWNER AUTHORIZATION (Implementation Guidance & Operational Runbook Only)  
> **Safety Rule:** This document guides operations. Under no circumstances should automated agents perform DNS record changes, Cloudflare route modifications, production deployments, or Google OAuth origin updates without explicit, separate product owner authorization.

---

## 1. Inventory of Origins & Endpoints

| Environment | Web Frontend Origin | API Endpoint Origin | Storage / D1 Database |
|---|---|---|---|
| **Staging / Current Workers** | `https://crickiq-web.amr-shah.workers.dev` | `https://crickiq-api.amr-shah.workers.dev` | Cloudflare D1 `crickiq-db` (prod) |
| **Target Canonical Production** | `https://gamepad.win` | `https://api.gamepad.win` (or `/api/*` reverse proxy) | Cloudflare D1 `crickiq-db` (same DB) |
| **Legacy Domain (Post-Cutover)** | `https://crickiq.com` | Redirect to `https://gamepad.win/crickiq` | N/A (301 redirect with path mapping) |

---

## 2. Pre-Cutover Verification Gates (Completed in Code)

- [x] **Environment-Driven Origin Config:**
  Frontend templates and `session-store.js` dynamically resolve `window.CRICKIQ_CONFIG.API_BASE` or fall back cleanly to current host without hardcoded dev URLs.
- [x] **Secure Tokenized Identity Bridge:**
  Endpoint `/api/migration/token` issues short-lived (5-min TTL), single-use cryptographic tokens (`migtk_*`) bound to target origin.
  Endpoint `/api/migration/exchange` atomically consumes tokens to retrieve existing anonymous `playerId`. Replay attacks return HTTP 400.
  Zero raw player IDs in query parameters or browser history.
- [x] **Additive D1 Schema Migrations:**
  Migration `0007_multi_game_challenges.sql` prepared for 1v1 multi-game duels across CrickIQ, GridLock, Minefield, and CodeBreak.
- [x] **Monorepo Test Suite Verification:**
  156/156 Vitest unit/integration tests passing.
  E2E Playwright verification suites passing for lifecycle, rebrand, and multi-game leaderboards.

---

## 3. Step-by-Step Cutover Execution Sequence (Owner Runbook)

When authorized by product owner, execute the cutover in the following exact order:

### Stage A: DNS & Cloudflare Zone Preparation
1. **Add Custom Domain to Cloudflare:**
   - In Cloudflare Dashboard, verify zone `gamepad.win`.
   - Set SSL/TLS mode to **Full (Strict)**.
   - Configure DNS CNAME:
     - `gamepad.win` $\to$ Cloudflare Pages / Workers Web deployment.
     - `api.gamepad.win` $\to$ Cloudflare Worker API deployment.
2. **Configure Cloudflare Workers Route:**
   - Attach Worker `crickiq-api` to route `api.gamepad.win/*`.
   - Ensure CORS headers allow origins: `https://gamepad.win`, `https://www.gamepad.win`, and `https://crickiq-web.amr-shah.workers.dev` (during transition).

### Stage B: Google OAuth Console Configuration
1. Open [Google Cloud Console Credentials](https://console.cloud.google.com/apis/credentials).
2. Select Web Client ID for CrickIQ / GAMEPAD.win.
3. Under **Authorized JavaScript origins**, add:
   - `https://gamepad.win`
   - `https://www.gamepad.win`
4. Under **Authorized redirect URIs**, add:
   - `https://gamepad.win`
5. Save changes (allow 5-10 minutes for Google propagation).

### Stage C: D1 Database Migration Application
Execute the additive migration against the production D1 binding:
```bash
npx wrangler d1 execute crickiq-db --file=database/migrations/0007_multi_game_challenges.sql
```
Verify table schema:
```bash
npx wrangler d1 execute crickiq-db --command="PRAGMA table_info(challenges);"
```

### Stage D: Web Application Deployment
1. Build production bundles:
   ```bash
   pnpm run build
   ```
2. Deploy web assets to Cloudflare Pages / Workers:
   ```bash
   npx wrangler pages deploy apps/web/dist --project-name=gamepad-web
   ```

### Stage E: Legacy Traffic Redirection & Tokenized Migration
1. On the legacy web worker (`crickiq-web.amr-shah.workers.dev` / `crickiq.com`), activate the client migration banner:
   - If player visits legacy origin, prompt: "GAMEPAD.win is live! Click to transfer your streaks and stats seamlessly."
   - Clicking calls `POST /api/migration/token`, receives opaque token `migtk_...`, and redirects to `https://gamepad.win/?token=migtk_...`.
   - `gamepad.win` exchanges token via `POST /api/migration/exchange` and writes verified `crickiq_player_id` into new origin's localStorage.
2. Once transition window (14 days) concludes, convert legacy DNS to HTTP 301 Permanent Redirects:
   - `crickiq.com/play.html` $\to$ `gamepad.win/play.html`
   - `crickiq.com/games.html` $\to$ `gamepad.win/games.html`
   - `crickiq.com/ranks.html` $\to$ `gamepad.win/ranks.html`
   - `crickiq.com/stats.html` $\to$ `gamepad.win/stats.html`
   - `crickiq.com/duels.html` $\to$ `gamepad.win/duels.html`
   - `crickiq.com/` $\to$ `gamepad.win/`

---

## 4. Rollback & Contingency Procedure

If critical regressions occur post-cutover (e.g. Google Sign-In failure, CORS blocks, or D1 connection timeouts):

1. **Immediate DNS / Traffic Rollback:**
   - Switch DNS CNAME for `gamepad.win` to maintenance placeholder or revert worker routes.
   - Traffic continues to operate seamlessly on `https://crickiq-web.amr-shah.workers.dev` without loss of player data.
2. **Database Rollback:**
   - Migration `0007_multi_game_challenges.sql` is strictly additive (adds nullable/default columns `game_id`, `challenge_date`, `duration_seconds`).
   - Legacy CrickIQ API continues reading existing columns (`puzzle_id`, `creator_score`, `creator_attempts`) with 100% backward compatibility. No table drop or data restore needed.
3. **Identity Token Revocation:**
   - Memory store automatically expires unconsumed migration tokens after 5 minutes.
   - In-flight players retain their existing `crickiq_player_id` in localStorage.

---

## 5. Monitoring & Health Thresholds

Monitor the following metrics in Cloudflare Web Analytics and Worker Logs:
- **HTTP 5xx Error Rate:** Must remain below 0.1% over any 5-minute window.
- **Worker CPU Execution Time:** Sub-20ms median, sub-50ms 95th percentile.
- **D1 Read/Write Latency:** Sub-15ms query execution.
- **Google OAuth Verification:** 100% success on valid tokens; zero origin mismatch errors.
- **Migration Token Exchange:** Ratio of token issuance to successful exchange $\ge 95\%$.
