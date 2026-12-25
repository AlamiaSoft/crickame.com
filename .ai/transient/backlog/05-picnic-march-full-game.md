# Picnic March — Full Commercial Game & Slot-Buffer Peeling Spin-Offs (`crickame.com` / GAMEPAD.win)

> **Status:** Queued for dedicated `crickame.com` game build session (after JuiceKit + GEC v1.0 integration).
> **Demo Reference:** Curated 3-stage showcase demo live in `E:\Alamia\Alamia-JuiceUI` (`https://juicekit.gamepad.win/showcase`).
> **Original Prototype & Audio:**
> - `C:\Users\ali\Downloads\food-hunt_-ant-picnic` (8 handcrafted pixel-art stages: Watermelon, Pizza, Donut, Twin Llamas, Burger, Cupcake, Bento, Flame Cat)
> - `C:\Users\ali\Downloads\ants_go_marching_web_audio_synth_studio.html` (`AntsMarchSynth` 16-bar 6/8 A-minor Web Audio sequencer, 4 instrument packs, public domain 1863 melody)
> - `docs/games-gameplays/foodhunt-ideas.txt` (Slot-Buffer Peeling genre architecture & spin-off concepts)

## Full Game Scope (`Picnic March` on GAMEPAD.win)

1. **Pure Engine Extraction (`packages/game-engine/src/games/picnic-march/`):**
   - Separate the 3 reusable pillars: **pixel/voxel target grid** (outside-in perimeter flood fill), **harvesting swarm agents**, and **5-slot buffer + chained queue ordering**.
   - Full 8+ handcrafted stages + deterministic 365-day Daily Picnic Tour generator (`YYYY-MM-DD` seed).
2. **GEC v1.0 & Platform Integration:**
   - Adopt `arcade-meta` profile with `GamepadWinPortalAdapter` (D1 leaderboards, cloud saves, Coins & Boosters shop, `GamePadAdNetworkAdapter` revive ads).
   - Reuse **`AntsMarchSynth`** (`toybox` default, `cozy`, `brass`, `arcade`) with dynamic speed/danger-rush BPM scaling.
   - Pass **9/9 Certification Gates** (including Gate 9 Journey Runner & UTC daily-reward double-claim protection).
3. **Creator Studio Extension (Future):**
   - UGC pixel-art board maker allowing creators to draw/import 20×20–52×52 food/mosaic boards and publish community levels.

## Spin-Off Franchise Ideas (from `docs/games-gameplays/foodhunt-ideas.txt`)

- **Theme & Swarm Swaps (same engine, fresh fantasy):**
  - *Scrapyard Salvage*: Color-coded drones dismantle pixel mechs into a central smelter.
  - *Fossil Dig / Mine Rush*: Miner squads excavate rock/gem strata to uncover relics.
  - *Harbor Unload*: Tugboats/cranes unload color-coded containers onto a 5-berth pier.
  - *Honeycomb Harvest*: Bee squads gather pollen cells from flower mosaics back to a hive.
- **Mechanic Twists (new strategic sub-genres):**
  - *Conveyor / Arcade Survival*: Moving conveyor dock or regrowing mold/lava blocks.
  - *Dual-Color & Splitter Squads*: Hybrid dual-color boxes and drill/bomb boxes boring inside-out tunnels.
  - *3D Voxel Peeling*: Rotate a 3D voxel sculpture and peel outer shells layer by layer.
  - *Head-to-Head / Co-Op Race*: Shared or mirrored 40×40 boards with combo junk mystery boxes sent to opponent queues.

## Non-Negotiable Experience & Polish Invariants
1. **Strict Orthogonal Grid Pathing:** Worker ants MUST travel strictly orthogonally along grid rows/columns and outer perimeter corridors on BOTH outbound (`path`) and return (`to_hole`) trips — zero diagonal flying across the tray.
2. **Tempo-Synced Speed Without Double-Scaling:** Keep top-right speed label clean (`1x`, `2x`, `3x`, BPM in `title`/`aria-label`). Sync `1x` (96 BPM), `2x` (118 BPM), and `3x` (148 BPM) with calibrated ant walk speeds applied directly to `dt` (`115/195/320 px/s` standard, `145/235/375 px/s` dense boards) so `1x` feels relaxed and rhythmic.
3. **Soft Throttled SFX + Separate Volume Sliders:** Keep *Ants Go Marching* melody prominent (`musicVolume: 1.0`, `sfxVolume: 0.35`), throttle `playChomp` (`>= 70ms`, soft sine peak `0.09`), and never fire duplicate JuiceKit `hit`/`combo`/`dash`/`super`/`victory`/`defeat` bursts alongside `picnicAudio`.
4. **Explicit Surface Ink, Scrollable Modals & Wrapping Buttons:** Enforce dark ink (`#2b1a0e`) on cream modals/cards/toasts/wells across all 9 presets, high-contrast disabled states (no `opacity: 0.48`), `touch-action: pan-y` on `.jui-modal-sheet` + `pan-y manipulation` on nested controls, `white-space: normal` on `.jui-clay-btn`, short button copy, and `max-height: 40dvh` on share previews.
5. **High-Contrast Porcelain Tray:** Keep tray surface bright (`#FFFDF8`/`#F6EFE5` warm, `#F8FAFC`/`#EBF1F8` cool) so dark charcoal (`K`) pixel blocks remain crisply visible across all themes.
