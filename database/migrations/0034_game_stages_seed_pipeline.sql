-- 0034_game_stages_seed_pipeline.sql
-- Automated & Scheduled Game Stage Seeding Pipeline
-- Stores verified, pre-baked stages (with seed-time hints/solutions for puzzle games)
-- plus an audit log of manual admin seeds and daily Cloudflare Cron runs.

CREATE TABLE IF NOT EXISTS game_stages (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'practice' CHECK (mode IN ('practice', 'daily')),
  stage_number INTEGER NOT NULL,
  scheduled_date TEXT,
  difficulty TEXT NOT NULL DEFAULT 'normal',
  par INTEGER,
  payload_json TEXT NOT NULL,
  solution_json TEXT,
  seed INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  source TEXT NOT NULL DEFAULT 'admin_seed',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(game_id, mode, stage_number)
);

CREATE INDEX IF NOT EXISTS idx_game_stages_lookup
  ON game_stages (game_id, mode, status, stage_number);

CREATE INDEX IF NOT EXISTS idx_game_stages_daily_date
  ON game_stages (game_id, mode, scheduled_date, status);

CREATE TABLE IF NOT EXISTS stage_seed_runs (
  id TEXT PRIMARY KEY,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('manual', 'cron', 'bootstrap')),
  triggered_by TEXT NOT NULL DEFAULT 'system',
  game_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  requested_count INTEGER NOT NULL,
  inserted_count INTEGER NOT NULL,
  skipped_count INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success', 'partial', 'error')),
  error_message TEXT,
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_stage_seed_runs_game_time
  ON stage_seed_runs (game_id, completed_at DESC);
