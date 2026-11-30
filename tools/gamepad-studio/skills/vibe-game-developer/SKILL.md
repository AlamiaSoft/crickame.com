---
name: gamepad-game-developer
description: >
  Primary workflow router for building 2D games for GAMEPAD.win inside
  the gamepad-studio plugin. Coordinates game design, TypeScript authoring
  (conforming to GameAdapter Contract v1), procedural SFX and sprite tools,
  and the GAMEPAD Game Studio Playtest side panel (/playtest).
license: Apache-2.0
metadata:
  category: game-dev
  tags: "games, typescript, canvas, phaser, gamepad, game-studio"
  author: GAMEPAD Team
  version: "1.0.0"
---

# GAMEPAD Game Developer: Workflow Router

`gamepad-game-developer` is the main workflow router for creating and testing games on the **GAMEPAD.win** platform using the **GAMEPAD Game Studio** (`gamepad-studio`) plugin.

---

## Bundled Skill Ecosystem

| Step | Target Skill | What It Does |
| :--- | :--- | :--- |
| **1. Game Design & GDD** | `game-design` | Discovers core mechanics, target audience (kids vs. adult), win/loss conditions, and produces `GAME-SPEC.md` / `GDD.md`. |
| **2. Engine & Logic Authoring** | `gamepad-game-authoring` | Scaffolds pure TypeScript domain logic (rules, state machine, PRNG, solver) strictly conforming to **GameAdapter Contract v1** with 100% Vitest unit test coverage. |
| **3. Asset & Sound Synthesis** | `game-studio` MCP | Procedurally synthesizes sound cues (`sfx_synthesize`), inspects/normalizes sprite sheets (`sprite_inspect`, `sprite_normalize`), and verifies scales. |
| **4. Visual QA & Playtesting** | `gamepad-studio` | Launches the game in the Antigravity auxiliary pane (`sidecar://gamepad-studio/studio/playtest`) at 60 FPS with 10s DVR rewind, freeze-frame annotator, and GIF bug reporting. |
| **5. Platform Integration** | `gamepad-platform-feature` | Mounts the validated game package into `packages/game-engine` and `apps/web/src/routes.ts`. |

---

## Standard Development Flow

```mermaid
flowchart LR
    Design[1. game-design\nGAME-SPEC.md] --> Engine[2. gamepad-game-authoring\nPure Domain Logic & Vitest]
    Engine --> Assets[3. game-studio MCP\nProcedural Audio & Sprites]
    Assets --> Playtest[4. gamepad-studio\n60 FPS Playtest & 10s DVR]
    Playtest --> Platform[5. Monorepo Integration\napps/web & packages/game-engine]
```

1. **Design**: Establish mechanics, age group (Kids vs. Adults), and scoring.
2. **Author Pure Logic**: Build portable package under `skills/gamepad-game-authoring/` with zero platform dependencies.
3. **Bake Assets**: Use procedural SFX (`sfx_synthesize`) matching GAMEPAD's zero-asset audio standard.
4. **Playtest with DVR**: Open `[GAMEPAD Game Studio](sidecar://gamepad-studio/studio/playtest)`, test mechanics, scrub rewind buffer to verify animations, and annotate visual bugs.
5. **Release**: Verify monorepo builds cleanly (`pnpm vitest run` & `pnpm --filter @crickiq/web run build`).
