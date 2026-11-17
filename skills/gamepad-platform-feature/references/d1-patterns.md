# Cloudflare D1 Implementation Patterns

This document details verified Cloudflare D1 (SQLite at the edge) patterns for GAMEPAD.win.

## 1. Atomic Statement Batching
Cloudflare D1 guarantees that statements passed to `db.batch()` run sequentially inside an implicit transaction. If any statement fails, the entire batch rolls back.

```typescript
const updateWallet = db.prepare(`
  UPDATE player_wallets 
  SET balance_credits = balance_credits - ?,
      lifetime_spent = lifetime_spent + ?,
      updated_at = ?
  WHERE player_id = ? AND balance_credits >= ?
`).bind(cost, cost, now, playerId, cost);

const insertLedger = db.prepare(`
  INSERT INTO credit_ledger (
    id, player_id, delta, reason, transaction_type, reference_id, idempotency_key, balance_after, created_at
  ) VALUES (?, ?, ?, ?, 'debit', ?, ?, (SELECT balance_credits FROM player_wallets WHERE player_id = ?), ?)
`).bind(ledgerId, playerId, -cost, reason, referenceId, idempotencyKey, playerId, now);

const results = await db.batch([updateWallet, insertLedger]);

// Verify optimistic concurrency
const walletChanges = results[0]?.meta?.changes || 0;
if (walletChanges === 0) {
  // Balance was insufficient or player row did not exist
  return { success: false, error: 'INSUFFICIENT_FUNDS' };
}
```

## 2. Foreign Key & Immutability Rules
- **Financial & Transactional Records**: Use `ON DELETE RESTRICT` on foreign keys (e.g. `FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE RESTRICT`). Never use `ON DELETE CASCADE` on ledgers, payments, or audit logs.
- **Indexes**: Always create explicit indexes for foreign keys and timestamp ordering columns used in `WHERE` or `ORDER BY` clauses:
  ```sql
  CREATE INDEX IF NOT EXISTS idx_credit_ledger_player ON credit_ledger(player_id, created_at DESC);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_credit_ledger_idempotency ON credit_ledger(idempotency_key);
  ```

## 3. Idempotency Keys
For any state or balance-changing operation, require an `idempotency_key`. In D1, an attempt to insert a duplicate into a `UNIQUE` index will trigger a constraint violation, ensuring exactly-once processing:
```typescript
try {
  await db.batch([...]);
} catch (err: any) {
  if (err?.message?.includes('UNIQUE constraint failed') || err?.message?.includes('credit_ledger.idempotency_key')) {
    // Return previously processed state
    return { idempotent: true, ... };
  }
  throw err;
}
```
