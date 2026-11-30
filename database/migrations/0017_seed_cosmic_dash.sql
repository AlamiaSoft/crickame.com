-- Seed Cosmic Dash into the games catalog
INSERT OR IGNORE INTO games
  (id, slug, name, description, version, contract_version, mode, status, display_order, created_at, updated_at)
VALUES
  ('cosmic-dash', 'cosmic-dash', 'Cosmic Dash', 'Pilot your starship through 5 sectors of asteroid fields and deep space anomalies. Collect crystals, manage energy shields, and survive.', '1.0.0', 1, 'daily', 'active', 90, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

UPDATE games SET status = 'active' WHERE id = 'cosmic-dash';
