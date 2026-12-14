# Game-Specific Art Direction Contracts

Reference module for [`skills/gamepad-game-designer/SKILL.md`](../SKILL.md). Operationalizes **Layer 2 (Game-Specific Art Direction)** so every game retains its unmistakable identity while inheriting Layer 3's shared Luminous 3D studio quality.

---

## 1. Contract Schema (Required for Every New or Upgraded Game)

Every game MUST declare these 6 fields before implementation begins:

```yaml
gameId: <slug>                          # Matches packages/game-engine/src/catalog.ts
iconId: <GameIconId>                    # Matches apps/web/src/assets/game-icons.ts
archetype: puzzle | arcade | card | kids
renderer: dom-css | canvas-2d | hybrid
boardFrame:
  archetype: chamfered-sapphire | luminous-soft-glass | emerald-prism-tray | recessed-cosmic-viewport | emerald-felt-oval | kids-soft-cloud
  rimGradient: "<2px luminous gradient stops>"
  lightModeViewport: "adapts-to-paper | stays-recessed-cosmic"
materials:
  idle: "<material role + signature tint>"
  active: "<material role + highlight cue>"
  locked: "<material role + completion cue>"
  alert: "<rose rim + motion cue>"
signatureMotif: "<outline-free vector motif carried directly from the 3D icon>"
choreography:
  onMove: "<sculpted step pop + energy conduit / card flip / movement cue>"
  onCheckpointOrMatch: "<molten-gold ignition + 4-point star flare burst + lock shimmer>"
  onInvalid: "<220ms horizontal recoil + rose rim flare + non-hue text reason>"
  onWin: "<staggered emerald-gold crystal wave + kinetic ribbon + star-flare celebration>"
  onLose: "<calm amber-rose pulse + soft board dim + immediate undo/retry cue>"
iconToStageParityAssertions:
  - "<Assertion 1: Frame & silhouette match>"
  - "<Assertion 2: Sculpted 2.5D material & glow match>"
  - "<Assertion 3: Motifs, motion choreography & non-hue state readability match>"
```

---

## 2. Flagship Game Art Direction Contracts

### 1. Daily Flip (`daily-flip`) — *Reference Implementation*
- **Icon**: `daily-flip` (Mid-flip holographic sapphire & molten-gold tiles with cyan-violet-gold arc)
- **Archetype / Renderer**: `puzzle` · `dom-css` (`data-luminous-stage="true"`)
- **Board Frame**: `luminous-soft-glass` · Rim `linear-gradient(125deg, #22F2FF 0%, #4F8DFF 38%, #A855F7 68%, #FFC83D 100%)` · Light mode adapts to frosted slate paper well
- **Materials**:
  - *Idle (Face-Down)*: Sapphire-violet beveled foil (`#38BDF8 → #2D64F0 → #5B21B6`) with faceted cyan diamond crest (zero duplicate SVG IDs)
  - *Active (Flipped)*: Molten-gold holographic glass (`#FFF7B2 → #FFC83D → #EA580C`) with crisp high-contrast emblem
  - *Locked (Matched)*: Emerald-teal crystal (`#34D399 → #0D9488 → #065F46`) with compositor shimmer sweep
  - *Alert (Mismatch)*: Rose rim flare (`#FB7185`) + brief horizontal wobble (`<= 350ms`)
- **Icon-to-Stage Parity Assertions**:
  1. Card backs echo the icon's beveled sapphire foil & diamond facet geometry without black comic outlines.
  2. Active reveals flip in 3D (`rotateY`) into the exact molten-gold luminous gradient seen on the icon's foreground card.
  3. Board sits inside a thin 2px cyan→violet→gold bezel with clean unboxed metadata and vector star ratings.

### 2. Prism Pulse (`prism-pulse`) — *Reference Implementation*
- **Icon**: `prism-pulse` (3×3 isometric sapphire/emerald crystal cluster with glowing central molten-gold prism)
- **Archetype / Renderer**: `puzzle` · `dom-css` (`data-luminous-stage="true"`)
- **Board Frame**: `luminous-soft-glass` · Rim `linear-gradient(125deg, #22F2FF 0%, #4F8DFF 36%, #A855F7 68%, #FFC83D 100%)` · Light mode adapts to frosted slate well
- **Materials**:
  - *Idle (Dormant)*: Deep sapphire-indigo beveled glass with translucent faceted diamond
  - *Preview (Hover/Focus Cross)*: Cyan inner catch-light ring on the targeted orthogonal `+` cross
  - *Active (Energized)*: Molten-gold holographic glass with 8-point starburst crystal
  - *Locked (Full Resonance)*: Staggered diagonal emerald-teal crystal shimmer sweep across the whole grid
- **Icon-to-Stage Parity Assertions**:
  1. Dormant, energized, and resonant prisms mirror the icon's exact sapphire, molten-gold, and emerald-teal triad.
  2. Every prism uses outline-free faceted SVG polygons with zero duplicate gradient IDs.
  3. Hover/focus cascade preview makes orthogonal toggles readable without cluttering the board with text labels.

