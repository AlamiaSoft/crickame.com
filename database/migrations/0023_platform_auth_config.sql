-- Migration 0023: Platform Auth & Score-Persistence Settings (managed live from Platform Admin)
-- Stores public Google OAuth Client ID and toggles; Client Secret stays encrypted in Cloudflare Worker Secrets.

CREATE TABLE IF NOT EXISTS platform_auth_config (
  id TEXT PRIMARY KEY,
  google_auth_enabled INTEGER NOT NULL DEFAULT 1,
  google_client_id TEXT NOT NULL DEFAULT '',
  require_google_auth_for_scores INTEGER NOT NULL DEFAULT 1,
  updated_by TEXT NOT NULL DEFAULT 'system',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO platform_auth_config (
  id, google_auth_enabled, google_client_id, require_google_auth_for_scores, updated_by
) VALUES (
  'default',
  1,
  '',
  1,
  'migration_0023'
);
