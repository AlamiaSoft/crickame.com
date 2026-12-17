-- Phase 3: Immutable Asset Versioning, Studio Project Persistence & Revision History
-- Preserves all official baselines; forks remixes & asset versions non-destructively.

CREATE TABLE IF NOT EXISTS studio_projects (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  base_game_id TEXT NOT NULL,
  title TEXT NOT NULL,
  author_name TEXT NOT NULL,
  kind TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'public',
  revision INTEGER NOT NULL DEFAULT 1,
  parent_project_id TEXT,
  manifest_json TEXT NOT NULL,
  changes_summary TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_studio_projects_base_updated
  ON studio_projects (base_game_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS studio_project_revisions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  revision INTEGER NOT NULL,
  label TEXT NOT NULL,
  manifest_json TEXT NOT NULL,
  author_name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(project_id, revision)
);

CREATE INDEX IF NOT EXISTS idx_studio_project_revisions_lookup
  ON studio_project_revisions (project_id, revision DESC);

CREATE TABLE IF NOT EXISTS studio_asset_versions (
  id TEXT PRIMARY KEY,
  registry TEXT NOT NULL,
  asset_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  name TEXT NOT NULL,
  source_game_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(registry, asset_id, version)
);

CREATE INDEX IF NOT EXISTS idx_studio_asset_versions_reg
  ON studio_asset_versions (registry, asset_id, version DESC);
