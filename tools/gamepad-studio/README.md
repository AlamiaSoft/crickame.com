# GAMEPAD Game Studio

An adapted, 100% Node.js & TypeScript-native 2D game development & visual QA studio plugin for **GAMEPAD.win** and **Google Antigravity**.

Adapted from the engine-agnostic architecture of `danicat/agy-game-studio` to support pure web and canvas games (DOM/CSS/SVG, HTML5 Canvas, Phaser 4, and standalone authoring preview packages) with **zero Go toolchain dependencies**.

---

## Key Features

1. **Live 60 FPS Canvas Runner**:
   - Automatically detects and runs all canonical GAMEPAD.win games (`GridLock`, `Circuit Run`, `Merge Rush`, `Daily Flip`, `Target Six`, `Word Ladder`, `Bhaabi`, `Piano Safari`, `Melody Bubbles`, `Number Steps`).
   - Discovers standalone authoring packages conforming to **GameAdapter Contract v1** (`skills/gamepad-game-authoring/`).
   - Includes a built-in 60 FPS physics calibration scene for instant zero-config testing.

2. **10-Second DVR Ring Buffer (250 Frames @ ~25 FPS)**:
   - Zero-encoding GPU blit ring buffer capturing canvas snapshots into memory.
   - Interactive timeline scrubber with speed toggles (0.25x, 0.5x, 1x) and frame-by-frame stepping (<kbd>&larr;</kbd> / <kbd>&rarr;</kbd>).
   - Freeze-frame on demand with <kbd>F8</kbd> or <kbd>\`</kbd> (Backquote).

3. **Visual Bug Annotator**:
   - Interactive drawing canvas over frozen gameplay frames (pencil, arrow callouts, highlight rectangles, text labels).
   - Color palette matching GAMEPAD design tokens.
   - Undo/Redo stack with keyboard shortcuts (<kbd>Ctrl+Z</kbd>).

4. **Animated GIF89a Exporter & Chat Delivery**:
   - Pure TypeScript NeuQuant + LZW GIF encoder.
   - Bakes the trailing 5–10 seconds of gameplay leading up to a bug into an animated GIF.
   - Delivers the annotated frame or animated GIF directly into the active Antigravity chat session via the Agent API (`agentapi send-message`).

5. **Pure Node.js MCP Asset Server (`game-studio`)**:
   - Runs over stdio via `@modelcontextprotocol/sdk`.
   - `sound_presets`: Catalog of procedural audio effect archetypes.
   - `sfx_synthesize`: Procedurally generates 44.1 kHz 16-bit PCM WAV audio files without external CLI tools.
   - `music_validate`: Checks scale integrity and pentatonic compliance.
   - `sprite_inspect`, `sprite_normalize`, `sprite_extract_palette`: PNG sprite analysis, chroma-key removal, and palette extraction.
   - `game_catalog`: Lists all playable games and modules.

---

## Directory Structure

```text
tools/gamepad-studio/
├── plugin.json                 # Antigravity plugin manifest
├── mcp_config.json             # MCP server configuration
├── package.json                # NPM workspace package (@gamepad/studio)
├── vite.config.ts              # Vite bundle configuration
├── index.html                  # Studio HTML mount point
├── dist/                       # Precompiled standalone studio bundle
├── server/
│   ├── index.mjs               # Sidecar HTTP server & API router
│   └── services/
│       └── game-scanner.mjs    # Monorepo & module game discovery
├── sidecars/
│   └── studio/
│       ├── sidecar.json        # Antigravity auxiliary pane configuration
│       └── main.mjs            # Sidecar supervisor entrypoint
├── src/
│   ├── engine/
│   │   ├── FrameDvrBuffer.ts   # 10s circular DVR ring buffer
│   │   ├── BugAnnotator.ts     # Canvas drawing & callout tool
│   │   ├── GifEncoder.ts       # Animated GIF89a encoder
│   │   └── WasmRunner.ts       # Game runner iframe controller
│   └── ui/
│       ├── PlaytestStudioUI.ts # Sidecar panel UI controller
│       └── StudioModals.ts     # Project & game target picker
├── scripts/
│   ├── run-mcp.mjs             # Node.js MCP server
│   └── sfx-synth.mjs           # Procedural WAV sound synthesizer
├── skills/
│   ├── gamepad-studio/         # Side-panel launcher skill
│   ├── gamepad-game-developer/ # Workflow orchestrator skill
│   ├── game-design/            # Genre interview & GDD creation
│   ├── procedural-sfx/         # Procedural SFX reference
│   └── sprite-design/          # Sprite design reference
└── tests/
    └── studio-server.test.mjs  # Unit tests
```

---

## Installation & Linking into Antigravity

To register as a global Antigravity plugin:

```bash
# From workspace root:
# Windows PowerShell (Symlink or junction)
New-Item -ItemType SymbolicLink -Path "$HOME\.gemini\config\plugins\gamepad-studio" -Target (Resolve-Path "tools\gamepad-studio")

# Or enable in Antigravity:
/agy plugin enable gamepad-studio
```

---

## Development & Verification

```bash
# Run unit tests
pnpm --filter @gamepad/studio run test

# Test MCP tools
node tools/gamepad-studio/scripts/run-mcp.mjs --test

# Build studio frontend
pnpm --filter @gamepad/studio run build

# Start local standalone studio server
pnpm --filter @gamepad/studio start
```
