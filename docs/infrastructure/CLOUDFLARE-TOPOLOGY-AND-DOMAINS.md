# Cloudflare Deployment Topology, Environments & Domain Architecture

**Status:** Canonical Infrastructure & Deployment Specification  
**Cloudflare Account ID:** `be941241fb3499e9567c7ec28528c984`  
**Primary Domain:** `gamepad.win`

---

## 1. Environment & Subdomain Matrix

To eliminate dashboard clutter and prevent environment collisions, the platform strictly uses a dual-tier deployment model (**Staging** vs. **Production**):

| Role | Environment | Worker / Service Name | Custom Domain / URL | Assets / Runtime | D1 Database Binding |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Marketing Shell & SEO** | **Production** | `gamepad-win` | `https://gamepad.win` | Static Assets (`landing.html`, Legal Suite) | None |
| **Gaming Platform (PWA)** | **Production** | `gamepad-win` | `https://play.gamepad.win` | Static Assets (PWA Shell, All Games) | None |
| **Admin Portal** | **Production** | `gamepad-win-admin` | `https://platformadmin.gamepad.win` | Static Assets (Admin SPA, Vite) | None (Calls API via Admin Key) |
| **Edge API & Realtime** | **Production** | `gamepad-win-api` | `https://api.gamepad.win` | Hono Worker + Durable Objects | `gamepad-db` (Production D1) |
| --- | --- | --- | --- | --- | --- |
| **Staging App & Shell** | **Staging** | `gamepad-staging` | `https://staging.gamepad.win`<br>*(also `gamepad-staging.amr-shah.workers.dev`)* | Static Assets (`apps/web/dist`) | None |
| **Staging Admin** | **Staging** | `gamepad-staging-admin` | `https://staging-admin.gamepad.win` | Static Assets (`apps/admin/dist`) | None |
| **Staging Edge API** | **Staging** | `gamepad-staging-api` | `https://staging-api.gamepad.win`<br>*(also `gamepad-staging-api.amr-shah.workers.dev`)* | Hono Worker + Durable Objects | `gamepad-db-staging` (`d9087df0...`) |

---

## 2. Infrastructure-as-Code Configuration (Wrangler)

All custom domains and subdomains are provisioned automatically via code. **Zero manual Cloudflare dashboard clicks are required.**

### 2.1 Web Platform (`apps/web/wrangler.jsonc`)
```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "gamepad-win",
  "compatibility_date": "2024-11-01",
  "account_id": "be941241fb3499e9567c7ec28528c984",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  },
  "env": {
    "revamp-staging": {
      "name": "gamepad-staging",
      "routes": [
        { "pattern": "staging.gamepad.win", "custom_domain": true }
      ]
    },
    "production": {
      "name": "gamepad-win",
      "routes": [
        { "pattern": "gamepad.win", "custom_domain": true },
        { "pattern": "play.gamepad.win", "custom_domain": true }
      ]
    }
  }
}
```

### 2.2 Admin Portal (`apps/admin/wrangler.jsonc`)
```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "gamepad-win-admin",
  "compatibility_date": "2024-11-01",
  "account_id": "be941241fb3499e9567c7ec28528c984",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  },
  "env": {
    "revamp-staging": {
      "name": "gamepad-staging-admin",
      "routes": [
        { "pattern": "staging-admin.gamepad.win", "custom_domain": true }
      ]
    },
    "production": {
      "name": "gamepad-win-admin",
      "routes": [
        { "pattern": "platformadmin.gamepad.win", "custom_domain": true },
        { "pattern": "admin.gamepad.win", "custom_domain": true }
      ]
    }
  }
}
```

### 2.3 Edge API Worker (`workers/api/wrangler.toml`)
```toml
name = "gamepad-win-api"
main = "src/index.ts"
compatibility_date = "2024-11-01"
compatibility_flags = ["nodejs_compat"]
account_id = "be941241fb3499e9567c7ec28528c984"

# Revamp Staging Environment (Isolated)
[env.revamp-staging]
name = "gamepad-staging-api"
routes = [
  { pattern = "staging-api.gamepad.win", custom_domain = true }
]
[env.revamp-staging.vars]
ENVIRONMENT = "staging"
APP_DOMAIN = "staging.gamepad.win"
WEB_APP_URL = "https://staging.gamepad.win"
ADMIN_KEY = "gamepad-admin-secret-staging"
GOOGLE_CLIENT_ID = "55166359558-ls8qiialctcepta89cauheqkra21jl0g.apps.googleusercontent.com"
[[env.revamp-staging.d1_databases]]
binding = "DB"
database_name = "gamepad-db-staging"
database_id = "d9087df0-fb30-4ad6-abbe-9619fe90f014"
migrations_dir = "../../database/migrations"

# Production Environment
[env.production]
name = "gamepad-win-api"
routes = [
  { pattern = "api.gamepad.win", custom_domain = true }
]
[env.production.vars]
ENVIRONMENT = "production"
APP_DOMAIN = "gamepad.win"
WEB_APP_URL = "https://play.gamepad.win"
ADMIN_KEY = "gamepad-admin-secret-prod"
GOOGLE_CLIENT_ID = "55166359558-ls8qiialctcepta89cauheqkra21jl0g.apps.googleusercontent.com"
[[env.production.d1_databases]]
binding = "DB"
database_name = "gamepad-db"
database_id = "b0d0399a-359e-49e4-af1e-d14f206345d6"
migrations_dir = "../../database/migrations"
```

---

## 3. Deployment Commands Reference

- **Deploy Staging**:
  ```bash
  # Web Client & Shell
  pnpm --filter @crickiq/api exec wrangler deploy --config ../../apps/web/wrangler.jsonc --env revamp-staging
  # Admin Portal
  pnpm --filter @crickiq/api exec wrangler deploy --config ../../apps/admin/wrangler.jsonc --env revamp-staging
  # Edge API
  pnpm --filter @crickiq/api exec wrangler deploy --env revamp-staging
  ```

- **Deploy Production**:
  ```bash
  # Web Client & Shell
  pnpm --filter @crickiq/api exec wrangler deploy --config ../../apps/web/wrangler.jsonc --env production
  # Admin Portal
  pnpm --filter @crickiq/api exec wrangler deploy --config ../../apps/admin/wrangler.jsonc --env production
  # Edge API
  pnpm --filter @crickiq/api exec wrangler deploy --env production
  ```