### 3. GridLock (`gridlock`) — *Reference 2.5D & Choreography Pilot*
- **Icon**: `gridlock` (Luminous isometric sapphire/cobalt path cubes with hovering locking cyan cube, glowing vertical light beam, golden checkpoints, and cyan→violet→gold energy ribbon)
- **Archetype / Renderer**: `puzzle` · `dom-css + svg-conduit + canvas-fx` (`data-luminous-stage="true"`)
- **Board Frame**: `chamfered-sapphire` · Rim `linear-gradient(125deg, #22F2FF 0%, #4F8DFF 50%, #A855F7 82%, #FFC83D 100%)` · Subtle cyan blueprint grid hairlines · Light mode adapts to clean frosted sapphire-slate tray
- **Materials (Sculpted 2.5D)**:
  - *Idle (Unvisited Cell)*: Recessed sapphire glass well with inner depth shadow and subtle catch-light
  - *Active (Traced Path & Head)*: Extruded 2.5D cyan-cobalt prisms linked by a 3-pass glowing SVG energy conduit (`bloom + core + white filament`), terminating in a hovering active head tile crowned with a volumetric cyan lock-in beam and keyhole crest
  - *Checkpoints (Numbered Anchors)*: Sculpted molten-gold 2.5D beveled prisms with bold tabular numerals that burst with 4-point star flares when reached in order and lock into shimmering emerald-teal crystal
  - *Walls / Barriers*: Sculpted smoked-obsidian chamfered blocks with subtle violet top specular catch-light (never flat black bars)
- **Choreography**:
  - *onMove*: `160ms` `.gp-anim-step-lock` pop + continuous SVG energy conduit draw-in + ascending harmonic glass pluck
  - *onCheckpointOrMatch*: `.gp-anim-checkpoint-ignite` + Canvas 4-point star-flare burst + emerald crystal shimmer lock
  - *onInvalid*: `220ms` `.gp-anim-recoil` horizontal shake + rose rim flash + inline non-hue reason (`"Wall blocked"`, `"Visit checkpoint N first"`)
  - *onWin*: Staggered diagonal emerald-gold crystal resonance wave + sweeping cyan→violet→gold kinetic ribbon + `<60` particle star-flare celebration + 3-star Luminous Victory card
  - *onLose (Dead-End)*: Calm amber-rose ring pulse on the trapped head cell (`.gp-anim-stall-pulse`) + soft board dim + instant Undo / Reset affordances
- **Icon-to-Stage Parity Assertions**:
  1. Path segments visually read as one luminous 3-pass energy conduit gliding over recessed sapphire wells, with a hovering lock-in beam on the active head echoing the GridLock 3D icon.
  2. Numbered checkpoints feel like extruded 2.5D molten-gold glass prisms that ignite with 4-point star flares upon sequential capture.
  3. Zero thick black outlines exist on cells, walls, checkpoints, or the chamfered board bezel in either Dark or Daylight Paper mode.

### 4. Merge Rush (`merge-rush`) & Target Six (`target-six`)
- **Icon**: `merge-rush` (Fusing 3D emerald/cyan/gold energy cubes) · `target-six` (Orbital bullseye prism)
- **Archetype / Renderer**: `puzzle` · `dom-css` (`data-luminous-stage="true"`)
- **Board Frame**: `emerald-prism-tray` · Rim `linear-gradient(125deg, #34D399 0%, #22D3EE 52%, #FFC83D 100%)`
- **Materials**:
  - *Empty Slot*: Recessed cosmic well with `inset 0 3px 10px rgba(0,0,0,0.55)`
  - *Value Progression Tiers*: Smoothly step across the Luminous spectrum as values ascend (Sapphire → Cyan → Emerald → Violet → Molten Gold → White-Gold Supernova), each outline-free with top specular lip and bold `DM Mono` tabular numerals.
- **Icon-to-Stage Parity Assertions**:
  1. Merging tiles emit a brief luminous bloom pulse (`<= 200ms`) echoing the icon's fusing energy spark.
  2. High-value target tiles glow in radiant molten gold with crisp dark-espresso ink contrast (`>= 4.5:1`).
  3. Grid cells never overlap or clip numerals at 4-digit values on 360px mobile screens.

### 5. Circuit Run (`circuit-run`)
- **Icon**: `circuit-run` (Neon blueprint grid with molten-gold bolt & cyan circuit traces)
- **Archetype / Renderer**: `puzzle` · `dom-css` (`data-luminous-stage="true"`)
- **Board Frame**: `chamfered-sapphire` · Rim `linear-gradient(125deg, #22F2FF 0%, #0EA5E9 50%, #FFC83D 100%)`
- **Materials**:
  - *Dormant Trace*: Recessed slate-blueprint cell with subtle cyan grid hairlines
  - *Energized Circuit*: Multi-pass electric cyan conduit (`#22F2FF`) with glowing white core filament
  - *Powered Nodes*: Molten-gold hexagonal/numbered terminals turning emerald on full circuit closure
