# Number Steps — Portable GAMEPAD Game Module

An arithmetic puzzle game conforming to GAMEPAD Contract v1. Reach a target number from a starting number within allowed moves using limited addition and subtraction step sizes.

## Package layout
- `game.module.json`: Portable package manifest conforming to GAMEPAD format version 1.
- `src/domain/`: Pure domain logic with zero UI or platform dependencies.
  - `types.ts`: Type definitions for configuration, state, commands, and score.
  - `generator.ts`: Seeded PRNG + BFS shortest-path solver guaranteeing solvability.
  - `rules.ts`: Pure state transition function (`applyGameCommand`) and initial state factory.
  - `scoring.ts`: Deterministic score calculator and star classifier.
  - `validation.ts`: Replay validator detecting tampering and step violations.
- `src/adapter/`: GAMEPAD Contract v1 adapter (`gameAdapter`).
- `src/contract/`: Frozen Contract v1 interface types.
- `src/preview/`: Standalone Vite playable preview for visual playtesting.
- `tests/`: 16 comprehensive Vitest unit tests verifying rules, generator, adapter, and validation.

## Development & testing

```bash
# Install dependencies (only typescript, vite, vitest)
npm install

# Run unit tests
npm test

# Run strict typecheck
npm run typecheck

# Start local playable preview
npm run dev
```

## Zero-dependency guarantee
This package does NOT import any platform code or database modules. It can be developed, tested, and published completely in isolation.
