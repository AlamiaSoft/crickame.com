# Motion, Tactile Feedback & Win/Loss Choreography Specification

Reference module for [`skills/gamepad-game-designer/SKILL.md`](../SKILL.md). Eliminates static, "dead-tile" boards by defining mandatory **compositor-only motion recipes, energy travel cues, 3D card-flip choreography, invalid-action recoil, and win/loss celebrations** directly mapped to `luminous-primitives`.

---

## 1. Core Choreography Principles

1. **Icon Energy Must Live on the Stage**: Every GAMEPAD 3D studio icon depicts motion—a locking cube dropping through a light beam (GridLock), holographic cards rotating through an energy vortex (Daily Flip), tiles fusing along a comet wave (Merge Rush). Live gameplay MUST translate that frozen motion into real-time visual feedback.
2. **Every Player Action Needs a 3-Channel Response**: Pair **Motion** (`transform` / `opacity` / `filter`), **Material Shift** (specular flash, rim glow, or state swap), and **Audio/Haptic Cue** (`adultSound` / `kidsSound` + gentle `navigator.vibrate`)—plus non-hue text/icon meaning for errors and states.
3. **Snappy Input Budgets**:
   - Routine micro-feedback (hover, press, cell step, undo): `120ms–200ms` using `cubic-bezier(0.22, 1, 0.36, 1)`.
   - Transformative gestures (3D card flip, checkpoint ignition, tile merge): `240ms–360ms`.
   - Never block player input for `> 300ms`.
   - At most **3 simultaneous idle loops** per screen (amplitude `<= 6px` or `<= 8%` scale).
4. **Compositor & 60fps Discipline**:
   - Animate ONLY `transform`, `opacity`, and subtle `filter` in CSS. Never animate `top`, `left`, `width`, or `height`.
   - Render burst particles (4-point star flares, energy ribbons, victory confetti) on a single `<canvas>` overlay (`LuminousParticleSystem`) capped at `< 60` particles and `1.5s` duration—never spawn dozens of DOM particle nodes.
5. **Reduced Motion Compliance**: Every animation MUST degrade gracefully under `@media (prefers-reduced-motion: reduce)` and `[data-reduced-motion="true"]`—keeping crisp state/color/icon clarity while disabling shake, float, and particle motion.

---

## 2. Mandatory Choreography Matrix (Required in Every Game Contract)

Every entry in `GAME_ART_CONTRACTS` MUST declare its exact `choreography` cues:

| Moment | Required Visual & Motion Behavior | Shared Primitive / Class | Timing |
|---|---|---|---|
| **Cell / Piece Step (`onMove`)** | Sculpted 2.5D spring lock-in (`scale 0.92 → 1.05 → 1`), top specular flash, and directional energy conduit connecting previous → current cell | `.gp-anim-step-lock` + `renderLuminousEnergyConduitSvg` / `drawLuminousEnergyPath` | `160ms` |
| **Active Head / Focus (`onActive`)** | Subtle floating lift (`-2px`), volumetric cyan lock-in beam or molten-gold rim ring so the player never loses cursor focus | `.gp-luminous-tile.is-current` + `.gp-head-beam` | `2.4s` loop |
| **Checkpoint / Match Lock (`onCheckpointOrMatch`)** | Molten-gold ignition pulse + 4-point star flare burst (`LuminousParticleSystem.burstStarFlares`) + transition into shimmering emerald crystal | `.gp-anim-checkpoint-ignite` + `.gp-anim-emerald-shimmer` | `280ms` |
| **3D Card Flip (`onCardFlip`)** | True `perspective: 900px` `rotateY(180deg)` with extruded card thickness edge, mid-flip diagonal specular glare sweep, and emerald match lock or rose mismatch recoil | `.gp-card-3d` + `.gp-card-inner` + `.gp-card-glare` | `320ms` |
| **Invalid / Blocked Move (`onInvalid`)** | 2-cycle horizontal recoil (`±5px`), rose-crimson `#FB7185` rim flare, soft low-pitch error tone, and non-hue inline explanation (`"Wall blocked"`, `"Visit 2 first"`) | `.gp-anim-recoil` + `[data-feedback-tone="error"]` | `220ms` |
| **Hint Guidance (`onHint`)** | Pulsing cyan-gold catch-light ring + directional beacon pointing from current head to next valid solver step | `.gp-anim-hint-pulse` | `1.1s` pulse |
| **Victory Celebration (`onWin`)** | Staggered diagonal emerald-to-gold crystal wave across every cell (`--gp-stagger-index`), sweeping branded `cyan → violet → gold` kinetic ribbon, `< 60` star-flare Canvas particles, celebratory chime arpeggio, and animated 3D SVG rating stars | `.gp-anim-win-cascade` + `LuminousParticleSystem.celebrateWin()` + `renderLuminousRatingStars` | `650ms` wave + `1.5s` burst |
| **Dead-End / Loss Cue (`onLose`)** | Calm amber-rose ring pulse on the trapped piece, subtle board dim (never harsh strobe), low resolving tone, and immediate non-punitive `"Undo"` / `"Try Again"` actions | `.gp-anim-stall-pulse` + `.gp-board-stalled` | `300ms` |

