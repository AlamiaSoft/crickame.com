# GAMEPAD Play Platform — Visual Direction SSOT (`Luminous 3D Studio OS`)

- **Status:** Authoritative Single Source of Truth (Play Platform: `play.gamepad.win`)
- **Supersedes:** Legacy CrickIQ / Option 2 flat `#0B1020` styles, older redesign skill tokens (`Space Grotesk` / `Inter`), and thick black-outlined `emblem-3d-sprite` toy cubes
- **Canonical Agent Skill Family:** [`skills/gamepad-game-designer/SKILL.md`](../../skills/gamepad-game-designer/SKILL.md)
- **Executable Implementation:** `gamepad-luminous-os-dark` & `gamepad-luminous-os-light` in [`apps/web/src/labs/skin-engine.ts`](../../apps/web/src/labs/skin-engine.ts), outline-free runtime primitives in [`apps/web/src/ui/luminous-primitives/`](../../apps/web/src/ui/luminous-primitives/index.ts), zero-network 3D SVG icons in [`apps/web/src/assets/game-icons.ts`](../../apps/web/src/assets/game-icons.ts), and mastered Web Audio + Juice in [`packages/game-engine/src/juice/`](../../packages/game-engine/src/juice/).

---

## 1. Core Architectural Distinction: Game Identity vs. Game Presentation

Every game on GAMEPAD maintains its own recognizable personality while sharing one consistent studio craft across five explicit layers:

| Layer | Responsibility | Scope |
|---|---|---|
| **1. Game Icon** | Distinctive silhouette, palette hook, and visual promise (`apps/web/src/assets/game-icons.ts`) | Unique per game |
| **2. Game-Specific Art Direction Contract** | Signature materials, board frame archetype, focal motifs, and semantic accents (`skills/gamepad-game-designer/references/art-direction-contracts.md` & `apps/web/src/ui/luminous-primitives/contracts.ts`) | Unique per game |
| **3. Shared Design System** | Outline-free studio lighting, specular bevels, depth planes, glow budgets, `--gp-*` dual-theme tokens, typography, motion, audio/haptics | Shared platform-wide |
| **4. Gameplay Renderer & Primitives** | Reusable outline-free board frames, cells, tiles, cards, and Canvas 2D shaders (`apps/web/src/ui/luminous-primitives/` alongside legacy `emblem-3d-svg.ts`) | Shared primitives, parameterized per game |
| **5. Game Shell** | Category arena archetype (Puzzle, Arcade Canvas, Card Table, Kids), universal `<gamepad-header>`, HUD, stats, controls, and result screen | Shared per category archetype |

---

## 2. Visual Identity & Outline-Free Material Grammar

GAMEPAD's Play Platform unifies hubs, social screens, and in-game stages directly with the **Luminous 3D Isometric Studio Icon Collection** (`apps/web/src/assets/game-icons.ts`):

- **Outline-Free Sculpted Glass & Prism Surfaces**: Zero thick black cartoon outlines (`0px` `#090E22` / `#000` outer strokes). Depth emerges from directional top-left specular rims, rich lower bevel shadows, fine inner luminous hairlines, recessed wells, and budgeted ambient bloom.
- **2px Luminous Gradient Board Bezel**: Primary boards and arcade viewports sit inside deep recessed wells framed by a 2px gradient rim tailored to each game's Art Direction Contract (`chamfered-sapphire`, `luminous-soft-glass`, `emerald-prism-tray`, `recessed-cosmic-viewport`, `emerald-felt-oval`, or `kids-soft-cloud`).
- **Signature Spectrum**: Electric Cyan (`#2BE4FF` / `#7CEEFF`) → Royal Cobalt (`#1D6EFF` / `#4F86F7`) → Cosmic Violet (`#B24BF3` / `#E88CFF`) → Solar Amber (`#FFB81C` / `#FFE074`), plus Emerald Resonance (`#34D399` / `#22E58B`) and Crimson-Rose Alert (`#F43F5E`), anchored by the signature **White Teardrop Brand Pin** (`#FFFFFF`).
- **Authoritative Isometric 3D & Anti-Clone Matrix**: See [`skills/gamepad-game-designer/references/cosmic-isometric-3d-system.md`](../../skills/gamepad-game-designer/references/cosmic-isometric-3d-system.md) (Gold Standard: [`gridlock_final_verified_isometric_puzzle.html`](../../docs/Latest-Design-System-Working/games/gridlock_final_verified_isometric_puzzle.html)), reusing `drawIsometricCube`, `drawExtruded25DTile`, `drawBrandPinEmblem`, and `drawAdditiveFlameComet` from `apps/web/src/ui/luminous-primitives/canvas.ts` plus the 4-track `SynthPlaylistEngine` in `@crickiq/game-engine`.
- **Typography (2+1 System)**: `Bricolage Grotesque` (Display, 600–800) · `Plus Jakarta Sans` (Body & UI, 400–700) · `DM Mono` (`tabular-nums` for counters, timers, scores, and quiet unboxed metadata).

