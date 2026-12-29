-- Migration 0037: Creator Ownership & 3-Tier Visibility (private | friends | unlisted | public)
-- Adds author_player_id to arcade_games and studio_projects, and expands arcade_games.visibility
-- CHECK constraint while defaulting new creations to 'private' so unfinished games stay hidden.

PRAGMA defer_foreign_keys = ON;

CREATE TABLE IF NOT EXISTS arcade_games_v2 (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT 'Player',
  author_player_id TEXT,
  mechanic TEXT NOT NULL,
  environment TEXT NOT NULL,
  template_kind TEXT NOT NULL DEFAULT 'user' CHECK (template_kind IN ('user', 'community', 'system')),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'friends', 'unlisted', 'public')),
  schema_version INTEGER NOT NULL DEFAULT 2,
  spec_json TEXT NOT NULL,
  parent_game_id TEXT REFERENCES arcade_games(id) ON DELETE SET NULL,
  play_count INTEGER NOT NULL DEFAULT 0,
  remix_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

INSERT INTO arcade_games_v2 (
  id, slug, title, author_name, author_player_id, mechanic, environment,
  template_kind, visibility, schema_version, spec_json, parent_game_id,
  play_count, remix_count, created_at, updated_at
)
SELECT
  id, slug, title, author_name, NULL, mechanic, environment,
  template_kind, visibility, schema_version, spec_json, parent_game_id,
  play_count, remix_count, created_at, updated_at
FROM arcade_games;

DROP TABLE arcade_games;
ALTER TABLE arcade_games_v2 RENAME TO arcade_games;

CREATE INDEX IF NOT EXISTS idx_arcade_games_kind_updated
  ON arcade_games (template_kind, visibility, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_arcade_games_mechanic
  ON arcade_games (mechanic, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_arcade_games_author_player
  ON arcade_games (author_player_id, updated_at DESC);

ALTER TABLE studio_projects ADD COLUMN author_player_id TEXT;

CREATE INDEX IF NOT EXISTS idx_studio_projects_author_player
  ON studio_projects (author_player_id, updated_at DESC);
