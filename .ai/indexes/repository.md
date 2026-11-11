# Repository Index & Concept Map

This document maps high-level game and business concepts to their planned source code directories, specifications, and architecture decisions.

---

## 1. Domain Concept to Code Directory Map

| Concept / Capability | Primary Directory | Supporting Directory | Architecture / Spec |
|---|---|---|---|
| **PWA Frontend Application** | `apps/web/` | `apps/web/src/components/` | [.ai/permanent/architecture/01-system-architecture.md](file:///e:/Alamia/crickame.com/.ai/permanent/architecture/01-system-architecture.md#2-system-topology) |
| **Puzzle Editorial Admin** | `apps/admin/` | `apps/admin/src/` | [.ai/permanent/architecture/01-system-architecture.md](file:///e:/Alamia/crickame.com/.ai/permanent/architecture/01-system-architecture.md#4-component-boundaries--monorepo-structure) |
| **Serverless API & Routing** | `workers/api/` | `workers/api/src/routes/` | [ADR-001](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-001-zero-paid-api-cloudflare-free-tier.md) |
| **Game Rules & Scoring Engine** | `packages/game-engine/` | `tests/unit/game-engine/` | [.ai/permanent/standards/01-coding-standards.md](file:///e:/Alamia/crickame.com/.ai/permanent/standards/01-coding-standards.md#3-security--anti-cheat-invariants) |
| **Multi-Format Puzzle Schemas** | `packages/puzzle-schema/` | `tests/unit/puzzle-schema/` | [ADR-002](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-002-server-side-validation-puzzle-payloads.md) |
| **Contract DTOs & Types** | `packages/shared/` | `packages/shared/src/types/` | [.ai/permanent/architecture/01-system-architecture.md](file:///e:/Alamia/crickame.com/.ai/permanent/architecture/01-system-architecture.md#4-component-boundaries--monorepo-structure) |
| **Curated 30+ Seed Puzzles** | `packages/content/` | `packages/content/puzzles/` | [Instructions.txt](file:///e:/Alamia/crickame.com/Instructions.txt) |
| **D1 Database Migrations & Seeds** | `database/migrations/` | `database/seeds/` | [.ai/permanent/architecture/01-system-architecture.md](file:///e:/Alamia/crickame.com/.ai/permanent/architecture/01-system-architecture.md#3-core-architectural-invariants) |
| **Automated Test Suites** | `tests/` | `tests/unit/`, `tests/e2e/` | [.ai/permanent/standards/01-coding-standards.md](file:///e:/Alamia/crickame.com/.ai/permanent/standards/01-coding-standards.md#4-testing-discipline) |

---

## 2. Key Database Entities & Relationships

| Entity | Primary Storage | Keys & Invariants |
|---|---|---|
| `players` | Cloudflare D1 | Primary Key: `id` (UUIDv4). Created transparently on first guess. |
| `puzzles` | Cloudflare D1 | Unique: `(release_date)`. Status: `draft`, `scheduled`, `published`. |
| `puzzle_hints` | Cloudflare D1 | Foreign Key: `puzzle_id`. Indexed by `(puzzle_id, hint_order ASC)`. |
| `puzzle_attempts` | Cloudflare D1 | Foreign Key: `puzzle_id`, `player_id`. Tracks every submitted guess. |
| `daily_results` | Cloudflare D1 | Unique Index: `(puzzle_id, player_id)`. Prevents duplicate score submissions. |
| `player_streaks` | Cloudflare D1 | Unique: `player_id`. Tracks `current_streak`, `max_streak`, `last_played_date`. |
| `challenges` | Cloudflare D1 | Primary Key: `challenge_code`. Associates creator score with friend replay. |
| `referrals` | Cloudflare D1 | Attribution tracking for viral loops and growth attribution. |
| `subscriptions` | Cloudflare D1 | Future-ready entitlement flag (`is_premium`, `ad_free_until`). |

---

## 3. Architecture Decision Records (ADRs)
- [ADR-001: Zero Paid External APIs & Cloudflare Free-Tier Architecture](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-001-zero-paid-api-cloudflare-free-tier.md)
- [ADR-002: Server-Side Guess Validation & Anti-Cheat Puzzle Schema](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-002-server-side-validation-puzzle-payloads.md)
- [ADR-003: Anonymous-First Player Identity & Client Storage Model](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-003-anonymous-player-identity.md)
