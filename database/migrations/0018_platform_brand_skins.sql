-- Migration 0018: Platform Brand Identity & Live Skin Storage
-- Stores versioned brand skins with atomic active slot pointers (default, dark, light)
-- for zero-redeploy platform-wide UI/UX theming and instant rollback.

CREATE TABLE IF NOT EXISTS platform_brand_skins (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slot TEXT NOT NULL DEFAULT 'default' CHECK (slot IN ('default', 'dark', 'light')),
  config_json TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0,
  applied_by TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_platform_brand_skins_slot_active
  ON platform_brand_skins (slot, is_active, updated_at DESC);
