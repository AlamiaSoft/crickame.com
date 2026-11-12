-- CrickIQ Database Schema: Analytics & SEO Ingestion
-- Migration: 0005_analytics_and_seo.sql

-- 1. First-Party Analytics Events Log (Immutable Append-Only)
CREATE TABLE IF NOT EXISTS analytics_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_name TEXT NOT NULL,
  player_id TEXT NOT NULL,
  session_id TEXT,
  puzzle_id TEXT,
  payload TEXT, -- JSON-encoded metadata (e.g., attempt_number, score, duration)
  url TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_name_time ON analytics_events(event_name, created_at);
CREATE INDEX IF NOT EXISTS idx_analytics_events_player ON analytics_events(player_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_puzzle ON analytics_events(puzzle_id);

-- 2. Daily Aggregated Metrics Cache (Optional fast materialization)
CREATE TABLE IF NOT EXISTS daily_analytics_summary (
  metric_date TEXT PRIMARY KEY,
  dau INTEGER NOT NULL DEFAULT 0,
  unique_visitors INTEGER NOT NULL DEFAULT 0,
  game_views INTEGER NOT NULL DEFAULT 0,
  game_starts INTEGER NOT NULL DEFAULT 0,
  game_completions INTEGER NOT NULL DEFAULT 0,
  game_wins INTEGER NOT NULL DEFAULT 0,
  shares_count INTEGER NOT NULL DEFAULT 0,
  pwa_installs INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
