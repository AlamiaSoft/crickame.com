# GAMEPAD.win â€” Master AI Agent Game Design System & Engineering Skill

**Target Platform:** `GAMEPAD.win` (Instant, browser-first web games for mobile, tablet & desktop with daily UTC seeds, 1v1 duels, Creator Studio hooks, and zero downloads)  
**Target Output:** Self-contained single-file HTML5 / Canvas applications (`index.html` or `<slug>.html`)

---

## 1. Core Brand Identity & Cosmic Visual Tokens

Every **GAMEPAD.win** game derives from the platform's signature Cosmic Obsidian + Prismatic Jewel identity:

* **Backdrop & Depth:**
  * `--bg-void: #07090F` / `--bg-nebula: #11182B` (Cosmic Obsidian radial nebula gradient; *exception: Kids Zone uses Daylight Sanctuary `#EEF6FF â†’ #F8FAFC`*).
  * `--glass-panel: rgba(13, 19, 34, 0.78)` with `backdrop-filter: blur(14px)` and `1px solid rgba(148, 163, 184, 0.16)`.
* **Signature Accent Triad & Jewel Materials:**
  * **Electric Cyan (`#2BE4FF` / `#7CEEFF`):** Hero state, active energy streams, primary interactive focus.
  * **Royal Cobalt (`#1D6EFF` / `#4F86F7`):** Standard interactive tiles, cubes, and arcade hulls.
  * **Cosmic Violet (`#B24BF3` / `#E88CFF`):** Locked anchors, special modifiers, secondary orbitals.
  * **Solar Amber (`#FFB81C` / `#FFE074`):** Goal relays, hints, star ratings, currency/credits, and flame pointers.
  * **Telemetry Feedback:** Emerald (`#34D399`) for optimal progress/combos; Crimson-Rose (`#F43F5E`) for invalid moves, penalties, or hazards.
* **Signature Brand Emblem:** Crisp white teardrop/map-pin silhouette (`#FFFFFF` with soft white glow) used for hero pieces, origin pins, flags, or achievement badges.

---

## 2. 4-Vertical Routing Matrix & Anti-Clone Rules

**CRITICAL ANTI-CLONE RULE:** Never copy-paste identical circling arcs, camera angles, or perimeter frames across games. Route each title into its category architecture below:

### Category A: Daily Puzzles & Logic (`/puzzles/*`)
* **Catalog:** *GridLock, Daily Flip, Merge Rush, Circuit Run, FloodIt, CodeBreak, SweepIt, Word Ladder, Target Six, Courtyard Craft*.
* **Camera & Depth:**
  * *2.5D Isometric (`GridLock, Merge Rush, Courtyard Craft`):* 3-plane shaded prisms (`topLight â†’ top`, `left â†’ right`, `right â†’ #091124`). For tap-dense grids like *SweepIt*, use a higher-angle pitch (`tileH = tileW * 0.72`, `blockH = tileW * 0.28`) so numbers (`1â€“8`) stay unobstructed.
  * *Hybrid Top-Down 2D + Selective 2.5D Elevation (`Circuit Run / Orbitlink, FloodIt, CodeBreak, Daily Flip`):* Keep inactive tiles flat 2D for effortless mobile/tablet tapping, while **connected/energized/unified tiles smoothly extrude upward into beveled 2.5D prisms** (`liftPx`, gradient front skirt, ground shadow).
* **Distinct Per-Game Framing (Zero Repeated Arcs):**
  * *GridLock:* Twin counter-rotating cyan-violet-gold crescent arcs + 4-point stars.
  * *SweepIt:* Four isometric corner telemetry brackets + rotating translucent radar wedge + diamond shockwaves.
  * *Circuit Run / Orbitlink:* Three separated curved orbital segments + orbiting diamond nodes.
  * *FloodIt:* Four vertical/horizontal liquid-light spectrum bars displaying live color proportions + rounded-square wave ripples.
* **Mandatory Solvability:** Every puzzle must be constructively generated or verified solvable by an embedded BFS/greedy solver, power a real-time **Hint** button, and provide an **Inspect Board** toggle on victory.

### Category B: Instant Arcade Action (`/arcade/*`)
* **Catalog:** *Orbit Snap, Slice & Balance, Snack Drop, Tiny Horde, Ricochet Shot, Stack & Crush, Flip & Stick, Pocket Golf, BrickIt, Cosmic Dash, Galaxy Invaders, Thumb Duel*.
* **Camera & Physics:** `60fps` delta-time (`dt`) HTML5 Canvas with lateral void horizon rails, `30â€“45ms` hit-stop micro-freezes, combo multiplier badges (`Ã—2` to `Ã—8` / `FEVER OVERDRIVE`), and directional particle bursts.
* **Data-Driven 500+ Stage Generator (Anti-Memorization):**
  * Never hardcode fixed arcade courses. Drive progression from a structured `STAGE_DATA_SOURCE` (`500` stages across progressive sectors/biomes).
  * In **Endless** mode, mix a fresh per-run random salt into `Mulberry32` so positions randomize on every play; in **Daily UTC** and **1v1 Duel** modes, lock the PRNG to the shared deterministic seed.

