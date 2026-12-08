-- Migration 0022: Centralized Scoring SOT, Personal Bests, Arcade High Scores & Weekly All-Stars XP
-- Only Google-authenticated players persist records into these tables (enforced in workers/api/src/scoring.ts).

CREATE TABLE IF NOT EXISTS player_score_records (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  archetype TEXT NOT NULL CHECK (archetype IN ('puzzle', 'arcade', 'cards', 'kids')),
  mode TEXT NOT NULL CHECK (mode IN ('daily', 'practice', 'arcade', 'match')),
  challenge_date TEXT NOT NULL,
  week_key TEXT NOT NULL,
  raw_score INTEGER NOT NULL DEFAULT 0,
  canonical_score INTEGER NOT NULL DEFAULT 0,
  stars INTEGER NOT NULL DEFAULT 0 CHECK (stars >= 0 AND stars <= 5),
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  coins_awarded INTEGER NOT NULL DEFAULT 0,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  idempotency_key TEXT UNIQUE,
  meta_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_psr_player_date ON player_score_records(player_id, challenge_date);
CREATE INDEX IF NOT EXISTS idx_psr_game_arcade_score ON player_score_records(game_id, archetype, canonical_score DESC);
CREATE INDEX IF NOT EXISTS idx_psr_game_week_score ON player_score_records(game_id, week_key, canonical_score DESC);
CREATE INDEX IF NOT EXISTS idx_psr_daily_game ON player_score_records(game_id, mode, challenge_date, canonical_score DESC);

CREATE TABLE IF NOT EXISTS player_personal_bests (
  player_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  archetype TEXT NOT NULL DEFAULT 'puzzle',
  best_score INTEGER NOT NULL DEFAULT 0,
  best_stars INTEGER NOT NULL DEFAULT 0 CHECK (best_stars >= 0 AND best_stars <= 5),
  best_duration_seconds INTEGER NOT NULL DEFAULT 0,
  total_plays INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (player_id, game_id),
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_ppb_game_best ON player_personal_bests(game_id, best_score DESC);

CREATE TABLE IF NOT EXISTS player_weekly_xp (
  week_key TEXT NOT NULL,
  player_id TEXT NOT NULL,
  total_xp INTEGER NOT NULL DEFAULT 0,
  games_played INTEGER NOT NULL DEFAULT 0,
  five_star_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (week_key, player_id),
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_pwx_week_xp ON player_weekly_xp(week_key, total_xp DESC);