---

## 3. Game-Specific Translation Examples

### GridLock (Path-Tracing Puzzle)
- **Move from Cell A → Cell B**: A 3-pass glowing SVG cyan→cobalt energy conduit (`bloom + core + white filament`) smoothly extends from A's center to B's center while B pops in 2.5D (`gp-anim-step-lock`) and inherits the hovering **volumetric cyan lock-in beam** (`.gp-head-beam`) and keyhole crest from the GridLock icon.
- **Checkpoint Reached in Order**: Fires `.gp-anim-checkpoint-ignite`, spawns 10–14 golden 4-point star flares at the cell's viewport coordinates via `LuminousParticleSystem.burstStarFlares`, and plays an ascending harmonic chime.
- **Win State**: Every visited cell cascades diagonally (`animation-delay: calc(var(--gp-stagger-index) * 32ms)`) into luminous emerald-gold crystal, a sweeping kinetic `cyan → violet → gold` ribbon arcs over the stage, and the 3-star Luminous Victory card rises into view.
- **Dead-End / Invalid Move**: Attempting to cross a smoked-obsidian barrier wall or skip a checkpoint triggers `.gp-anim-recoil` on the blocked cell with a clear 1-line reason; trapping the head with zero valid neighbors triggers `.gp-anim-stall-pulse` + immediate Undo/Reset affordances.

### Daily Flip (Memory Match — Ready-to-Use Primitive Spec)
- **Flipping Face-Down → Revealed**: `.gp-card-3d` rotates `180deg` along the Y axis (`320ms`), exposing the molten-gold glass face while `.gp-card-glare` sweeps a diagonal specular streak across the card surface.
- **Matching Pair**: Both cards fire `.gp-anim-checkpoint-ignite`, shift into emerald-teal crystal with `.gp-anim-emerald-shimmer`, and burst cyan/gold star flares.
- **Mismatch**: Brief `420ms` inspect pause, then `.gp-anim-recoil` with rose-crimson rim flare before rotating smoothly back to beveled sapphire foil.

---

## 4. Audio & Haptic Pairing

| Event | Synthesized Sound Profile | Haptic Pattern (`navigator.vibrate`) |
|---|---|---|
| Cell step / tile tap | Crisp glass marimba/sine pluck, ascending slightly with path streak | `8ms` |
| Backtrack / undo | Soft descending muted click | `6ms` |
| Checkpoint / match lock | Bright harmonic fifth chime + sparkle overtone | `[14, 24, 14]` |
| Invalid / blocked move | Short damped low wooden/sub thud (never harsh buzzer) | `[28, 20, 28]` |
| Hint pulse | Shimmering bell ping | `10ms` |
| Victory | Luminous 4-note major-9th arpeggio | `[18, 36, 18, 36, 28]` |
| Dead-end / lose | Gentle warm descending cadence | `35ms` |