---

## 3. Canonical Semantic Tokens (`--gp-*`) & Dual-Theme Parity

| Token | Cosmic Sapphire (Dark Flagship) | Daylight Paper (Light Mode) | Role |
|---|---|---|---|
| `--gp-bg` | `#070B1E` | `#F4F2EC` | Page canvas ground |
| `--gp-surface` | `#101733` | `#FFFFFF` | Primary glass/elevated cards & arena panels |
| `--gp-surface-2` | `#18224A` | `#ECE9E0` | Recessed tracks & secondary controls |
| `--gp-border` | `#28376B` | `#D5CFC0` | Crisp 1–2px structural borders |
| `--gp-text` | `#F8FAFF` | `#14161F` | Primary ink (`>= 4.5:1`) |
| `--gp-muted` | `#9FB0D9` | `#575E73` | Secondary copy & quiet metadata |
| `--gp-accent` | `#08BCEB` | `#2563EB` | Brand interactive accent |
| `--gp-accent-lip` | `#0E7490` | `#1E40AF` | Tactile 3D button lower lip (accent) |
| `--gp-gold` | `#FFC21C` | `#F5B51C` | Active reveal, rewards, stars, checkpoints |
| `--gp-gold-lip` | `#B87800` | `#B4690E` | Tactile 3D button lower lip (gold CTA) |
| `--accent-cards` | `#FF4D5A` | `#E13B4B` | Cards category & danger/ruby tiles |
| `--accent-puzzles` | `#4C8DFF` | `#2563EB` | Puzzles category & cobalt highlights |
| `--accent-arcade` | `#08BCEB` | `#0891B2` | Arcade category & neon cyan accents |
| `--accent-words` | `#A855F7` | `#7C3AED` | Words category & violet highlights |
| `--accent-kids` | `#FF9417` | `#EA580C` | Kids accent & warm amber highlights |
| `--accent-mint` | `#22E58B` | `#16A34A` | Locked/matched/solved resonance |

- **Arcade Viewport Parity**: In Daylight Paper Light Mode, surrounding headers, buttons, and glass overlays adapt to warm light surfaces while real-time space/neon `<canvas>` viewports may stay recessed deep-cosmic dark framed by a 2px luminous rim.

---

## 4. Arena Archetypes, Hard Platform Boundaries & Skin-Engine Coexistence

1. **Four Canonical Arena Shells**:
   - **Daily & Grid Puzzle Arena** (`/puzzles/*`): Compact icon-paired title lockup, segmented difficulty track, single dominant above-the-fold board, translucent glass HUD, and Luminous Result Card.
   - **Full-Viewport Arcade Canvas Arena** (`/arcade/*`, `/cosmic-dash`): Locked `100dvh`, `touch-action: none` `<canvas>`, slim floating HUD (`<= 15%` mobile height), retina DPR scaling (`<= 2`), and glass overlays.
   - **Landscape Card & Tabletop Arena** (`/cards/*`, `/board/*`): Safe-area landscape felt/tabletop layout, no-scroll fanned hand with legal-play lift, and pure decoupled rules engine.
   - **Kids Safe Play Arena** (`/kids/*`, `/piano`, `/bubbles`, `/learn`): COPPA-safe isolated mode (`isolateKids: true`), `>= 48px–72px` targets, zero ads/chat/punishing timers, and parent PIN/math gate.
