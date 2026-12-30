# AI Knowledge Base Master Index

Welcome to the canonical AI knowledge base for CrickIQ (`crickame.com`). This system preserves architectural intent, design invariants, domain knowledge, and execution tracking across agent pair-programming sessions.

## The AI Bootstrap Read Order
If you are an AI Agent entering a fresh conversation, you **must** read the following documents in order before inspecting the source code:

1. [README.md](file:///e:/Alamia/crickame.com/.ai/README.md) (Master Index & Project Overview)
2. [00-current-state.md](file:///e:/Alamia/crickame.com/.ai/transient/sprint/00-current-state.md) (Active sprint, DAG phase, and pending objectives)
3. [01-system-architecture.md](file:///e:/Alamia/crickame.com/.ai/permanent/architecture/01-system-architecture.md) (System topology, boundaries, and data flow)
4. [02-game-rules-and-mechanics.md](file:///e:/Alamia/crickame.com/.ai/permanent/architecture/02-game-rules-and-mechanics.md) (Daily loop, attempts, scoring, streaks, and challenges)
5. [03-content-and-puzzle-specification.md](file:///e:/Alamia/crickame.com/.ai/permanent/architecture/03-content-and-puzzle-specification.md) (7 categories, Zod schema, and 30+ seed puzzle rules)
6. [04-monetization-and-operations.md](file:///e:/Alamia/crickame.com/.ai/permanent/architecture/04-monetization-and-operations.md) (Free-tier cost model and post-MVP monetization roadmap)
7. [repository.md](file:///e:/Alamia/crickame.com/.ai/indexes/repository.md) (Mapping concepts to code directories)
8. [01-coding-standards.md](file:///e:/Alamia/crickame.com/.ai/permanent/standards/01-coding-standards.md) (TypeScript standards, patterns, and testing discipline)
9. [02-quality-gates-and-acceptance-criteria.md](file:///e:/Alamia/crickame.com/.ai/permanent/standards/02-quality-gates-and-acceptance-criteria.md) (The 12 completion criteria and CI gates)
10. [03-standardized-game-hud.md](file:///e:/Alamia/crickame.com/.ai/permanent/standards/03-standardized-game-hud.md) (Standardized dual-orientation Web & Play Store Game HUD reference)
11. [04-local-ai-asset-tooling.md](file:///e:/Alamia/crickame.com/.ai/permanent/standards/04-local-ai-asset-tooling.md) (Workstation local GPU ComfyUI & Spiffy Asset Studio reference)
12. Only then may you inspect or modify source code.

---

## Project Overview: CrickIQ ("The Daily Wicket")
- **Domain:** Global cricket trivia, puzzles, and social competition PWA (`crickame.com`).
- **Core Loop:** Wordle-inspired daily cricket puzzle released at 00:00 UTC with max 6 attempts, 5 progressive hints, anonymous player identities, spoiler-free WhatsApp sharing grids, and friend challenge links.
- **Strict Constraints:**
  1. Zero paid external API dependencies.
  2. Free-tier-first Cloudflare infrastructure (Workers, D1, Pages, Turnstile).
  3. Strict server-side answer validation (never leak answers in frontend network payloads).
  4. Anonymous-first player identity (no registration barrier).
  5. 30+ verified seed puzzles across 7 varied categories.

---

## Multi-Game Expansion & Game Authoring Protocol

For product positioning, audience boundaries, and the candidate backlog, follow:
- `docs/product/GAMEPAD-ECOSYSTEM-MASTER-ROADMAP.md` (Ecosystem strategy, `CM-1`..`CM-4` revenue gates, 5 Studio contracts, master DAG)
- `docs/product/GAMEPAD-AI-PRODUCTION-FRAMEWORK-PRD.md` (Portable 5-agent Game Production Team, hybrid local/cloud routing, `AP-1`..`AP-4`)
- `docs/product/GAMEPAD-PLATFORM-DIRECTION.md` (COPPA Kids isolation & archived cricket invariants)
- `docs/product/CANDIDATE-GAMES-BACKLOG.md`
- `skills/juicekit-cartridge-import/SKILL.md` (Zero-deploy R2/D1 import & preview clip pipeline for JuiceKit/KAPLAY demos)

- **MANDATORY AUTHORING SKILL:** Whenever creating any new game or implementing a candidate from the backlog, agents **MUST ALWAYS** use [GAMEPAD Game Authoring Skill](../skills/gamepad-game-authoring/SKILL.md). Do NOT create one-off or targeted skills.
- **Reference Implementation:** See [Number Steps](../skills/gamepad-game-authoring/examples/number-steps/) for a validated, end-to-end example with pure rules, BFS solver, PRNG, preview, and 16 passing tests.
- **Independent authors (no repo access):** Use the skill with `templates/game-module/` to produce a portable, zero-dependency source package conforming to GameAdapter Contract v1.
- **Platform integrators (Antigravity):** Read [docs/rnd/expansion/README.md](../docs/rnd/expansion/README.md), [02-game-engine-architecture.md](../docs/rnd/expansion/02-game-engine-architecture.md), and [03-adding-a-game.md](../docs/rnd/expansion/03-adding-a-game.md) to mount validated packages into `packages/game-engine` and `apps/web`.

Generic contracts, registry and runtime live in `packages/game-engine`; game-specific adapters and Worker routing live under `workers/api/src/games/` and `workers/api/src/games.ts`.

### ULG Logic Puzzle Suite (Whitelabel Integration)
- **Authority Knowledge Base:** [docs/platform-revamp/ulg-integration/](file:///e:/Alamia/crickame.com/docs/platform-revamp/ulg-integration/README.md)
- **Dedicated Adaptation Skill:** [skills/gamepad-ulg-adapter/](file:///e:/Alamia/crickame.com/skills/gamepad-ulg-adapter/SKILL.md)
- **Approved Whitelabel Suite:** Merge Rush (#1, Sumbroke), Circuit Run (#2, Zap), Crowns (Kings), DuoGrid (Tangle), Tile Patch (Swatches), Mini Sudoku (Sixdoku).
- **Untouched Reference:** `docs/games-for-integration/ulg-main/` remains 100% preserved. Canonical URLs follow `/puzzles/<slug>`.

## Directory Structure

### Permanent Knowledge (Lives for Years)
* **[permanent/architecture/](file:///e:/Alamia/crickame.com/.ai/permanent/architecture/)**: System topology, game rules, content schemas, and monetization.
* **[permanent/adr/](file:///e:/Alamia/crickame.com/.ai/permanent/adr/)**: Architecture Decision Records (ADR-001, ADR-002, ADR-003).
* **[permanent/glossary/](file:///e:/Alamia/crickame.com/.ai/permanent/glossary/)**: Canonical glossary of cricket and game terms.
* **[permanent/standards/](file:///e:/Alamia/crickame.com/.ai/permanent/standards/)**: Coding conventions, security rules, and quality gates.

### Transient Knowledge (Lives for Days)
* **[transient/sprint/](file:///e:/Alamia/crickame.com/.ai/transient/sprint/)**: Active sprint status, current DAG milestone, and active objectives.
* **[transient/handoffs/](file:///e:/Alamia/crickame.com/.ai/transient/handoffs/)**: Session handoffs summarizing the immediate delta between agent runs.
* **[transient/backlog/](file:///e:/Alamia/crickame.com/.ai/transient/backlog/)**: DAG-task backlog from D0 to D8.

### History & Indexes
* **[indexes/repository.md](file:///e:/Alamia/crickame.com/.ai/indexes/repository.md)**: Maps domain concepts to workspace directories and ADRs.
* **[lessons/](file:///e:/Alamia/crickame.com/.ai/lessons/)**: Lessons learned, edge cases discovered, and operational notes.
