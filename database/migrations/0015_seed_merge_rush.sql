-- Seed Merge Rush into the games catalog
INSERT OR IGNORE INTO games
  (id, slug, name, description, version, contract_version, mode, status, display_order, created_at, updated_at)
VALUES
  ('merge-rush', 'merge-rush', 'Merge Rush', 'Drag and merge adjacent matching numbers and wildcards until exactly one final number remains.', '1.0.0', 1, 'daily', 'active', 80, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

UPDATE games SET status = 'active' WHERE id = 'merge-rush';
