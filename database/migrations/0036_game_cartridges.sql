-- Migration: 0036_game_cartridges.sql
-- Adds zero-deploy R2 cartridge registry supporting versioned instant publishing,
-- rollback, and dynamic discovery across /api/feed and /games/<slug>/.

CREATE TABLE IF NOT EXISTS game_cartridges (
  id TEXT PRIMARY KEY,
  active_version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'published',
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'arcade',
  subgenre TEXT NOT NULL DEFAULT 'Showcase',
  meta_label TEXT NOT NULL DEFAULT 'Instant Play',
  short_description TEXT NOT NULL,
  orientation_policy TEXT NOT NULL DEFAULT 'adaptive',
  gradient_start TEXT NOT NULL DEFAULT '#0EA5E9',
  gradient_end TEXT NOT NULL DEFAULT '#6366F1',
  icon_path TEXT NOT NULL,
  creator_handle TEXT NOT NULL DEFAULT '@gamepad',
  creator_name TEXT NOT NULL DEFAULT 'GAMEPAD Studio',
  engine TEXT,
  manifest_json TEXT NOT NULL,
  file_count INTEGER NOT NULL DEFAULT 1,
  total_bytes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_game_cartridges_status_updated
  ON game_cartridges(status, updated_at DESC);
