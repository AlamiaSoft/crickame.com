# GAMEPAD puzzle modules: Target Six + Word Ladder Duel

Framework-agnostic TypeScript. No DOM, storage, network, or clock access in game logic.

```
src/shared/       prng.ts · result.ts · shim.ts   ← shim.ts is the ONLY file to reconcile with contracts.ts
src/target-six/   types · rules · solver · generator · scoring · share · adapter · tests
src/word-ladder/  types · graph · rules · generator · scoring · share · adapter · fixtures · tests
docs/             design spec
```

Tests: Vitest (`npm test`); `describe/it/expect` are Jest-compatible if the repo uses Jest. `npm run typecheck`.

## Integration steps
1. Move folders to the repo's games location (match existing conventions).
2. Replace `src/shared/shim.ts` with the real `GameAdapter`/manifest types; adjust both `adapter.ts` files.
3. Register both adapters in the registry. For Word Ladder, call `createWordLadderAdapter(buildWordGraph(words))` with the platform dictionary.
4. Build the UI in the repo's frontend framework using the spec in `docs/`.
5. Wire `computeScore` into the existing scores/daily/streak/achievement services; do not add new ones.
