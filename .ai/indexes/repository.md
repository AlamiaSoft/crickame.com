# Repository Index & Concept Map

This document maps high-level game and business concepts to their planned source code directories, specifications, and architecture decisions.

---

## 1. Domain Concept to Code Directory Map

| Concept / Capability | Primary Directory | Supporting Directory | Architecture / Spec |
|---|---|---|---|
| **PWA Frontend Application** | `apps/web/` | `apps/web/src/components/` | [.ai/permanent/architecture/01-system-architecture.md](file:///e:/Alamia/crickame.com/.ai/permanent/architecture/01-system-architecture.md#2-system-topology) |
| **Puzzle Editorial Admin** | `apps/admin/` | `apps/admin/src/` | [.ai/permanent/architecture/01-system-architecture.md](file:///e:/Alamia/crickame.com/.ai/permanent/architecture/01-system-architecture.md#4-component-boundaries--monorepo-structure) |
| **Serverless API & Routing** | `workers/api/` | `workers/api/src/routes/` | [ADR-001](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-001-zero-paid-api-cloudflare-free-tier.md) |
| **Cricket Rules & Scoring Helpers** | `packages/game-engine/` | `packages/game-engine/tests/` | [.ai/permanent/standards/01-coding-standards.md](file:///e:/Alamia/crickame.com/.ai/permanent/standards/01-coding-standards.md#3-security--anti-cheat-invariants) |
| **Portable External Game Authoring Skill** | `skills/gamepad-game-authoring/` | `docs/games-for-integration/gamepad-games/` | [GAMEPAD Game Authoring Skill](../../skills/gamepad-game-authoring/SKILL.md) |
| **Generic Game Contracts / Registry / Runtime** | `packages/game-engine/src/contracts.ts`, `registry.ts`, `runtime.ts` | `packages/game-engine/tests/runtime.test.ts` | [Multi-game expansion architecture](../../docs/rnd/expansion/02-game-engine-architecture.md) |
| **GridLock Adapter & Daily Game API** | `workers/api/src/games/`, `workers/api/src/games.ts` | `workers/api/tests/games.test.ts` | [GridLock specification](../../docs/rnd/expansion/04-gridlock-specification.md) |
| **Games Lobby & GridLock PWA** | `apps/web/games.html`, `apps/web/gridlock.html`, `apps/web/src/games/` | `tests/e2e/` | [Adding a game](../../docs/rnd/expansion/03-adding-a-game.md) |
| **Multi-Format Puzzle Schemas** | `packages/puzzle-schema/` | `tests/unit/puzzle-schema/` | [ADR-002](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-002-server-side-validation-puzzle-payloads.md) |
| **Contract DTOs & Types** | `packages/shared/` | `packages/shared/src/types/` | [.ai/permanent/architecture/01-system-architecture.md](file:///e:/Alamia/crickame.com/.ai/permanent/architecture/01-system-architecture.md#4-component-boundaries--monorepo-structure) |
| **Curated 30+ Seed Puzzles** | `packages/content/` | `packages/content/puzzles/` | [Instructions.txt](file:///e:/Alamia/crickame.com/Instructions.txt) |
| **Kids Zone & Learning Hub** | `apps/web/kids.html`, `apps/web/learn.html`, `apps/web/src/learning/` | `apps/web/tests/*kids*.test.ts` | [Kids Learning Domain](file:///e:/Alamia/crickame.com/apps/web/src/learning/learningObjectives.ts) |
| **GAMEPAD Game Studio (Playtest, DVR, MCP)** | `tools/gamepad-studio/` | `skills/gamepad-studio/`, `skills/vibe-game-developer/` | [Game Studio Spec](file:///C:/Users/ali/.gemini/antigravity/brain/af4d4b7d-259e-4315-908f-dd079a5958a0/game_studio_dev_setup_plan.md) & [tools/gamepad-studio/README.md](file:///e:/Alamia/crickame.com/tools/gamepad-studio/README.md) |
| **Mascot Buddies & Trophy Case** | `apps/web/src/learning/collectibles.ts`, `circuit-run-kids.ts`, `matching.ts` | `packages/game-engine/src/kids-awards.ts` | [Mascot Companions](file:///e:/Alamia/crickame.com/apps/web/src/learning/circuit-run-kids.ts#L27-L46) |
| **Game Feel & Motion Juice Standards** | `skills/gamepad-game-designer/` | `apps/web/src/index.css` | [gamepad-motion-juice](../../skills/gamepad-game-designer/mnt_user-data_outputs_gamepad-skills_gamepad-motion-juice_SKILL.md) |
| **ULG Logic Puzzle Suite Integration** | `docs/platform-revamp/ulg-integration/` | `docs/games-for-integration/ulg-main/` | [ULG Suite Integration Guide](file:///e:/Alamia/crickame.com/docs/platform-revamp/ulg-integration/README.md) & [gamepad-ulg-adapter Skill](file:///e:/Alamia/crickame.com/skills/gamepad-ulg-adapter/SKILL.md) |
| **Getaway (Bhabhi) Standalone PWA & DO** | `apps/getaway/` | `docs/games-for-integration/getaway/` | [getaway.gamepad.win](https://getaway.gamepad.win) - Cloudflare Durable Objects multiplayer & solo PWA |
| **D1 Database Migrations & Seeds** | `database/migrations/` | `database/seeds/` | [.ai/permanent/architecture/01-system-architecture.md](file:///e:/Alamia/crickame.com/.ai/permanent/architecture/01-system-architecture.md#3-core-architectural-invariants) |
| **GAMEPAD AI Game Factory & Studio** | `packages/game-engine/src/studio-factory/` & `apps/web/src/arcade-suite/` | `workers/api/src/creator-studio.ts`, `mcp.ts`, `database/migrations/0031_studio_ai_quota.sql` | [Canonical Game Studio Map](file:///e:/Alamia/crickame.com/docs/studio/GAME-STUDIO-ARCHITECTURE-AND-MAP.md) & [Phase 0 Audit](file:///e:/Alamia/crickame.com/docs/audits/GAME-STUDIO-AI-FACTORY-ARCHITECTURE-AUDIT.md) |
| **Dual-Tier Platform MCP (Remote + Local)** | `workers/api/src/mcp.ts` | `tools/gamepad-studio/scripts/run-mcp.mjs` & `workers/api/tests/mcp.test.ts` | [Canonical Game Studio Map](file:///e:/Alamia/crickame.com/docs/studio/GAME-STUDIO-ARCHITECTURE-AND-MAP.md#5-workers-rest-endpoints-apistudio--mcp-catalog-apimcp) & [ADR-010](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-010-creator-studio-v2-sprite-pipeline-and-dual-tier-mcp.md) |
| **Local GPU / AI Asset Tooling (ComfyUI & Spiffy Asset Studio)** | `E:\AI-Tools\ComfyUI_windows_portable`, `E:\AI-Tools\GameAssetStudio` | `scripts/comfy-generate-studio-assets.mjs`, `apps/web/public/assets/studio-packs/` | [.ai/permanent/standards/04-local-ai-asset-tooling.md](file:///e:/Alamia/crickame.com/.ai/permanent/standards/04-local-ai-asset-tooling.md) |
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
| `games` | Cloudflare D1 | Operational registry metadata; executable adapters remain allow-listed in code. |
| `game_sessions` | Cloudflare D1 | Unique `(game_id, player_id, challenge_date)` ranked session; canonical result and server timestamps. |
| `game_events` | Cloudflare D1 | Append-only game lifecycle events for owner analytics and operations. |
| `arcade_games` | Cloudflare D1 | Creator Studio V2 registry (`0029`); `scope` in `'system' \| 'community' \| 'user'`, `'system'` immutable from Creator MCP/API. |
| `arcade_game_versions` | Cloudflare D1 | Versioned verified `GameSpec` JSON snapshots per `arcade_games.id` (`0029`). |
| `arcade_assets` | Cloudflare D1 | Modular sprites (`'sprite_sheet'`), vector rigs, biomes, audio profiles, and rule presets (`0029`). |
| `studio_ai_config` | Cloudflare D1 | Singleton operator AI provider/model routing config (`0029`); secrets remain in Worker env bindings. |
| `studio_ai_daily_usage` | Cloudflare D1 | Creator Studio daily UTC AI sprite/draft generation counters (`0031`), enforcing guest/free/Creator Pass quotas. |
| `arcade_sprite_blobs` | Cloudflare D1 / R2 | D1 binary WebP/PNG sprite atlas fallback (`0030`, `<= 512 KB`) when R2 `STUDIO_ASSETS` is unbound. |

---

## 3. Architecture Decision Records (ADRs)
- [ADR-001: Zero Paid External APIs & Cloudflare Free-Tier Architecture](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-001-zero-paid-api-cloudflare-free-tier.md)
- [ADR-002: Server-Side Guess Validation & Anti-Cheat Puzzle Schema](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-002-server-side-validation-puzzle-payloads.md)
- [ADR-003: Anonymous-First Player Identity & Client Storage Model](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-003-anonymous-player-identity.md)
- [ADR-007: Parametric SVG-First Strategy for In-Game UI Elements & Emblems](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-007-parametric-svg-first-game-ui-assets.md)
- [ADR-008: HMAC-SHA256 Signed Session Authentication & Wallet Security](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-008-signed-session-auth-and-wallet-security.md)
- [ADR-009: Lazy Game Chunking & PWA Cache Budget](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-009-lazy-game-chunking-and-pwa-cache-budget.md)
- [ADR-010: Creator Studio V2, Sprite Pipeline & Dual-Tier Security-First MCP](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-010-creator-studio-v2-sprite-pipeline-and-dual-tier-mcp.md)
