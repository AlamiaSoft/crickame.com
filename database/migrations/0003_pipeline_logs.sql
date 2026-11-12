-- Migration: 0003_pipeline_logs.sql
-- Pipeline and Replenishment Execution Audit Trail

CREATE TABLE IF NOT EXISTS pipeline_logs (
  id TEXT PRIMARY KEY,
  trigger_type TEXT NOT NULL CHECK(trigger_type IN ('manual_admin', 'cron_scheduled', 'system_bootstrap')),
  status TEXT NOT NULL CHECK(status IN ('success', 'warning', 'failed')),
  puzzles_added INTEGER NOT NULL DEFAULT 0,
  verified_coverage_days INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  triggered_by TEXT NOT NULL DEFAULT 'admin@crickiq.internal',
  details TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pipeline_logs_created ON pipeline_logs(created_at DESC);
