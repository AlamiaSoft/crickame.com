-- Phase 08 Remediation: Player-Owned Persistent Achievements
-- Migration: 0009_player_achievements.sql
-- Replaces browser-only localStorage with server-authoritative, idempotent player award records.

CREATE TABLE IF NOT EXISTS player_achievements (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  award_id TEXT NOT NULL,
  source_game TEXT NOT NULL,
  earned_at TEXT NOT NULL DEFAULT (datetime('now')),
  idempotency_key TEXT NOT NULL UNIQUE,
  metadata_json TEXT,
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_player_achievements_player ON player_achievements(player_id, earned_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_player_award_unique ON player_achievements(player_id, award_id);
