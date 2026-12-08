-- Migration 0024: Backfill historical game_sessions & daily_results into player_score_records SOT
-- Ensures 100% of completed puzzle/trivia runs exist in player_score_records so all scoring,
-- streak, and leaderboard queries can read solely from player_score_records without legacy game_sessions joins.

-- 1. Backfill completed game_sessions for Google-authenticated players
INSERT OR IGNORE INTO player_score_records (
  id,
  player_id,
  game_id,
  archetype,
  mode,
  challenge_date,
  week_key,
  raw_score,
  canonical_score,
  stars,
  duration_seconds,
  coins_awarded,
  xp_awarded,
  idempotency_key,
  meta_json,
  created_at
)
SELECT
  'backfill_gs_' || s.id AS id,
  s.player_id,
  s.game_id,
  CASE
    WHEN s.game_id IN ('brickit', 'galaxy-invaders', 'cosmic-dash', 'slice-balance', 'snack-drop', 'orbit-snap', 'tiny-horde', 'stack-crush', 'flip-stick', 'pocket-golf') THEN 'arcade'
    WHEN s.game_id IN ('bhaabi', 'card-table', 'getaway', 'rung') THEN 'cards'
    WHEN s.game_id IN ('piano', 'bubbles') THEN 'kids'
    ELSE 'puzzle'
  END AS archetype,
  'daily' AS mode,
  s.challenge_date,
  strftime('%Y-W%W', s.challenge_date) AS week_key,
  COALESCE(s.score, 0) AS raw_score,
  COALESCE(s.score, 0) AS canonical_score,
  CASE
    WHEN COALESCE(s.score, 0) >= 900 THEN 5
    WHEN COALESCE(s.score, 0) >= 700 THEN 4
    WHEN COALESCE(s.score, 0) >= 450 THEN 3
    WHEN COALESCE(s.score, 0) >= 200 THEN 2
    ELSE 1
  END AS stars,
  COALESCE(s.duration_seconds, 0) AS duration_seconds,
  0 AS coins_awarded,
  0 AS xp_awarded,
  'backfill_gs_' || s.id AS idempotency_key,
  '{"source":"backfill_game_sessions"}' AS meta_json,
  COALESCE(s.completed_at, s.updated_at, datetime('now')) AS created_at
FROM game_sessions s
JOIN players p ON p.id = s.player_id
WHERE s.status = 'completed'
  AND COALESCE(s.score, 0) > 0
  AND p.google_sub IS NOT NULL
  AND p.google_sub != ''
  AND p.is_anonymous = 0
  AND NOT EXISTS (
    SELECT 1 FROM player_score_records psr
    WHERE psr.player_id = s.player_id
      AND psr.game_id = s.game_id
      AND psr.challenge_date = s.challenge_date
  );

-- 2. Backfill historical CrickIQ daily_results (WON) for Google-authenticated players
INSERT OR IGNORE INTO player_score_records (
  id,
  player_id,
  game_id,
  archetype,
  mode,
  challenge_date,
  week_key,
  raw_score,
  canonical_score,
  stars,
  duration_seconds,
  coins_awarded,
  xp_awarded,
  idempotency_key,
  meta_json,
  created_at
)
SELECT
  'backfill_dr_' || r.id AS id,
  r.player_id,
  'crickiq' AS game_id,
  'puzzle' AS archetype,
  'daily' AS mode,
  puz.scheduled_date AS challenge_date,
  strftime('%Y-W%W', puz.scheduled_date) AS week_key,
  COALESCE(r.score, 0) AS raw_score,
  COALESCE(r.score, 0) AS canonical_score,
  CASE
    WHEN COALESCE(r.score, 0) >= 900 THEN 5
    WHEN COALESCE(r.score, 0) >= 700 THEN 4
    WHEN COALESCE(r.score, 0) >= 450 THEN 3
    WHEN COALESCE(r.score, 0) >= 200 THEN 2
    ELSE 1
  END AS stars,
  COALESCE(r.time_taken_seconds, 0) AS duration_seconds,
  0 AS coins_awarded,
  0 AS xp_awarded,
  'backfill_dr_' || r.id AS idempotency_key,
  '{"source":"backfill_daily_results"}' AS meta_json,
  COALESCE(r.created_at, datetime('now')) AS created_at
FROM daily_results r
JOIN puzzles puz ON puz.id = r.puzzle_id
JOIN players p ON p.id = r.player_id
WHERE r.status = 'WON'
  AND COALESCE(r.score, 0) > 0
  AND p.google_sub IS NOT NULL
  AND p.google_sub != ''
  AND p.is_anonymous = 0
  AND NOT EXISTS (
    SELECT 1 FROM player_score_records psr
    WHERE psr.player_id = r.player_id
      AND psr.game_id = 'crickiq'
      AND psr.challenge_date = puz.scheduled_date
  );
