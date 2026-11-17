# Integration Guide: Number Steps

This document explains how the GAMEPAD platform integrates the `@gamepad/number-steps` package.

## Package boundary & zero-dependency invariant
- **Imports**: This package imports ZERO code from `@crickiq/*` or GAMEPAD core applications.
- **Contract**: Conforms strictly to `GameAdapter<NumberStepsConfig, NumberStepsState, NumberStepsCommand>` defined in `src/contract/gamepad-contract-v1.ts`.

## Exported surface
Located at `src/adapter/index.ts`:
```ts
export const manifest: GameManifest;
export const gameAdapter: GameAdapter<NumberStepsConfig, NumberStepsState, NumberStepsCommand>;
```
Also exported for server-side generation & validation:
- `generatePuzzle(difficulty, seed): NumberStepsConfig`
- `toPublicChallenge(config): PublicChallenge`
- `validateGameCompletion(state, config): Outcome<NumberStepsScore>`

## How GAMEPAD Engine mounts this game
In `packages/game-engine`:
1. Register `manifest` in the game registry.
2. In D1 database or memory session state:
   - When generating a daily challenge, call `generatePuzzle(difficulty, 'number-steps-daily-' + date)`.
   - Store the full `NumberStepsConfig` in database or server cache.
   - Send `toPublicChallenge(config)` to the client / session endpoint.
3. On incoming player actions:
   - Call `gameAdapter.applyCommand(currentState, command, config, context)`.
   - On terminal transition, call `gameAdapter.evaluateScore(state, config, context)`.

## Client Web UI integration
In `apps/web`:
- Mount `NumberStepsView` or embed using standard game layout:
  - Header: Target number banner, Start number, Remaining moves, Par counter.
  - Board: Current running value display with animated count-up.
  - Controls: Step buttons for allowed increments (`+3`, `-3`, etc.), Undo, Reset, Submit.
  - Game Over Modal: Points, Stars rating, Par comparison, move trajectory review.
