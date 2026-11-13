-- New first-party daily games.
INSERT OR IGNORE INTO games
  (id, slug, name, description, version, contract_version, mode, status, display_order, created_at, updated_at)
VALUES
  ('minefield', 'minefield', 'Minefield', 'Reveal the safe cells. Use number clues to avoid the hidden mines.', '1.0.0', 1, 'daily', 'active', 20, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('codebreak', 'codebreak', 'CodeBreak', 'Crack the hidden sequence. Every guess gives you clues, not the answer.', '1.0.0', 1, 'daily', 'active', 30, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

UPDATE games SET status = 'active' WHERE id IN ('minefield', 'codebreak');