- **Icon-to-Stage Parity Assertions**:
  1. Active power paths visually echo the icon's bright cyan-and-gold energy traces.
  2. Insulated barrier walls read as metallic chamfered bevels with clear silhouette contrast in both themes.
  3. Circuit completion triggers a pulse wave traveling sequentially from node 1 to the final terminal.

### 6. BrickIt (`brickit`) & Cosmic Dash (`cosmic-dash`) — *Arcade Canvas Archetype*
- **Icon**: `brickit` (Sculpted neon bricks, glowing paddle & plasma orb) · `cosmic-dash` (Sleek cyan/gold interceptor & orbital energy arc)
- **Archetype / Renderer**: `arcade` · `canvas-2d` (inside a `data-luminous-stage="true"` viewport container)
- **Board Frame**: `recessed-cosmic-viewport` · Rim `linear-gradient(125deg, #38F2FF 0%, #A855F7 55%, #FFC83D 100%)` · `lightModeViewport: stays-recessed-cosmic` (outer shell & overlays adapt to Daylight Paper; live canvas stays deep cosmic `#060B22`)
- **Materials (Canvas 2D)**:
  - *Standard Bricks / Obstacles*: `drawLuminousBlock` outline-free beveled glass bricks (Cyan, Violet, Emerald) with upper diagonal gloss and `1px` light rim
  - *Armored / Bonus Pieces*: Molten-gold metallic glass (`#FFF7B2 → #FFC83D → #EA580C`) with crisp inner fracture highlight on hit
  - *Hero Entities (Paddle, Ship, Ball, Lasers)*: `drawLuminousOrb` / `drawLuminousBeam` with controlled glow (`shadowBlur <= 14`) and sparkling particle trails
- **Icon-to-Stage Parity Assertions**:
  1. Bricks, paddles, ships, and orbs share the exact beveled luminous lighting and specular highlights of their 3D studio icons (zero flat neon wireframes or black outlines).
  2. Top HUD stays slim (`<= 15%` mobile height) with unboxed `DM Mono` tabular numerals and clean icon buttons.
  3. Retina DPR scaling (`<= 2`) keeps diagonals and orbs razor-sharp on high-DPI phones and desktops.

### 7. Bhaabi & Rung (`bhaabi`, `rung`) — *Card Table Archetype*
- **Icon**: `bhaabi` / `rung` (Fanned glossy cards with luminous gold/crimson trims)
- **Archetype / Renderer**: `card` · `dom-css` (`data-luminous-stage="true"`)
- **Board Frame**: `emerald-felt-oval` · Recessed jewel-emerald felt (`#0B3B2E → #07261E`) with brushed molten-gold hairline rail
- **Materials**:
  - *Playable Card*: Crisp ivory-white `#F8FAFF` face with high-contrast suit symbols (`#C81E2B` / `#14161F`), `14px` lift + molten-gold outer glow on legal turns
  - *Unplayable Card*: Grounded at `55%` opacity with zero lift + clear 1-line reason if tapped (`"Follow ♥"`)
  - *Card Back*: Luminous sapphire geometric prism weave matching Daily Flip's foil sheen
- **Icon-to-Stage Parity Assertions**:
  1. Fanned hand cards match the sleek beveled corners and luminous gold highlight cues of the card table icons.
  2. Active seat turn timer uses a glowing molten-gold ring paired with explicit `"Your Turn"` / player name text (never hue-only).
  3. Landscape layout preserves `24px` notch safe-area margins (`env(safe-area-inset-*)`) without horizontal scrolling.

### 8. Kids Zone (`kids-zone`, `piano-safari`, `melody-bubbles`, `number-steps`)
- **Icon**: `kids-zone` / `piano-safari` / `melody-bubbles`
- **Archetype / Renderer**: `kids` · `dom-css` or `canvas-2d` (`isolateKids: true`)
- **Board Frame**: `kids-soft-cloud` · Always-bright warm cloud-soft daylight playground (`linear-gradient(180deg, #FFFBF2 0%, #F0F9FF 100%)`) framed by a joyful sky-gold-rose gradient bezel (`#38BDF8 → #FBBF24 → #F472B6`) isolated from dark obsidian arcade skins
- **Materials**: Oversized tactile 2.5D glossy candy-glass shapes (`>= 48px–72px` targets, `20px+` radii) using soft inner light rather than harsh black outlines, gentle celebration star-flares, and audio/icon prompts.
- **Icon-to-Stage Parity Assertions**:
  1. Warm bright daylight palette and bold friendly silhouettes mirror the Kids Zone 3D icons with zero adult HUD clutter or harsh dark neon.
  2. Zero ads, chat, external links, or punishing countdown timers appear anywhere inside the arena.
  3. Exit and settings remain protected behind the Parent PIN / adult math gate.
