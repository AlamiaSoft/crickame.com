# Domain Archetypes: Daily Puzzles, Arcade Loops, Card Tables & Kids Safe Play

Reference module for [`skills/gamepad-game-designer/SKILL.md`](../SKILL.md). Consolidates and harmonizes the platform's proven gameplay engineering rules across all four game categories onto the unified `--gp-*` Luminous 3D system (retiring conflicting legacy tokens from older design drafts).

---

## 1. Daily Puzzle Engine Rules (Puzzles & Logic Arenas)

### Determinism & Guaranteed Solvability
- **Daily Seed**: Derive deterministically from UTC date (`YYYYMMDD`) hashed with `gameId`. Same board worldwide; resets at `00:00 UTC`.
- **Seeded PRNG**: Use `mulberry32` (or equivalent deterministic PRNG). **`Math.random()` is banned** inside daily puzzle generators.
- **Generate, Then Prove**: Always construct puzzles backwards from a solved state or validate with an exact solver before exposing to players. Record the optimal par / reference solution so **Hint** always points to a valid next step even after off-path moves.

### Layout, Progression & Persistence
- **Time to First Move `< 5s`**: Open directly onto the playable board — no blocking tutorial walls. Offer a dismissible 1-line first-run hint if needed.
- **Responsive Viewport Budget**: Size the primary board via `min(100%, 480px, calc(100dvh - 245px))` (or grid-ratio aware equivalents) so `3×3` through `6×6` boards fit above the fold on desktop and keep `>= 44×44px` touch targets on 360px phones.
- **Local Progress & Streaks**: Persist streaks and mid-puzzle progress locally (and report daily completions to the platform session API when online). Completed dailies show the Luminous Result Card with vector SVG stars, spoiler-free share summary (using canonical `https://play.gamepad.win/puzzles/<slug>`), and a one-tap Practice / Next Puzzle replay CTA.

---

## 2. Full-Viewport Real-Time Arcade Arena Rules (Canvas 2D)

### Viewport & Input Architecture
- **Locked Stage**: Use `100dvh`, `overflow: hidden`, `touch-action: none`, `user-select: none` so rapid swipes and taps never scroll or zoom the mobile browser.
- **Slim Floating HUD (`<= 15%` Mobile Height)**: One compact translucent top bar displaying Back button, Game Icon + Title, unboxed `DM Mono` `tabular-nums` telemetry (Score · Level/Wave · Lives/Shield), Mute, and Pause. Never wrap every stat in bulky pill bubbles.
- **Glass Overlays**: Start Menu, Pause, and Game-Over screens render as crisp centered glass overlays over the paused/ambient canvas with 1 clear primary CTA (`Play` / `Resume` / `Play Again`) and secondary actions (`Back to Arcade`, `Share Score`).

### Game Loop, Physics & Controls
- **Fixed / Clamped Timestep**: Clamp frame delta (`const dt = Math.min((now - last) / 1000, 0.05)`) so switching browser tabs never teleports entities through walls.
- **Dual Input Parity**: Support both pointer/touch direct drag (or generous thumb zones `>= 56px` on mobile) AND desktop keyboard (`Arrow*` / `WASD`, `Space` action, `P` / `Escape` pause, `R` quick restart).
- **Clean Lifecycle**: Every restart cleanly cancels previous `requestAnimationFrame` handles, clears active timers/intervals, resets score/particles/combo, and never leaks listeners.
- **Dual-Theme Canvas Framing**: In Daylight Paper Light Mode, outer header, buttons, and modal overlays adopt Daylight Paper tokens while the inner `<canvas>` arena stays a recessed cosmic dark stage bordered by a 2px luminous gradient rim.

---

## 3. Card Table & Tabletop Arena Rules (Bhaabi, Rung, Carrom, Ludo)

### Landscape Seating & Safe Areas
- **Landscape-First for 3+ Players**: Center the sculpted emerald felt oval or wooden tabletop inside the viewport with `24px` horizontal safe-area clearance (`env(safe-area-inset-*)`) for device notches. Show a friendly `"Rotate your device"` prompt in narrow portrait when required.
- **Clear Seat Zones**: Clockwise seats (Left, Top, Right) display compact avatar, player name, and tabular card count. The active seat displays a glowing molten-gold countdown ring paired with an explicit text cue (`"Your Turn"` / `"Thinking..."`).

### Hand Ergonomics & Pure Rules Separation
- **No-Scroll Fanned Hand**: Overlap cards dynamically so up to 13+ cards stay visible without horizontal scrollbars. Sort by suit then rank, alternating dark and crimson suits for instant scanability.
- **Clear Legal Play Affordance**: Legal cards lift `14px` with a luminous molten-gold rim; illegal cards stay grounded at `55%` opacity and shake gently with a 1-line reason (`"Follow ♥"`) if tapped. Require tap-to-select + tap-to-play (or drag up, or a `600ms` undo window) to prevent accidental mis-plays.
- **Pure Rules Module**: Keep `legalMoves`, `resolveTrick`, `nextLeader`, and `isRoundOver` in pure unit-testable TypeScript modules decoupled from DOM/canvas rendering.
- **Play Credits Only**: Zero real-money wagering, cash stakes, or purchasable gambling chips.

---

## 4. Kids Safe Play Rules (Ages 4–12, COPPA-Safe Isolation)

- **Mode Isolation**: Kids Zone is an isolated mode (`isolateKids: true`) with zero links back to adult leaderboards, social duels, chat, ads, external URLs, or purchases.
- **Warm Accessible Ergonomics**: Always-bright warm cloud-soft daylight backdrop (`#FFFBF2 → #F0F9FF`, `kids-soft-cloud`), joyful sky-gold-rose bezel highlights (`#38BDF8 → #FBBF24 → #F472B6`), `>= 15px` body type, `>= 48px` buttons (`>= 72px` interactive targets for ages 4–6), and outline-free friendly 2.5D geometric artwork.
- **Encouraging, Zero-Stress Gameplay**: Never punish kids with losing countdown timers or harsh `"Wrong"` flashes; use calm encouraging prompts (`"Try another!"`), gentle star-flare bursts, spoken audio/icon cues for early readers, and sticker/badge rewards.
- **Parent Gate**: Protect exit, settings, and progress resets behind a 4-digit Parent PIN or adult-level math gate (3 wrong tries trigger a 60s cooldown).
