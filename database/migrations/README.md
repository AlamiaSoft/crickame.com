# Cloudflare D1 Migration Sequence & Safety Rules

All schema and seed migrations live in this folder and are applied sequentially via Wrangler D1 (`d1_migrations`).

## Mandatory Naming Convention
- New migrations MUST use zero-padded sequential 4-digit prefixes in snake_case:
  `0028_<descriptive_slug>.sql`, `0029_<descriptive_slug>.sql`, ...
- Never skip sequence numbers or use arbitrary high prefixes (`0099_*`, etc.).

## Frozen Legacy Exception
- `0099_seed_minefield_codebreak.sql` is **frozen in place** because it has already been executed and recorded in remote Cloudflare D1 `d1_migrations` history. Do NOT rename or delete it.

## Automated Guardrail
- `workers/api/tests/migration.test.ts` verifies that all non-frozen migrations form a contiguous `0001..NNNN` sequence with valid filenames.
