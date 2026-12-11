# GAMEPAD.win — Reusable AI Agent Prompt Pack

Attach `brand_game_design_system.md` to your coding agent (Cursor, Claude, Antigravity, Gemini) and use any of the prompts below to generate new brand-aligned games in a single file.

---

## Prompt 1: Daily Puzzles & Logic (`/puzzles/*`)
> "Using `brand_game_design_system.md` strictly, build **[GAME NAME, e.g., CodeBreak / Merge Rush / Daily Flip]** as a complete single-file HTML5 Canvas game for GAMEPAD.win.
> Requirements:
> - Use Hybrid Top-Down 2D + Selective 2.5D Elevation on solved/connected/active tiles.
> - Create a unique perimeter frame tailored to this puzzle's mechanics (do NOT repeat circling arcs).
> - Guarantee 100% mathematical solvability on every generated/preset board, include an embedded solver for the **Hint** button, an **Undo** button, an **Inspect Board** option on victory, a **Daily UTC** seed mode, and a **Shapes** colorblind-assist toggle."

---

## Prompt 2: Instant Arcade Action (`/arcade/*`)
> "Using `brand_game_design_system.md` strictly, build **[GAME NAME, e.g., Ricochet Shot / Pocket Golf / Snack Drop]** as a `60fps` delta-time single-file HTML5 Canvas arcade game for GAMEPAD.win.
> Requirements:
> - Drive progression via a data-driven 500-stage generator (`STAGE_DATA_SOURCE`) with per-run random salt in **Endless** mode so routes cannot be memorized.
> - Support **Endless**, **Daily UTC**, and **1v1 Seed-Matched Duel** modes with a live Rival Ghost indicator and 1-tap shareable Duel Seed recap.
> - Include the platform-wide 4-track Web Audio synthwave playlist with dynamic musical intensity scaling (`Tier 0..3`) as combos and stages climb."

---

## Prompt 3: Card Tables & Classic Board Games (`/cards/*`, `/board/*`)
> "Using `brand_game_design_system.md` strictly, build **[GAME NAME, e.g., Rung (Court Piece) / Carrom Strike / Classic Ludo]** as a mobile-first, landscape-friendly single-file HTML5 Canvas tabletop game for GAMEPAD.win.
> Requirements:
> - Render a realistic **2.5D tilted perspective table/board** with beveled rim depth, recessed playing surface, and spotlighting.
> - Maximize stage area by tucking Table Themes, Card/Piece Skins (including a GAMEPAD Official brand theme), Room Modes (`vs Bots`, `Public`, `Private`, `Guest Watch`), and the selectable Lounge Music Playlist inside a collapsible **Gear (`⚙️`) Settings Drawer**.
> - Scale up playable pieces/cards on the human player's turn for effortless mobile tapping, include a Quick Emoji Reaction bar, and use Play Credits only."

---

## Prompt 4: COPPA-Safe Kids Zone (`/kids/*`)
> "Using `brand_game_design_system.md` strictly (Category D: COPPA-Safe Kids Zone), build **[GAME NAME, e.g., Piano Safari / Melody Bubbles / Number Steps]** as a single-file HTML5 Canvas interactive playground for ages 4–12.
> Requirements:
> - Use the isolated Daylight Sanctuary palette (`#EEF6FF`), oversized bubbly touch targets, zero timers, zero game-over states, zero ads/external links, and joyful pentatonic Web Audio chimes on every interaction."