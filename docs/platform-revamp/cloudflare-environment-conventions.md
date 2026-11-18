# Cloudflare Environment, Bindings, and Secret Handling Conventions (P4-07)

**Version:** 1.0.0  
**Phase:** P4 — Repository, development tooling, CI, and deployment foundation  
**Status:** RATIFIED  
**Governing Standard:** [`skills/cloudflare-isolated-staging/SKILL.md`](../../skills/cloudflare-isolated-staging/SKILL.md)  

---

## 1. Environment Architecture & Binding Matrix

GamePad maintains complete physical isolation between **Production** and **Staging** on Cloudflare:

| Resource Type | Production (`gamespad-win.amr-shah.workers.dev`) | Staging (`gamepad-staging.amr-shah.workers.dev`) | Local Development |
|---|---|---|---|
| **PWA App Worker** | `gamespad-win` | `gamepad-staging` | Local Vite dev (`localhost:5173`) |
| **Admin App Worker** | `gamepad-admin-prod` | `gamepad-admin-staging` | Local Vite dev (`localhost:5174`) |
| **API Worker** | `gamespad-api` | `gamepad-staging-api` | Local Miniflare (`localhost:8787`) |
| **D1 Database** | `crickiq-db` (`b0d0399a-359e-49e4-af1e-d14f206345d6`) | `gamepad-db-staging` (`d9087df0-fb30-4ad6-abbe-9619fe90f014`) | In-memory / `.wrangler/state` |
| **Durable Objects** | `GamePadRoomDO` (Prod namespace) | `GamePadRoomDO` (Staging namespace) | Local DO storage |
| **R2 Storage** | `gamepad-media-prod` | `gamepad-media-staging` | Local mock R2 |

---

## 2. Invariant Rules: Environment Isolation

1. **Zero Database Cross-Contamination:** Staging configurations must NEVER reference the production D1 UUID (`b0d0399a-359e-49e4-af1e-d14f206345d6`). All staging deployments must target `gamepad-db-staging` (`d9087df0-fb30-4ad6-abbe-9619fe90f014`) via the `--env revamp-staging` flag.
2. **Secret Management:** Secrets are provisioned exclusively via `wrangler secret put <NAME> --env <env>`. Never commit `.env` or raw API keys to Git.
3. **Automated Binding Verification:** `pnpm typecheck` validates that `Env` interfaces in `workers/api/src/index.ts` strictly match declared wrangler bindings.
