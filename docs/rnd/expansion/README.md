# CrickIQ Platform Expansion

**Status:** Generic game platform and GridLock merged into `main` and deployed to Cloudflare (owner-confirmed, 12 November 2026).  
**Product direction:** One CrickIQ domain, multiple independent daily-play experiences.

> **Documentation note (17 November 2026):** This expansion guide contains historical CrickIQ-era product wording. For current branding, audience separation, and product scope, follow [GAMEPAD-PLATFORM-DIRECTION.md](../../product/GAMEPAD-PLATFORM-DIRECTION.md). The architecture and implementation notes remain useful where they match current source.

## Decision

CrickIQ remains the product and domain. It expands from a cricket-first daily puzzle into a **daily intelligence and games destination** with two product pillars:

1. **Cricket IQ** — the existing daily cricket puzzle, duels, statistics and cricket content.
2. **Daily Games** — lightweight, non-cricket logic games that share the same player identity, navigation, analytics and competition infrastructure.

The first non-cricket game is **GridLock**, an original path-logic game inspired by the broad mechanic of numbered path puzzles. It must not copy LinkedIn Zip's artwork, UI, level data, naming, source code or proprietary presentation.

## Existing architecture to preserve

- Private monorepo: `AlamiaSoft/crickame.com`
- Web: Vite multi-page PWA under `apps/web`
- API: Hono on Cloudflare Workers under `workers/api`
- Persistence: Cloudflare D1
- Shared TypeScript packages under `packages/*`
- Existing cricket-specific helpers in `packages/game-engine`
- Anonymous-first player IDs and optional Google account linking
- UTC daily cadence and existing analytics ingestion

**Do not replace the existing cricket game engine.** The current package contains cricket-specific matching, cricket scoring, streaks and share-grid utilities. The expansion adds generic game contracts/runtime alongside those helpers, then implements GridLock as a separate adapter.

## Documents

| Document | Purpose |
|---|---|
| [01-platform-expansion.md](./01-platform-expansion.md) | Product scope, navigation, user journeys and platform boundaries |
| [02-game-engine-architecture.md](./02-game-engine-architecture.md) | Reusable runtime, contracts, registry and lifecycle |
| [03-adding-a-game.md](./03-adding-a-game.md) | Repo-aware integration playbook for Antigravity/platform engineers |
| [04-gridlock-specification.md](./04-gridlock-specification.md) | GridLock rules, validation, scoring and UX |
| [05-data-model-and-api.md](./05-data-model-and-api.md) | D1 schema, API contracts, security and idempotency |
| [06-admin-analytics-and-operations.md](./06-admin-analytics-and-operations.md) | Owner KPIs, operations, game controls and observability |
| [07-release-and-acceptance.md](./07-release-and-acceptance.md) | Release gates, test matrix and deployment checklist |
| [08-next-games-roadmap.md](./08-next-games-roadmap.md) | Minefield and CodeBreak roadmap and acceptance criteria |
| [09-minefield-codebreak-implementation.md](./09-minefield-codebreak-implementation.md) | Implemented rules, API boundaries, security and release checklist |

## Independent game authoring

External developers and repo-independent coding agents should use the portable [GAMEPAD Game Authoring Skill](../../skills/gamepad-game-authoring/SKILL.md). It produces a self-contained source package against a versioned adapter contract; Antigravity performs the repository-specific integration described in [03-adding-a-game.md](./03-adding-a-game.md).

## Non-goals

- Separate domain names or separate player accounts for each game.
- A general-purpose third-party game marketplace.
- Real-time multiplayer, WebSockets, chat or user-generated game publishing in this phase.
- A distributed game-engine SaaS or separate game hosting infrastructure.
- Client-authoritative scoring or client-supplied leaderboard values.
- Replacing the existing cricket daily puzzle, analytics or PWA shell.

## Implementation rule

Keep the game platform modular but proportionate to a Cloudflare Workers + D1 product. The generic engine owns lifecycle contracts and deterministic runtime behavior. Each game owns its rules, puzzle schema, UI and validation adapter. Shared platform services own identity, sessions, persistence, leaderboards, events and analytics.
