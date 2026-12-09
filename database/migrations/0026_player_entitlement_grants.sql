-- Migration 0026: Normalized, Auditable Player Entitlement Grants (Coin-Funded Passes & Future Subscriptions)
-- Supports permanent coin unlocks (expires_at IS NULL), future time-limited subscriptions,
-- promotional grants, and admin/refund revocation, linked to immutable credit_ledger rows.

CREATE TABLE IF NOT EXISTS player_entitlement_grants (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  pass_id TEXT NOT NULL,
  grant_type TEXT NOT NULL DEFAULT 'coin_unlock',
  status TEXT NOT NULL DEFAULT 'active',
  ledger_id TEXT,
  granted_at TEXT NOT NULL,
  expires_at TEXT,
  revoked_at TEXT,
  revoke_reason TEXT,
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_entitlement_grants_player_status
  ON player_entitlement_grants(player_id, status, pass_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_entitlement_grants_active_unique
  ON player_entitlement_grants(player_id, pass_id)
  WHERE status = 'active';

-- Backfill legacy ad_free_pass = 1 rows into normalized permanent coin_unlock grants (idempotent)
INSERT OR IGNORE INTO player_entitlement_grants (
  id, player_id, pass_id, grant_type, status, ledger_id, granted_at, expires_at
)
SELECT
  'egr_legacy_adfree_' || player_id,
  player_id,
  'ad_free',
  'coin_unlock',
  'active',
  NULL,
  updated_at,
  NULL
FROM player_shop_entitlements
WHERE ad_free_pass = 1;
