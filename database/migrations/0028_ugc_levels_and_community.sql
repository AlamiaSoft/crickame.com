-- Migration 0028: Creator Studio D1 Cloud Sync & Community Levels Gallery (Sprint 14 S14.3)
-- Stores cloud-synced Creator Studio custom courses & game levels with creator_pass public gallery support.

CREATE TABLE IF NOT EXISTS ugc_levels (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  title TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT 'Creator',
  payload_json TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0,
  verified_metric REAL,
  is_public INTEGER NOT NULL DEFAULT 0,
  plays_count INTEGER NOT NULL DEFAULT 0,
  likes_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_ugc_levels_player
  ON ugc_levels(player_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_ugc_levels_public_game
  ON ugc_levels(is_public, game_id, plays_count DESC, updated_at DESC);
