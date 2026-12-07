-- Seed BrickIt, FloodIt, and SweepIt into the games catalog
INSERT OR IGNORE INTO games
  (id, slug, name, description, version, contract_version, mode, status, display_order, created_at, updated_at)
VALUES
  ('brickit', 'brickit', 'BrickIt', 'Fast-paced 60 FPS neon brick breaker with 5 progressive stages, armored gold bricks, combo streaks, and responsive paddle steering.', '1.0.0', 1, 'endless', 'active', 91, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('floodit', 'floodit', 'FloodIt', 'Flood the entire grid in a single luminous color within the turn budget. Daily challenges plus unlimited practice boards.', '1.0.0', 1, 'daily', 'active', 92, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('sweepit', 'sweepit', 'SweepIt', 'Classic tactile minesweeper deduction with safe first-click opening, chord reveals, and Daily + Practice boards.', '1.0.0', 1, 'daily', 'active', 93, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

UPDATE games SET status = 'active' WHERE id IN ('brickit', 'floodit', 'sweepit');
