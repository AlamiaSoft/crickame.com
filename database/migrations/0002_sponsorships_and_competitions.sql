-- Migration: 0002_sponsorships_and_competitions.sql
-- Adds Brand Sponsorships, Weekly Competitions, and 2-Player Duels

-- 1. Sponsors Table
CREATE TABLE IF NOT EXISTS sponsors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  logo_url TEXT,
  website_url TEXT,
  created_at TEXT NOT NULL
);

-- 2. Sponsorship Campaigns Table
CREATE TABLE IF NOT EXISTS sponsorship_campaigns (
  id TEXT PRIMARY KEY,
  sponsor_id TEXT NOT NULL REFERENCES sponsors(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  tagline TEXT,
  destination_url TEXT,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  assigned_puzzle_date TEXT UNIQUE, -- 1 primary sponsor per daily puzzle
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('draft', 'scheduled', 'active', 'completed', 'cancelled')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_campaigns_date ON sponsorship_campaigns(assigned_puzzle_date, status);

-- 3. Weekly Competitions (Monday - Sunday UTC)
CREATE TABLE IF NOT EXISTS weekly_competitions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  prize_pool_currency TEXT NOT NULL DEFAULT 'PKR',
  prize_pool_total INTEGER NOT NULL DEFAULT 8000,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK(status IN ('upcoming', 'active', 'finalized', 'closed')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_competitions_dates ON weekly_competitions(start_date, end_date, status);

-- 4. Weekly Competition Standings & Aggregate Scores
CREATE TABLE IF NOT EXISTS weekly_scores (
  id TEXT PRIMARY KEY,
  competition_id TEXT NOT NULL REFERENCES weekly_competitions(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  total_score INTEGER NOT NULL DEFAULT 0,
  puzzles_solved INTEGER NOT NULL DEFAULT 0,
  total_attempts INTEGER NOT NULL DEFAULT 0,
  last_score_timestamp TEXT NOT NULL,
  UNIQUE(competition_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_weekly_scores_rank ON weekly_scores(competition_id, total_score DESC, puzzles_solved DESC, total_attempts ASC, last_score_timestamp ASC);

-- 5. Weekly Prize Winners & Audit
CREATE TABLE IF NOT EXISTS weekly_winners (
  id TEXT PRIMARY KEY,
  competition_id TEXT NOT NULL REFERENCES weekly_competitions(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  rank INTEGER NOT NULL CHECK(rank BETWEEN 1 AND 10),
  prize_amount INTEGER NOT NULL,
  prize_currency TEXT NOT NULL DEFAULT 'PKR',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'delivered', 'disputed')),
  disqualification_reason TEXT,
  confirmed_by_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- 6. Add two-player fields to challenges table
ALTER TABLE challenges ADD COLUMN opponent_player_id TEXT;
ALTER TABLE challenges ADD COLUMN opponent_score INTEGER;
ALTER TABLE challenges ADD COLUMN opponent_attempts INTEGER;
ALTER TABLE challenges ADD COLUMN status TEXT DEFAULT 'pending';
ALTER TABLE challenges ADD COLUMN winner_player_id TEXT;

-- 7. Add language and rating to players table
ALTER TABLE players ADD COLUMN preferred_language TEXT DEFAULT 'en';
ALTER TABLE players ADD COLUMN elo_rating INTEGER DEFAULT 1200;
