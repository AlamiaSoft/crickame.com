# Idempotent Financial Ledger & Audit Rules

This document details verified invariants for financial, credit, and entitlement operations.

## 1. Principles
1. **Balance is Derived, Cached in Wallet**:
   - `player_wallets.balance_credits` is a cached denormalized balance for sub-20ms reads.
   - `credit_ledger` is the source of truth. The sum of all `delta` entries in `credit_ledger` for a player must always match `balance_credits`.
2. **Immutable Record**:
   - Ledger records are never updated or deleted (`INSERT` only).
   - Foreign key constraint to `players(id)` must be `ON DELETE RESTRICT`.
3. **Idempotency**:
   - Every mutation requires an `idempotency_key` (UUID v4 or deterministic string like `practice_session_<id>`).
   - If an operation is retried with the same idempotency key, it must return the original result without performing a second debit or credit.

## 2. Reconciliation Query Pattern
To verify wallet balance integrity during audits:
```sql
SELECT 
  w.player_id,
  w.balance_credits AS cached_balance,
  COALESCE(SUM(l.delta), 0) AS calculated_balance,
  (w.balance_credits - COALESCE(SUM(l.delta), 0)) AS drift
FROM player_wallets w
LEFT JOIN credit_ledger l ON w.player_id = l.player_id
GROUP BY w.player_id
HAVING drift != 0;
```
If drift occurs, the cached balance must be reconciled to the ledger sum.
