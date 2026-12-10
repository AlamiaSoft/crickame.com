-- Migration 0030: Creator Studio M4.5 Sprite Atlas Storage (D1 fallback when R2 STUDIO_ASSETS is unbound)

CREATE TABLE IF NOT EXISTS arcade_sprite_blobs (
  id TEXT PRIMARY KEY,
  content_type TEXT NOT NULL DEFAULT 'image/webp',
  data_base64 TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  width INTEGER NOT NULL DEFAULT 64,
  height INTEGER NOT NULL DEFAULT 64,
  author_name TEXT NOT NULL DEFAULT 'Player',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_arcade_sprite_blobs_created
  ON arcade_sprite_blobs (created_at DESC);