### Category C: Card Tables & Classic Board Games (`/cards/*`, `/board/*`)
* **Catalog:** *Bhabi Thulla (Bhaabi), Rung (Court Piece), Carrom Strike, Classic Ludo, Turbo Ludo*.
* **2.5D Perspective Tabletop & Mobile Landscape Ergonomics:**
  * Render a realistic **2.5D tilted perspective table** with a thick beveled outer rim skirt, padded rail, recessed felt playing deck with subtle cloth weave, and directional spotlighting.
  * Maximize stage area on mobile/landscape screens: tuck **Table Felt Designs**, **Card Deck Themes** (including a **GAMEPAD Official** geometric prism deck), **Room Modes** (`vs Bots`, `Public`, `Private`, `Guest Watch`), and **Audio** inside a collapsible **Gear (`âš™ï¸`) Settings Drawer**.
  * On a player's turn, **scale up legal playable cards (`+15%`)** and elevate them above inactive cards for foolproof mobile touch selection.
  * Include a **Quick Emoji Reaction Bar** (`ðŸ˜‚ ðŸ”¥ ðŸ˜± ðŸ‘ ðŸ‘‘ ðŸ’€`) and strictly use **Play Credits** (never real-money gambling).

### Category D: COPPA-Safe Kids Zone (`/kids/*`)
* **Catalog:** *Number Steps, Piano Safari, Melody Bubbles*.
* **Isolated Sanctuary Rules:** Daylight pastel-sky palette (`#EEF6FF`), rounded bubbly geometry, zero timers, zero failure states, zero external links/ads/leaderboards, and gentle musical rewards on every tap.

---

## 3. All-Age Virality, Accessibility & Multiplayer Architecture

1. **All-Age Accessibility:**
   * Optional **Shape / Pattern Assist** (`Shapes` toggle) rendering crisp geometric glyphs (`â—† â— â–² â˜… â–  âœš`) inside colored tiles for kids, seniors, and colorblind players.
   * Forgiving **Undo**, **Restart Same Board**, and **1-Tap Smart Hint**.
2. **Deterministic UTC Daily Seeds & 1v1 Seed-Matched Duels:**
   * Use `Mulberry32` seeded from `DAILY-YYYY-MM-DD` or `DUEL-XXXXXX` so any two players worldwide (or on Mars!) get the identical 500-stage course.
   * For live simultaneous 1v1 duels, stream lightweight `40-byte` state telemetry (`{ planetId, angle, score }`) to render a live **Rival Ghost** racing on the same course.
3. **1-Tap Shareable Emoji Score Cards:** Generate Wordle-style colored grid/flight recaps copied cleanly to the clipboard.

---

## 4. Platform-Wide Selectable Music Playlist & Dynamic Intensity Engine

* **Zero External Audio Files:** Synthesize all music and SFX via Web Audio API (`AudioContext`), unlocked cleanly on first `pointerdown`.
* **Selectable Track Playlist (`TRACK_PLAYLIST`):** Allow players to switch tracks (*Neon Nebula*, *Solar Drift*, *Hyperdrive 128*, *Midnight Pulsar* for Arcade; *Velvet Lounge*, *Lahore Nights*, *Midnight Felt* for Card Tables).
* **Dynamic In-Level Musical Intensity (`intensityTier = 0..3`):**
  * **Tier 0 (Base Flow):** Bassline + melodic arpeggio.
  * **Tier 1 (Momentum):** Adds electronic kick/percussion pulse.
  * **Tier 2 (Surge):** Unlocks upper-octave counter-melody + subtle tempo lift.
  * **Tier 3 (Overdrive / Endgame Tension):** Full polyphonic lead + harmonic fifth shimmer.
---

## Platform Integration Addendum (GAMEPAD.win Monorepo)

- **No External Tailwind CDN in Production HTML:** Import /src/index.css and bundled game stylesheets via Vite instead of cdn.tailwindcss.com.
- **Isometric 3D Gold Standard:** [docs/Latest-Design-System-Working/games/gridlock_final_verified_isometric_puzzle.html](../../docs/Latest-Design-System-Working/games/gridlock_final_verified_isometric_puzzle.html) is the canonical reference for 3-plane isometric 3D geometry, materials, twin counter-rotating crescent arcs, and feedback pills.
- **Shared Runtime Primitives:** Reuse drawIsometricCube, drawExtruded25DTile, drawBrandPinEmblem, and drawAdditiveFlameComet from pps/web/src/ui/luminous-primitives/canvas.ts, and SynthPlaylistEngine + COSMIC_TRACK_PLAYLIST from @crickiq/game-engine.
- **Unified Platform Hooks:** Mark bespoke stages with data-luminous-stage="true" and wire startTrackedGameRun + eportGameScore for unified Coins, Stars, Weekly XP, and Google Sign-In persistence.
