# Cloudflare Operational Tooling Suite

This directory contains persistent, reusable utilities for managing Cloudflare domains, DNS, worker routing, and environments across Staging and Production.

## Utilities

### 1. `cf-client.mjs`
Unified Cloudflare API client helper. Resolves authentication automatically via:
- `CLOUDFLARE_API_TOKEN` / `CF_API_TOKEN` environment variables
- Local Wrangler OAuth credentials (`.wrangler/config/default.toml`)

### 2. `check-zones.mjs`
Inspects domain zone status, nameservers, plan details, and worker custom domains.
```bash
node scripts/cloudflare/check-zones.mjs
# Or for a specific domain:
node scripts/cloudflare/check-zones.mjs gamepad.win
```

### 3. `manage-workers.mjs`
Inventories all deployed workers in the account, categorizes them by environment (Staging vs Production), and allows controlled cleanup.
```bash
# List all workers:
node scripts/cloudflare/manage-workers.mjs

# Delete a specific legacy worker:
node scripts/cloudflare/manage-workers.mjs --delete <worker-name>
```

---

## Environment Policy & Naming Standards

| Environment | Web Platform Worker | API Worker | Custom Domains |
| :--- | :--- | :--- | :--- |
| **Production** | `gamepad-win` | `gamepad-win-api` | `gamepad.win`, `play.gamepad.win`, `api.gamepad.win` |
| **Staging** | `gamepad-staging` | `gamepad-staging-api` | `staging.gamepad.win`, `staging-api.gamepad.win` |
