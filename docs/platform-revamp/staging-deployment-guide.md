# Cloudflare Staging Deployment and Verification Guide (P4-09)

**Version:** 1.0.0  
**Phase:** P4 — Repository, development tooling, CI, and deployment foundation  
**Status:** RATIFIED  
**Governing Standard:** [`skills/cloudflare-isolated-staging/SKILL.md`](../../skills/cloudflare-isolated-staging/SKILL.md)  

---

## 1. Verified Staging Architecture & Live Endpoints

GamePad staging is live, fully isolated, and active on Cloudflare:

| Component | Target URL | Health / Verification Check |
|---|---|---|
| **Player PWA** | `https://gamepad-staging.amr-shah.workers.dev/` | HTTP 200, PWA Assets, SPA Router |
| **Card Table Demo** | `https://gamepad-staging.amr-shah.workers.dev/card-table` | HTTP 200, 60 FPS DOM/CSS/SVG table |
| **Admin Dashboard** | `https://gamepad-admin-staging.amr-shah.workers.dev/` | HTTP 200, React dashboard shell |
| **API Worker** | `https://gamepad-staging-api.amr-shah.workers.dev/health` | HTTP 200 `{"status":"ok"}` |
| **Session Read API** | `https://gamepad-staging-api.amr-shah.workers.dev/api/session` | HTTP 200, Consolidated Session DTO (<20ms) |

---

## 2. Standard Deployment Sequence

```bash
# 1. Typecheck and Test Monorepo
pnpm typecheck
pnpm test

# 2. Apply any pending migrations to isolated staging D1
pnpm run db:migrate:staging

# 3. Deploy API Worker to Staging
pnpm --filter @crickiq/api exec wrangler deploy --env revamp-staging

# 4. Deploy Player Web PWA to Staging
pnpm --filter @crickiq/web exec wrangler deploy --env staging

# 5. Execute Staging Smoke Tests
curl.exe -i -s https://gamepad-staging-api.amr-shah.workers.dev/health
curl.exe -i -s https://gamepad-staging.amr-shah.workers.dev/
```

---

## 3. Production Non-Interference Verification

Whenever staging is deployed, verify that the production domains are operational and untouched:
```bash
curl.exe -i -s https://gamespad-win.amr-shah.workers.dev/
curl.exe -i -s https://gamespad-api.amr-shah.workers.dev/health
```
Both must return HTTP 200 with zero cross-talk to staging D1.
