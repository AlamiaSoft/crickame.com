-- Phase 08 Remediation: Financial Ledger Immutability & Audit Integrity
-- Migration: 0010_ledger_audit_immutability.sql
-- Removes CASCADE deletion from financial records and adds transaction idempotency keys.

CREATE TABLE IF NOT EXISTS credit_ledger_v2 (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  transaction_type TEXT NOT NULL DEFAULT 'credit',
  reference_id TEXT,
  idempotency_key TEXT UNIQUE,
  balance_after INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE RESTRICT
);

-- Copy existing records if any
INSERT OR IGNORE INTO credit_ledger_v2 (id, player_id, delta, reason, reference_id, balance_after, created_at)
SELECT id, player_id, delta, reason, reference_id, balance_after, created_at FROM credit_ledger;

DROP TABLE IF EXISTS credit_ledger;
ALTER TABLE credit_ledger_v2 RENAME TO credit_ledger;

CREATE INDEX IF NOT EXISTS idx_credit_ledger_player ON credit_ledger(player_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_ref ON credit_ledger(reference_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_credit_ledger_idempotency ON credit_ledger(idempotency_key);
