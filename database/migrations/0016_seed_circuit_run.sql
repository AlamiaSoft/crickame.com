-- Seed Circuit Run into the games catalog
INSERT OR IGNORE INTO games
  (id, slug, name, description, version, contract_version, mode, status, display_order, created_at, updated_at)
VALUES
  ('circuit-run', 'circuit-run', 'Circuit Run', 'Connect numbered checkpoints in sequential order to complete a continuous power circuit across every cell without crossing barriers.', '1.0.0', 1, 'daily', 'active', 85, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

UPDATE games SET status = 'active' WHERE id = 'circuit-run';
