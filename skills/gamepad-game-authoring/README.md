# GAMEPAD Game Authoring Skill

This folder contains a repository-independent skill for creating game source packages that can later be integrated into GAMEPAD.win by Antigravity.

## Files

- `SKILL.md` — complete self-contained authoring instructions. It includes the current GameAdapter Contract v1 and can be attached directly to Claude Free.
- `templates/gamepad-contract-v1.ts` — local type-only compatibility shim that generated packages must include.
- `templates/game.module.json` — portable package descriptor template.
- `templates/INTEGRATION.md` — handoff template for the platform integrator.

## Use with Claude Free

Attach `SKILL.md` (and optionally the templates) to the conversation, then provide the game concept and ask Claude to apply the skill. Claude does not need GitHub access or the GAMEPAD repository.

For convenience, ZIP the entire `gamepad-game-authoring` folder and attach that archive. The skill is intentionally self-contained; do not rely on links to private repository files.

## Responsibility split

- External author: game design, pure game logic, deterministic generation, adapter conforming to Contract v1, standalone preview, tests, and integration handoff.
- Antigravity: repository inspection, contract reconciliation, registry/API/frontend integration, persistence decisions, platform regression testing, PR, and release.

## Important

The contract shim is a versioned copy, not the authoritative platform source. Before integration, Antigravity must compare it with the current `packages/game-engine/src/contracts.ts`. If the platform contract has changed, adapt the module deliberately and document the change.
