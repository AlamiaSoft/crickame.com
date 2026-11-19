-- Migration 0014: Authoritative card match history & pending player milestone rewards
-- Tracks match results, placements, and earned-but-unclaimed milestone rewards.

CREATE TABLE IF NOT EXISTS card_matches (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL,
  game_id TEXT NOT NULL DEFAULT 'bhaabi',
  boot_amount INTEGER NOT NULL DEFAULT 100,
  pot_amount INTEGER NOT NULL DEFAULT 400,
  cleared_first_seat INTEGER,
  cleared_second_seat INTEGER,
  cleared_third_seat INTEGER,
  bhaabi_seat INTEGER,
  winner_player_id TEXT,
  bhaabi_player_id TEXT,
  created_at TEXT NOT NULL,
  settled_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_card_matches_created_at ON card_matches(created_at);
CREATE INDEX IF NOT EXISTS idx_card_matches_room ON card_matches(room_code);

CREATE TABLE IF NOT EXISTS card_match_participants (
  id TEXT PRIMARY KEY,
  match_id TEXT NOT NULL REFERENCES card_matches(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL,
  seat_index INTEGER NOT NULL,
  is_bot INTEGER NOT NULL DEFAULT 0,
  placement INTEGER,
  credits_won INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE(match_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_card_participants_player ON card_match_participants(player_id);

CREATE TABLE IF NOT EXISTS player_match_milestones (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id),
  claim_date TEXT NOT NULL,
  milestone_threshold INTEGER NOT NULL,
  reward_credits INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  earned_at TEXT NOT NULL,
  claimed_at TEXT,
  UNIQUE(player_id, claim_date, milestone_threshold)
);

CREATE INDEX IF NOT EXISTS idx_player_milestones_status ON player_match_milestones(player_id, status);
