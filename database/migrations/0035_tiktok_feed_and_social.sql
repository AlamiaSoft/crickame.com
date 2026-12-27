-- Migration: 0035_tiktok_feed_and_social.sql
-- Adds D1 tables backing GAMEPAD.win TikTok-style vertical feed, likes, bookmarks,
-- creator follows, sanitized comments, moderation reports, and feed telemetry.

CREATE TABLE IF NOT EXISTS game_likes (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(game_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_game_likes_game ON game_likes(game_id);
CREATE INDEX IF NOT EXISTS idx_game_likes_player ON game_likes(player_id);

CREATE TABLE IF NOT EXISTS game_bookmarks (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(game_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_game_bookmarks_player ON game_bookmarks(player_id);

CREATE TABLE IF NOT EXISTS creator_follows (
  id TEXT PRIMARY KEY,
  creator_handle TEXT NOT NULL,
  follower_player_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(creator_handle, follower_player_id)
);

CREATE INDEX IF NOT EXISTS idx_creator_follows_handle ON creator_follows(creator_handle);
CREATE INDEX IF NOT EXISTS idx_creator_follows_follower ON creator_follows(follower_player_id);

CREATE TABLE IF NOT EXISTS game_comments (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_handle TEXT NOT NULL,
  avatar_url TEXT,
  comment_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'published',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_game_comments_game_created ON game_comments(game_id, created_at DESC);

CREATE TABLE IF NOT EXISTS game_reports (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  reporter_player_id TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT 'inappropriate',
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(game_id, reporter_player_id)
);

CREATE INDEX IF NOT EXISTS idx_game_reports_reporter ON game_reports(reporter_player_id);

CREATE TABLE IF NOT EXISTS game_feed_events (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  player_id TEXT,
  event_type TEXT NOT NULL,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_game_feed_events_game_type ON game_feed_events(game_id, event_type);
