-- Seed Milestone 2 platform games into the games catalog
INSERT OR IGNORE INTO games
  (id, slug, name, description, version, contract_version, mode, status, display_order, created_at, updated_at)
VALUES
  ('target-six', 'target-six', 'Target Six', 'Combine six numbers with + − × ÷ to reach the target. Same puzzle for everyone each day.', '1.0.0', 1, 'daily', 'active', 40, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('word-ladder-duel', 'word-ladder-duel', 'Word Ladder Duel', 'Transform one word into another by changing one letter at a time. Play solo or duel friends.', '1.0.0', 1, 'daily', 'active', 50, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('daily-flip', 'daily-flip', 'Daily Flip', 'Match pairs of emojis on a memory board in the fewest moves.', '1.0.0', 1, 'daily', 'active', 60, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

UPDATE games SET status = 'active' WHERE id IN ('target-six', 'word-ladder-duel', 'daily-flip');
