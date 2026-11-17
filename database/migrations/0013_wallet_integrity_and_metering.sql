-- Migration: 0013_wallet_integrity_and_metering.sql
-- Purpose:
-- 1. Aligns player_wallets to ON DELETE RESTRICT to match credit_ledger audit integrity.
-- 2. Creates player_daily_practice to track free vs paid practice allowances per game/day.

CREATE TABLE IF NOT EXISTS player_wallets_v2 (
  player_id TEXT PRIMARY KEY,
  balance_credits INTEGER NOT NULL DEFAULT 0,
  lifetime_earned INTEGER NOT NULL DEFAULT 0,
  lifetime_spent INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE RESTRICT
);

-- Copy existing wallet records if any
INSERT OR IGNORE INTO player_wallets_v2 (player_id, balance_credits, lifetime_earned, lifetime_spent, updated_at)
SELECT player_id, balance_credits, lifetime_earned, lifetime_spent, updated_at FROM player_wallets;

DROP TABLE IF EXISTS player_wallets;
ALTER TABLE player_wallets_v2 RENAME TO player_wallets;

-- Practice play allowance tracking per player, game, and UTC day
CREATE TABLE IF NOT EXISTS player_daily_practice (
  player_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  play_date TEXT NOT NULL,
  free_plays_used INTEGER NOT NULL DEFAULT 0,
  credits_spent INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (player_id, game_id, play_date),
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_player_daily_practice_lookup 
ON player_daily_practice(player_id, play_date);
