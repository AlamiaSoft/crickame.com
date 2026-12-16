-- Migration 0031: Creator Studio AI Daily Usage Quotas (Sprite & Draft Generation)

CREATE TABLE IF NOT EXISTS studio_ai_daily_usage (
  player_id TEXT NOT NULL,
  utc_date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('sprite', 'draft')),
  used_count INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, utc_date, kind)
);

CREATE INDEX IF NOT EXISTS idx_studio_ai_daily_usage_date
  ON studio_ai_daily_usage (utc_date);
