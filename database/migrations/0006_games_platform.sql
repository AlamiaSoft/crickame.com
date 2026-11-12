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
  state_json TEXT NOT NULL DEFAULT '{}',
  revision INTEGER NOT NULL DEFAULT 0,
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

CREATE TABLE IF NOT EXISTS game_player_stats (
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  current_streak INTEGER NOT NULL DEFAULT 0,
  max_streak INTEGER NOT NULL DEFAULT 0,
  last_played_date TEXT,
  total_sessions_started INTEGER NOT NULL DEFAULT 0,
  total_sessions_completed INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(game_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_game_player_stats_player
  ON game_player_stats(player_id, current_streak DESC);

-- This trigger makes streak/stat updates atomic with the one-way session completion transition.
CREATE TRIGGER IF NOT EXISTS trg_game_session_started_stats
AFTER INSERT ON game_sessions
BEGIN
  INSERT INTO game_player_stats
    (game_id, player_id, current_streak, max_streak, last_played_date,
     total_sessions_started, total_sessions_completed, updated_at)
  VALUES
    (NEW.game_id, NEW.player_id, 0, 0, NULL, 1, 0, NEW.created_at)
  ON CONFLICT(game_id, player_id) DO UPDATE SET
    total_sessions_started = game_player_stats.total_sessions_started + 1,
    updated_at = NEW.created_at;
END;

CREATE TRIGGER IF NOT EXISTS trg_game_session_completed_stats
AFTER UPDATE OF status ON game_sessions
WHEN OLD.status = 'active' AND NEW.status = 'completed'
BEGIN
  INSERT INTO game_player_stats
    (game_id, player_id, current_streak, max_streak, last_played_date,
     total_sessions_started, total_sessions_completed, updated_at)
  VALUES
    (NEW.game_id, NEW.player_id, 1, 1, NEW.challenge_date, 0, 1, NEW.completed_at)
  ON CONFLICT(game_id, player_id) DO UPDATE SET
    current_streak = CASE
      WHEN game_player_stats.last_played_date = NEW.challenge_date THEN game_player_stats.current_streak
      WHEN game_player_stats.last_played_date = date(NEW.challenge_date, '-1 day') THEN game_player_stats.current_streak + 1
      ELSE 1
    END,
    max_streak = MAX(
      game_player_stats.max_streak,
      CASE
        WHEN game_player_stats.last_played_date = NEW.challenge_date THEN game_player_stats.current_streak
        WHEN game_player_stats.last_played_date = date(NEW.challenge_date, '-1 day') THEN game_player_stats.current_streak + 1
        ELSE 1
      END
    ),
    last_played_date = CASE
      WHEN game_player_stats.last_played_date = NEW.challenge_date THEN game_player_stats.last_played_date
      ELSE NEW.challenge_date
    END,
    total_sessions_completed = game_player_stats.total_sessions_completed + 1,
    updated_at = NEW.completed_at;
END;
