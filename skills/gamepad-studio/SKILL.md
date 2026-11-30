---
name: gamepad-studio
description: "Launch and interact with GAMEPAD Game Studio: live 60 FPS HTML5 canvas playtesting, 10-second DVR rewind buffer, visual bug annotation canvas, procedural audio synthesizer, and sprite inspection tools."
---

# GAMEPAD Game Studio

The **GAMEPAD Game Studio** provides a visual playtest environment and procedural asset suite tailored for GAMEPAD.win games and authoring modules.

## Accessing the Studio

Open the sidecar in the Antigravity UI:
👉 **[Launch GAMEPAD Game Studio](sidecar://gamepad-studio/studio/playtest)**

Or run via terminal:
```bash
pnpm dev:studio
# Opens standalone server at http://127.0.0.1:4177/
```

## Features

1. **60 FPS Canvas Interception & Zero-Encoding DVR**:
   - Injects WebGL/2D canvas interception (`preserveDrawingBuffer: true`).
   - Circular ring buffer records the last 10 seconds of gameplay (250 frames @ ~25 FPS).
   - Zero CPU encoding overhead during active gameplay.

2. **Scrub & Annotate**:
   - Scrub back up to 10 seconds to pinpoint physics glitches, visual anomalies, or timing bugs.
   - Draw visual annotations directly on top of the paused frame:
     - ✏️ Pen (freehand)
     - ➡️ Arrow
     - 🔲 Box / Rectangle
     - 🔤 Text labels
   - Export bug reports as animated GIF89a.

3. **Game Auto-Discovery**:
   - Discovers all 10 canonical PWA games in `apps/web/`.
   - Discovers standalone authoring preview packages in `skills/gamepad-game-authoring/examples/`.
   - Includes built-in 60 FPS physics QA Calibration scene (`__calibration__`).

4. **Node.js MCP Asset Suite**:
   - `sound_presets`: List built-in sound archetypes (`coin`, `jump`, `laser`, `victory`, etc.).
   - `sfx_synthesize`: Generate 44.1 kHz 16-bit PCM WAV audio files.
   - `music_validate`: Check song composition and rhythm alignment.
   - `sprite_inspect`: Extract dimensions, bit-depth, and alpha channels from PNGs.
   - `sprite_extract_palette`: Extract distinct hex color palettes.
   - `sprite_normalize`: Resize or pad sprites to standard dimensions.
