-- Migration: 00XX_<feature_name>.sql
-- Purpose: Describe the schema addition or modification.

CREATE TABLE IF NOT EXISTS example_table (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE RESTRICT
);

-- Indexes for foreign keys and lookup queries
CREATE INDEX IF NOT EXISTS idx_example_player ON example_table(player_id, created_at DESC);