2. **Marketing Site Boundary**: `/landing`, `/privacy`, `/terms`, and apex `gamepad.win` are never modified by Play Platform runtime skins.
3. **Primitives & Skin-Engine Coexistence**:
   - All bespoke outline-free stages, tiles, cards, canvases, and segmented controls carry `data-luminous-stage="true"` so `apps/web/src/labs/skin-engine.ts` preserves their surfaces without injecting legacy black-outlined `emblem-3d-sprite` rules.
   - Reusable outline-free DOM/CSS and Canvas 2D primitives live in `apps/web/src/ui/luminous-primitives/` alongside legacy `apps/web/src/labs/emblem-3d-svg.ts`.

---

## 5. Ear-Safe Mobile Audio & Game-Feel Contract

### 5.1 Ear-Safe Mobile Mastering Bus (`SoundEngine v2` & `KidsMusicEngine`)
Mobile phone speakers physically drop low pure sine waves and amplify harsh `6–10 kHz` peaks. Every procedural Web Audio engine MUST route through the shared mastering chain:
1. **High-Pass Filter (`80 Hz`)** — removes sub-bass mud wasting mobile speaker headroom.
2. **Warm Presence Shelf (`1.8 kHz`, `+3 dB`, `Q=0.9`)** — projects crisp marimba/crystal clarity clearly on small phone speakers.
3. **Ear-Care Low-Pass Filter (`4.5 kHz`)** — smooths shrill frequencies so sounds stay warm and gentle for both kids and adults.
4. **Soft-Knee `DynamicsCompressorNode` (`-14 dB` threshold, `18 dB` knee, `4:1` ratio)** + **User Master Volume Gain (`0–100%`, default `85%`)** — lifts perceived mobile volume by `+8–10 dB` while preventing clipping or startling spikes.

### 5.2 Procedural BGM Headroom (`PlatformBgmEngine` & `worldAudioEngine`)
- Ambient BGM is **opt-in** via the `<gamepad-header>` Audio Mixer popover (persisted in `localStorage`) and pauses automatically when the tab is hidden (`visibilitychange`).
- BGM bass/pads stay warm below `260 Hz` and low-passed so mid/high SFX always cut cleanly through the mix (with automatic SFX ducking in `worldAudioEngine`).

### 5.3 Required Juice & Motion Verbs (`JuiceDirector`)
Every game MUST wire audio + visual feedback for its core verbs (while strictly honoring `prefers-reduced-motion`):
- **Tap / Select:** `playUiTap()` / `playStep()` + spring `pop(el)`
- **Valid Move / Match / Merge:** `playMatch()` / `playTileMerge(tier)` + `ParticleEngine.createSparks()` + floating `callout(x, y, '+pts')`
- **Invalid Move / Hazard:** `playMismatch()` / `playExplosion()` + trauma-decayed `shake(boardEl, trauma)`
- **Board Open:** `staggerEnter(boardEl, cellSelector)` (`20–25ms` wave)
- **Victory:** `celebrate(boardEl)` (confetti + gold stars + multi-voice `playVictory()` fanfare)

---

## 6. Verification & QA Standard

- Every new or upgraded game must pass the 12-Gate Checklist and Icon-to-Gameplay Parity Audit in [`skills/gamepad-game-designer/references/qa-and-visual-verification.md`](../../skills/gamepad-game-designer/references/qa-and-visual-verification.md), backed by automated Vitest token/contract checks ([`apps/web/tests/luminous-design-contracts.test.ts`](../../apps/web/tests/luminous-design-contracts.test.ts)) and the live side-by-side **Icon vs. Stage Audit** harness in `/labs`.
