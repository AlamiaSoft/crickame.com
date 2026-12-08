-- Seed Galaxy Invaders into the games catalog
INSERT OR IGNORE INTO games
  (id, slug, name, description, version, contract_version, mode, status, display_order, created_at, updated_at)
VALUES
  ('galaxy-invaders', 'galaxy-invaders', 'Galaxy Invaders', 'Tactical 60 FPS wave defense against descending alien swarms, adaptive dive-bombers, weapon upgrades, Sector 5 Dreadnought Boss, and Endless Mode.', '1.0.0', 1, 'endless', 'active', 94, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

UPDATE games SET status = 'active' WHERE id = 'galaxy-invaders';
