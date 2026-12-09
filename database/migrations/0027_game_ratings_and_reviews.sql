-- Migration 0027: Game Ratings & Reviews (1 rating/review per player per game, optional anonymous display)

CREATE TABLE IF NOT EXISTS game_reviews (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
  review_text TEXT,
  is_anonymous_display INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(game_id, player_id),
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_game_reviews_game_status
  ON game_reviews(game_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_game_reviews_player
  ON game_reviews(player_id);
