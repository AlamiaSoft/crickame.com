# GAMEPAD Game Authoring Skill

A repository-independent workflow and reusable starter scaffold for creating new GAMEPAD game modules.

## Start here

- `SKILL.md` — self-contained authoring instructions and the versioned GameAdapter Contract v1. Attach this to Claude Free or give it to an independent developer.
- `templates/game-module/` — copy-ready starter project structure. It contains the portable contract shim, package configuration, domain/adapter/preview/test entry points, and documentation placeholders.
- `templates/game.module.json` — descriptor reference.
- `templates/INTEGRATION.md` — integration handoff reference.

## Using Claude Free

1. Attach `SKILL.md`.
2. Attach the complete `templates/game-module/` folder (or a ZIP containing the skill and the entire templates folder).
3. Provide the game concept and any audience, difficulty, mode, and content requirements.
4. Ask Claude to copy the scaffold into a folder named for the new game slug, implement every TODO, run the package checks, and return the complete source package as a ZIP.

Claude does not need GitHub access or access to GAMEPAD's application repository.

## Responsibility split

- **Independent author:** game design, rules, pure TypeScript domain logic, deterministic generation where needed, Contract v1 adapter, standalone preview, tests, and integration handoff.
- **Antigravity:** inspect the current GAMEPAD repository, verify contract compatibility, adapt imports and platform integration, reuse platform services, decide persistence/migrations, run platform regression tests, and prepare the integration PR.

## Independence rule

Previously authored game packages are not dependencies, templates, or normative examples for this skill. A new author should be able to create a game without opening or understanding any existing game's source. The versioned contract and the reusable scaffold are the only authoring baseline.

## Contract maintenance

The shim is a portable mirror, not the authoritative platform source. Before integration, Antigravity must compare it with the current `packages/game-engine/src/contracts.ts`. If the platform contract has changed, adapt deliberately and record the compatibility change.
