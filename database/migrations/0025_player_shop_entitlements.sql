-- Migration 0025: Server-Authoritative Player Shop Entitlements (Cosmetics & Creator/Ad-Free Pass)
-- Ensures unlocked cosmetics, equipped skins, and Ad-Free/Creator Pass persist in D1 and sync via GET /api/session.

CREATE TABLE IF NOT EXISTS player_shop_entitlements (
  player_id TEXT PRIMARY KEY,
  ad_free_pass INTEGER NOT NULL DEFAULT 0,
  unlocked_cosmetics_json TEXT NOT NULL DEFAULT '{}',
  equipped_cosmetics_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL
);
