-- Seed today's puzzle (2026-11-11) into D1
INSERT OR REPLACE INTO puzzles (
  id, schema_version, category, difficulty, scheduled_date,
  question, correct_answer, accepted_variants, explanation,
  source_notes, status, created_at, updated_at
) VALUES (
  'crickiq-2026-11-11',
  1,
  'bowler',
  'medium',
  '2026-11-11',
  'I took 414 Test wickets and 502 ODI wickets, and was the Player of the Match in the 1992 World Cup Final.',
  'Wasim Akram',
  '["Wasim","Akram","Wasim Bhai","Sultan of Swing"]',
  'Wasim Akram is regarded as the greatest left-arm fast bowler in cricket history, spearheading reverse swing and claiming over 900 international wickets.',
  'Wisden Cricketers Almanack & ICC Hall of Fame Archive',
  'published',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
);

INSERT OR REPLACE INTO puzzle_hints (id, puzzle_id, hint_order, hint_text, created_at)
VALUES ('crickiq-2026-11-11_hint_1', 'crickiq-2026-11-11', 1, 'I made my international Test debut for Pakistan in 1985 in Auckland.', CURRENT_TIMESTAMP);

INSERT OR REPLACE INTO puzzle_hints (id, puzzle_id, hint_order, hint_text, created_at)
VALUES ('crickiq-2026-11-11_hint_2', 'crickiq-2026-11-11', 2, 'I was the first bowler in cricket history to reach 500 wickets in Men''s One Day Internationals.', CURRENT_TIMESTAMP);

INSERT OR REPLACE INTO puzzle_hints (id, puzzle_id, hint_order, hint_text, created_at)
VALUES ('crickiq-2026-11-11_hint_3', 'crickiq-2026-11-11', 3, 'I bowled two consecutive magical deliveries in the 1992 World Cup Final to dismiss Allan Lamb and Chris Lewis.', CURRENT_TIMESTAMP);

INSERT OR REPLACE INTO puzzle_hints (id, puzzle_id, hint_order, hint_text, created_at)
VALUES ('crickiq-2026-11-11_hint_4', 'crickiq-2026-11-11', 4, 'I claimed two international Test hat-tricks, both in consecutive matches against Sri Lanka in 1999.', CURRENT_TIMESTAMP);

INSERT OR REPLACE INTO puzzle_hints (id, puzzle_id, hint_order, hint_text, created_at)
VALUES ('crickiq-2026-11-11_hint_5', 'crickiq-2026-11-11', 5, 'My universally recognized cricket nickname is ''The Sultan of Swing''.', CURRENT_TIMESTAMP);
