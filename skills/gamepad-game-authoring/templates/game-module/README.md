# New GAMEPAD game module

This is a starter scaffold, not a finished game. Replace every TODO and example value before handoff.

## Setup

```bash
npm install
npm run dev
npm run typecheck
npm test
```

The initial scaffold intentionally contains unimplemented domain functions and pending tests. It is not expected to pass acceptance tests until the game is implemented.

## Required authoring steps

1. Define the game in `GAME-SPEC.md` and update `game.module.json`.
2. Replace placeholder domain types, rules, validation, and scoring.
3. Implement `createInitialState` in `src/adapter/index.ts`.
4. Add a deterministic generator only if the game requires generated challenges.
5. Build a playable preview that imports the same domain logic as the adapter.
6. Replace pending tests with meaningful rule, edge-case, security, and adapter tests.
7. Complete `INTEGRATION.md` and record only checks actually run.

See the attached GAMEPAD Game Authoring Skill for the full requirements and Contract v1.
