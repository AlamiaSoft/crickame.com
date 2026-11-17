-- Seed Number Steps into the games catalog
INSERT OR IGNORE INTO games
  (id, slug, name, description, version, contract_version, mode, status, display_order, created_at, updated_at)
VALUES
  ('number-steps', 'number-steps', 'Number Steps', 'Reach the exact target number from your start number in the fewest addition and subtraction moves.', '1.0.0', 1, 'daily', 'active', 70, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

UPDATE games SET status = 'active' WHERE id = 'number-steps';
