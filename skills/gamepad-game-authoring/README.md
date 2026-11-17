# GAMEPAD Game Authoring Skill

The canonical, repository-independent workflow and reusable starter scaffold for creating any new GAMEPAD game module (including candidates from `docs/product/CANDIDATE-GAMES-BACKLOG.md`).

## Start here

- [`SKILL.md`](file:///e:/Alamia/crickame.com/skills/gamepad-game-authoring/SKILL.md) — Self-contained authoring instructions, versioned GameAdapter Contract v1, and practical batch prompts. Attach this to Claude or any coding agent.
- [`templates/game-module/`](file:///e:/Alamia/crickame.com/skills/gamepad-game-authoring/templates/game-module/) — Copy-ready starter project structure containing portable Contract v1 shims, TypeScript configs, Vitest preview setup, domain/adapter entry points, and documentation templates.
- [`examples/number-steps/`](file:///e:/Alamia/crickame.com/skills/gamepad-game-authoring/examples/number-steps/) — Canonical end-to-end reference implementation featuring pure domain logic, BFS solver, PRNG, Contract v1 adapter, standalone preview, and 100% test coverage.

## Mandatory Agent Instruction

When asked to author a new game or implement any candidate from the backlog:
1. **Always use this skill** (`skills/gamepad-game-authoring/`). Never create custom one-off authoring skills.
2. Copy `templates/game-module/` into the new game directory.
3. Implement pure domain logic, Contract v1 adapter, standalone preview, and unit tests.
4. Verify tests pass and typecheck passes with 0 errors before handing off for platform integration.

## Using Claude Free / External Agents

1. Attach `SKILL.md`.
2. Attach `templates/game-module/`.
3. Provide the game concept, mode, audience, and difficulty criteria.
4. Request files in the 3 logical batches defined in Section 13 of `SKILL.md` to avoid output token limits.
5. External authors do not need GitHub access or access to GAMEPAD's application repository.

## Responsibility split

- **Independent author:** Game design, rules, pure TypeScript domain logic, deterministic generation where needed, Contract v1 adapter, standalone preview, tests, and integration handoff (`INTEGRATION.md`).
- **Antigravity / Platform Integrator:** Inspect the current GAMEPAD repository, mount adapter into `packages/game-engine`, reuse platform session APIs (`GET /api/session`), register in games lobby and routes, run platform regression tests, and prepare release PR.
