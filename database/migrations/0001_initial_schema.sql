-- CrickIQ Database Schema: D1 SQLite Initial Migration
-- Migration: 0001_initial_schema.sql

-- 1. Anonymous & Registered Players
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  nickname TEXT,
  is_anonymous INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 2. Daily Puzzles Catalog
CREATE TABLE IF NOT EXISTS puzzles (
  id TEXT PRIMARY KEY,
  schema_version INTEGER NOT NULL DEFAULT 1,
  category TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK(difficulty IN ('easy', 'medium', 'hard')),
  scheduled_date TEXT NOT NULL UNIQUE,
  question TEXT NOT NULL,
  correct_answer TEXT NOT NULL,
  accepted_variants TEXT NOT NULL, -- JSON array of normalized alternate spellings
  explanation TEXT NOT NULL,
  source_notes TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('draft', 'scheduled', 'published')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Index scheduled_date for instant O(1) daily lookup
CREATE INDEX IF NOT EXISTS idx_puzzles_scheduled_date ON puzzles(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_puzzles_status ON puzzles(status);

-- 3. Progressive Hints (Up to 5 per puzzle)
CREATE TABLE IF NOT EXISTS puzzle_hints (
  id TEXT PRIMARY KEY,
  puzzle_id TEXT NOT NULL REFERENCES puzzles(id) ON DELETE CASCADE,
  hint_order INTEGER NOT NULL CHECK(hint_order BETWEEN 1 AND 5),
  hint_text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(puzzle_id, hint_order)
);

CREATE INDEX IF NOT EXISTS idx_puzzle_hints_puzzle_id ON puzzle_hints(puzzle_id, hint_order);

-- 4. Individual Guess Attempts (Max 6 per puzzle/player)
CREATE TABLE IF NOT EXISTS puzzle_attempts (
  id TEXT PRIMARY KEY,
  puzzle_id TEXT NOT NULL REFERENCES puzzles(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  attempt_number INTEGER NOT NULL CHECK(attempt_number BETWEEN 1 AND 6),
  guess_text TEXT NOT NULL,
  is_correct INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(puzzle_id, player_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_attempts_puzzle_player ON puzzle_attempts(puzzle_id, player_id);

-- 5. Final Terminal Daily Results (Immutable)
CREATE TABLE IF NOT EXISTS daily_results (
  id TEXT PRIMARY KEY,
  puzzle_id TEXT NOT NULL REFERENCES puzzles(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK(status IN ('WON', 'LOST')),
  attempts_count INTEGER NOT NULL CHECK(attempts_count BETWEEN 1 AND 6),
  score INTEGER NOT NULL,
  time_taken_seconds INTEGER NOT NULL DEFAULT 0,
  share_grid TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(puzzle_id, player_id) -- Strict invariant: prevents duplicate submissions
);

CREATE INDEX IF NOT EXISTS idx_daily_results_puzzle_score ON daily_results(puzzle_id, score DESC, time_taken_seconds ASC);
CREATE INDEX IF NOT EXISTS idx_daily_results_player ON daily_results(player_id);

-- 6. Player Streaks & Cumulative Statistics
CREATE TABLE IF NOT EXISTS player_streaks (
  player_id TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  current_streak INTEGER NOT NULL DEFAULT 0,
  max_streak INTEGER NOT NULL DEFAULT 0,
  last_played_date TEXT,
  total_games_played INTEGER NOT NULL DEFAULT 0,
  total_wins INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

-- 7. 1v1 Friend Challenges
CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY, -- Challenge code (e.g., 'ch_abc123')
  puzzle_id TEXT NOT NULL REFERENCES puzzles(id) ON DELETE CASCADE,
  creator_player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  creator_score INTEGER NOT NULL,
  creator_attempts INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_challenges_puzzle ON challenges(puzzle_id);

-- 8. Viral Referrals
CREATE TABLE IF NOT EXISTS referrals (
  id TEXT PRIMARY KEY,
  referrer_player_id TEXT NOT NULL,
  referred_player_id TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'share_link',
  created_at TEXT NOT NULL
);

-- 9. Monetization Entitlement Readiness
CREATE TABLE IF NOT EXISTS subscriptions (
  player_id TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  is_premium INTEGER NOT NULL DEFAULT 0,
  ad_free_until TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
