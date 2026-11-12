-- Migration: 0004_player_identities.sql
-- Adds Google OAuth Identity Sub and Profile Metadata to players table
-- Invariant: internal player id remains the immutable Primary Key.

ALTER TABLE players ADD COLUMN google_sub TEXT;
ALTER TABLE players ADD COLUMN email TEXT;
ALTER TABLE players ADD COLUMN avatar_url TEXT;
ALTER TABLE players ADD COLUMN linked_at TEXT;

-- Create unique index on google_sub for O(1) cross-device lookups while allowing multiple NULLs
CREATE UNIQUE INDEX IF NOT EXISTS idx_players_google_sub ON players(google_sub) WHERE google_sub IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_players_email ON players(email) WHERE email IS NOT NULL;
