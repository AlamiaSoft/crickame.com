-- Phase 06 Step 4: Multi-Game 1v1 Duels Schema Expansion
-- Migration: 0007_multi_game_challenges.sql
-- Additive, backward-compatible migration. Existing challenges default to 'crickiq'.

ALTER TABLE challenges ADD COLUMN game_id TEXT NOT NULL DEFAULT 'crickiq';
ALTER TABLE challenges ADD COLUMN challenge_date TEXT;
ALTER TABLE challenges ADD COLUMN duration_seconds INTEGER;
ALTER TABLE challenges ADD COLUMN opponent_duration_seconds INTEGER;
ALTER TABLE challenges ADD COLUMN result_snapshot_json TEXT;

-- Index for multi-game and challenge-date queries
CREATE INDEX IF NOT EXISTS idx_challenges_game_date ON challenges(game_id, challenge_date);
CREATE INDEX IF NOT EXISTS idx_challenges_creator_game ON challenges(creator_player_id, game_id, created_at DESC);
