---
name: cloudflare-isolated-staging
description: Rigorous protocol for provisioning, configuring, migrating, deploying, and verifying isolated staging environments on Cloudflare Workers, Pages/Assets, and D1 without colliding with production resources.
---

# Cloudflare Isolated Staging Protocol

This skill provides an evidence-based, repeatable procedure for deploying safe, isolated staging environments for full-stack Cloudflare edge applications (Cloudflare Workers + Hono, D1 SQL databases, R2 storage, and Vite static assets) while guaranteeing zero contamination of production data.

---

## 1. When to Invoke This Skill
- Preparing a major platform revamp, refactor, or multi-week feature branch.
- Verifying whether an existing staging environment shares production D1 databases, R2 buckets, or secrets.
- Setting up isolated preview/staging Cloudflare Workers alongside existing live deployments.
- Applying D1 database migrations safely to a test database before any production rollout.

---

## 2. Prerequisites & Input Requirements
1. Cloudflare account access with `workers` and `d1` write permissions (`wrangler whoami`).
2. Local monorepo containing `wrangler.toml` (or `wrangler.jsonc`) and SQL migrations directory.
3. Target environment names (e.g. `revamp-staging`, `staging`).

---

## 3. Step-by-Step Execution Procedure

### Step 1: Pre-Flight Resource Audit & Collision Detection
Before touching configuration, inspect existing bindings:
```bash
# Check logged-in account
pnpm --filter <api-package> exec wrangler whoami

# List existing D1 databases
pnpm --filter <api-package> exec wrangler d1 list
```
**Critical Verification:** Inspect `wrangler.toml`. Check if `[env.staging]` mistakenly references the production `database_id`. If the staging database ID matches production, **DO NOT APPLY MIGRATIONS**. Proceed immediately to Step 2.

### Step 2: Provision Isolated Cloudflare D1 Database
Create a dedicated staging database in Cloudflare D1:
```bash
pnpm --filter <api-package> exec wrangler d1 create <project-name>-db-staging
```
Record the resulting database UUID and binding snippet:
```toml
[[d1_databases]]
binding = "DB"
database_name = "<project-name>-db-staging"
database_id = "<new-uuid>"
```

### Step 3: Configure Multi-Environment Wrangler Files
Update `wrangler.toml` (API Worker) and `wrangler.jsonc` (Static Frontends) with dedicated environment blocks:

**API Worker (`wrangler.toml`):**
```toml
[env.revamp-staging]
name = "<project-name>-staging-api"
[env.revamp-staging.vars]
ENVIRONMENT = "staging"
APP_DOMAIN = "staging.<domain>.win"
WEB_APP_URL = "https://<project-name>-staging.workers.dev"
ADMIN_KEY = "<staging-secret-key>"
[[env.revamp-staging.d1_databases]]
binding = "DB"
database_name = "<project-name>-db-staging"
database_id = "<new-uuid>"
migrations_dir = "../../database/migrations"
```

**Static Frontends (`wrangler.jsonc`):**
```json
"env": {
  "revamp-staging": {
    "name": "<project-name>-staging"
  }
}
```

### Step 4: Apply Database Migrations Lineage to Staging
Execute the complete migration sequence against the newly provisioned staging database:
```bash
pnpm --filter <api-package> exec wrangler d1 migrations apply <database-name> --remote --env revamp-staging
```
Verify that all sequential migrations report `✅` status with 0 errors.

### Step 5: Build Frontends with Staging Configuration
Ensure frontend builds point to the staging API worker, not production:
1. Create `.env.staging` in the frontend app:
   ```env
   VITE_API_URL=https://<project-name>-staging-api.<account-subdomain>.workers.dev
   VITE_SITE_URL=https://<project-name>-staging.<account-subdomain>.workers.dev
   ```
2. Build assets:
   ```bash
   pnpm --filter <app-package> exec vite build --mode staging
   ```

### Step 6: Deploy Edge Workers and Static Assets
Deploy the API worker and frontend static assets to the staging environment:
```bash
# Deploy API Worker
pnpm --filter <api-package> exec wrangler deploy --env revamp-staging

# Deploy Frontend Asset Worker
pnpm --filter <api-package> exec wrangler deploy --config ../../<frontend-dir>/wrangler.jsonc --env revamp-staging
```

### Step 7: Dual Verification Protocol (Staging vs. Production)
1. **Verify Staging Endpoints:**
   - Health check: `curl.exe -i -s https://<project-name>-staging-api.<subdomain>.workers.dev/health` $\rightarrow$ Expect `HTTP 200 OK`.
   - Central session / DB query: `curl.exe -i -s https://<project-name>-staging-api.<subdomain>.workers.dev/api/session` $\rightarrow$ Expect `HTTP 200 OK` with valid JSON payload.
   - Frontend load: `curl.exe -i -s https://<project-name>-staging.<subdomain>.workers.dev/` $\rightarrow$ Expect `HTTP 200 OK`.
2. **Verify Production Non-Interference:**
   - Query live production endpoints and confirm zero regression or status code changes.

---

## 4. Acceptance Criteria
- [x] Staging D1 database has a distinct UUID from production.
- [x] All database migrations apply successfully to the staging database.
- [x] Staging API resolves and responds with HTTP 200.
- [x] Staging web assets load successfully and connect to the staging API.
- [x] Production applications remain online, unmodified, and uncorrupted.
