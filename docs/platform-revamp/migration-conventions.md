# Cloudflare D1 Database Migration and Rollback Conventions (P4-08)

**Version:** 1.0.0  
**Phase:** P4 — Repository, development tooling, CI, and deployment foundation  
**Status:** RATIFIED  

---

## 1. Migration File Structure and Naming

All database migrations reside in `database/migrations/` and follow strict 4-digit sequential zero-padded prefixes:

```text
database/
├── migrations/
│   ├── 0001_initial_schema.sql
│   ├── ...
│   ├── 0014_puzzle_analytics.sql
│   └── 0015_<next_feature>.sql
└── rollbacks/
    └── 0015_<next_feature>_rollback.sql
```

---

## 2. D1 Constraints and Authoring Standards

1. **Transaction Wrapping:** Every migration must be atomic and reversible.
2. **Financial Immutability:** Any table recording transactions (`credit_ledger`, `reward_entitlements`) MUST specify `ON DELETE RESTRICT`. Never use `CASCADE` on ledger balances.
3. **Idempotency Keys:** Transaction mutations must include an `idempotency_key TEXT UNIQUE` column to prevent duplicate double-crediting.
4. **Foreign Key Indexing:** SQLite does not automatically index foreign keys. Every `REFERENCES` foreign key column must have an explicit index created in the same migration file.
5. **Rollback Script Pairing:** For every forward migration file `00XX_<slug>.sql`, an inverse rollback file `00XX_<slug>_rollback.sql` must be authored and reviewed simultaneously.

---

## 3. Migration Execution Protocol

1. **Local Test Verification:**
   ```bash
   pnpm test
   # specifically validates workers/api/tests/migration.test.ts
   ```
2. **Apply to Cloudflare Staging:**
   ```bash
   pnpm run db:migrate:staging
   ```
3. **Smoke Test Staging API:**
   Verify `/health` and `/api/session` return HTTP 200 before tagging release.
