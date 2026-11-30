---
name: gamepad-studio
description: >
  Opens the GAMEPAD Game Studio side-panel UI extension in the Antigravity
  auxiliary pane by surfacing a sidecar://gamepad-studio/studio/playtest pill
  in chat to playtest web and canvas games at 60 FPS with a 10-second DVR
  buffer, visual bug annotation tools, and animated GIF export.
license: Apache-2.0
metadata:
  category: game-dev
  tags: "ui-extension, sidecar, playtest, canvas, gamepad, gamedev"
  author: GAMEPAD Team
  version: "1.0.0"
---

# GAMEPAD Game Studio: Side-Panel Launcher

Surfaces a `sidecar://gamepad-studio/studio/playtest` pill in chat to open **GAMEPAD Game Studio** in the Antigravity auxiliary pane for live 60 FPS web and canvas playtesting.

---

## Companion skills and MCP server

`gamepad-studio` provides the interactive playtest harness for the GAMEPAD platform:

- **Playtest panel (`/playtest`)**: Pairs with `gamepad-game-developer` and `gamepad-game-authoring` to launch platform games (`GridLock`, `Circuit Run`, `Piano Safari`, `Melody Bubbles`, `Bhaabi`) and standalone preview packages at 60 FPS in WebGL/2D canvas, scrub a 10-second DVR buffer, annotate visual bugs, and export 10-second animated GIF clips to chat.
- **Asset tools**: All audio and sprite tools (`sound_presets`, `sfx_synthesize`, `music_validate`, `sprite_inspect`, `sprite_normalize`, `sprite_extract_palette`, `game_catalog`) run through the bundled Node.js `game-studio` MCP server with zero external Go compiler dependencies.

---

## Displaying the side-panel pill

1. **Surface the pill when playtesting helps**:
   - Emit `[GAMEPAD Game Studio](sidecar://gamepad-studio/studio/playtest)` when opening the playtest panel helps the user test, debug, or visually verify gameplay.
   - Emit at most one pill per reply.
2. **Output the `sidecar://` pill in chat**:
   ```markdown
   [GAMEPAD Game Studio](sidecar://gamepad-studio/studio/playtest)
   ```
