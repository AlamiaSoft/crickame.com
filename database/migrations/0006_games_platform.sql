-- CrickIQ multi-game platform foundation.
CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  version TEXT NOT NULL,
  contract_version INTEGER NOT NULL DEFAULT 1,
  mode TEXT NOT NULL CHECK(mode IN ('daily', 'endless', 'multiplayer')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'active', 'disabled')),
  display_order INTEGER NOT NULL DEFAULT 100,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS game_sessions (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES games(id),
  game_version TEXT NOT NULL,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  challenge_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'completed', 'abandoned')),
  started_at TEXT NOT NULL,
  completed_at TEXT,
  duration_seconds INTEGER,
  score INTEGER,
  result_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(game_id, player_id, challenge_date)
);

CREATE INDEX IF NOT EXISTS idx_game_sessions_leaderboard ON game_sessions(game_id, challenge_date, status, score DESC, duration_seconds ASC);
CREATE INDEX IF NOT EXISTS idx_game_sessions_player ON game_sessions(player_id, game_id, challenge_date DESC);
CREATE INDEX IF NOT EXISTS idx_game_sessions_started ON game_sessions(status, started_at);

CREATE TABLE IF NOT EXISTS game_events (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES games(id),
  session_id TEXT NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  event_name TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_game_events_game_time ON game_events(game_id, created_at);
CREATE INDEX IF NOT EXISTS idx_game_events_player ON game_events(player_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_game_events_session_event ON game_events(session_id, event_name);

INSERT OR IGNORE INTO games
  (id, slug, name, description, version, contract_version, mode, status, display_order, created_at, updated_at)
VALUES
  ('gridlock', 'gridlock', 'GridLock',
   'Trace one continuous path, connect checkpoints in order and fill the board.',
   '1.0.0', 1, 'daily', 'active', 10, datetime('now'), datetime('now'));
