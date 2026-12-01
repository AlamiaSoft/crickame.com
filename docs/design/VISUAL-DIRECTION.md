# GAMEPAD.win — Play Platform Visual Direction, Motion & Audio SSOT

> **Status:** Canonical Single Source of Truth (Permanent Architectural Standard)  
> **Scope:** Entire Play Platform (`play.gamepad.win`: Home, Hubs, Ranks, Stats, Duels, Results, and all 15 Game Arenas)  
> **Exclusions:** Marketing site (`landing.html`, `privacy.html`, `terms.html`) remains independent; Kids Zone (`/kids`, `/piano`, `/bubbles`, `/learn`) maintains COPPA-safe visual isolation by default (`isolateKids: true`).  
> **Executable Implementation:** `gamepad-luminous-os-dark` & `gamepad-luminous-os-light` in [`apps/web/src/labs/skin-engine.ts`](../../apps/web/src/labs/skin-engine.ts), zero-network 3D SVG kits in [`apps/web/src/labs/emblem-3d-svg.ts`](../../apps/web/src/labs/emblem-3d-svg.ts) & [`apps/web/src/assets/game-icons.ts`](../../apps/web/src/assets/game-icons.ts), and mastered Web Audio + Juice in [`packages/game-engine/src/juice/`](../../packages/game-engine/src/juice/).

---

## 1. Visual World & Brand DNA

GAMEPAD's Play Platform is built on the **Luminous Arcade-Console OS** aesthetic — directly derived from our master marketing artwork (`apps/web/public/assets/marketing/Game_marketing_artwork_with_puzz_optimized.webp`, `Gaming_emblem_badges_set_optimized.webp`, and `GamePad_marketing_artwork_design_optimized (3).webp`).

### Core Visual Pillars
1. **Cosmic Sapphire Foundation (Dark Flagship) + Daylight Paper (Light Pair):** Deep midnight-sapphire grounds let luminous cyan, violet, and molten-gold interactive elements breathe without visual noise. Players can switch smoothly to warm Daylight Paper via `<gamepad-header>`.
2. **Outline-Free Luminous 3D Isometric Art:** Game icons, cover motifs, and hero art use sculpted 3-face isometric shading, razor-thin rim lighting, soft SVG `<feGaussianBlur>` neon blooms, cyan→violet→gold kinetic energy ribbons, and 4-point star flares — **never** flat generic Material icons or thick black comic/emoji sticker outlines.
3. **Zero-Network Parametric SVG Primitives:** All 15 bespoke game icons, 8 game card cover motifs, 6 9-slice board frame silhouettes, and 7 glossy 3D game cells compile dynamically to inline SVG data URIs (`0` HTTP requests, infinite Retina/4K sharpness, 100% offline PWA safe).
4. **Tactile Console Physicality:** Interactive buttons, tiles, and cards feature subtle physical bevel lips (`3–4px`), crisp press-down depth (`translateY`), spring squash-and-stretch pops, and instant audio feedback.

---

## 2. Canonical Design Tokens (Executable via `--gp-*`)

Every Play Platform page, component, and game arena MUST consume `--gp-*` CSS custom properties (never hardcode legacy `#0B1020`, `#141B33`, or CrickIQ `#c3f400` values):

| Semantic Token | Cosmic Sapphire (Dark Flagship) | Daylight Paper (Light Flagship) | Role |
|---|---|---|---|
| `--gp-bg` | `#070B1E` | `#F4F2EC` | Page canvas ground |
| `--gp-surface` | `#101733` | `#FFFFFF` | Primary cards, arena panels, modals |
| `--gp-surface-2` | `#18224A` | `#ECE9E0` | Recessed controls, secondary chips, HUD pills |
| `--gp-border` | `#28376B` | `#D5CFC0` | Crisp 1–2px structural boundaries |
| `--gp-text` | `#F8FAFF` | `#14161F` | Primary headline & body ink |
| `--gp-muted` | `#9FB0D9` | `#575E73` | Metadata, hints, captions (WCAG AA ≥ 4.5:1) |
| `--gp-accent` | `#08BCEB` | `#2563EB` | Primary interactive highlight, active states |
| `--gp-accent-lip` | `#0E7490` | `#1E40AF` | Tactile 3D button lower lip (accent) |
| `--gp-gold` | `#FFC21C` | `#F5B51C` | Primary Play CTAs, streaks, checkpoints, trophies |
| `--gp-gold-lip` | `#B87800` | `#B4690E` | Tactile 3D button lower lip (gold CTA) |
| `--accent-cards` | `#FF4D5A` | `#E13B4B` | Cards category & danger/ruby tiles |
| `--accent-puzzles` | `#4C8DFF` | `#2563EB` | Puzzles category & cobalt highlights |
| `--accent-arcade` | `#08BCEB` | `#0891B2` | Arcade category & neon cyan accents |
| `--accent-words` | `#A855F7` | `#7C3AED` | Words category & violet highlights |
| `--accent-kids` | `#FF9417` | `#EA580C` | Kids accent & warm amber highlights |
| `--accent-mint` | `#22E58B` | `#16A34A` | Success, solved states, emerald tiles |

Signature brand accent gradient (reserved for hero borders, headline highlights, and active progress bars — never flooded across every card):
```css
background: linear-gradient(110deg, #08BCEB 0%, #4C8DFF 48%, #7928E8 100%);
```

---

## 3. Typography & Layout Standards

| Role | Font Family | Weight | Usage |
|---|---|---|---|
| **Display & Headings** | `Bricolage Grotesque` | `700–800` | Hero titles, game titles, CTAs, modal banners |
| **Body & UI Copy** | `Plus Jakarta Sans` | `400–600` | Rules, descriptions, chips, navigation |
| **Numeric / HUD Data** | `DM Mono` | `600–700` | Timers, scores, streaks, rank numbers |

- **Bottom Navigation Default:** Full-width **Docked Bar** (`navStyle: 'docked'`) with **Neon Glow** active tab highlight (`navActiveStyle: 'glow'`).

- **Touch Targets:** Minimum `44 × 44px` on all interactive buttons, grid cells, and nav items (`48px` in Kids Zone).
- **Universal Shell:** Every Play Platform hub (`index`, `puzzles`, `cards`, `arcade`, `ranks`, `stats`, `duels`, `games`, `results`) mounts `<gamepad-header variant="hub">` and `<gamepad-bottom-nav>`. Every game arena mounts `<gamepad-header variant="arena">` or a token-aligned compact arena bar synced to global Theme, SFX, BGM, and Volume state.
- **No Nested Card Clutter:** Maximum one card surface level; use clean hairlines or `--gp-surface-2` recessed pockets inside a card instead of nested bordered boxes.

---

## 4. In-Game 3D Art Standards

### 4.1 Parametric 9-Slice Board Frames (`boardFrameStyle: 'varied'`)
Boards must NEVER look like bare flat HTML tables. By default (`varied`), each game receives a signature 9-slice parametric SVG frame auto-tinted to the active skin:
- **GridLock & Default Puzzles:** `chamfered-sapphire` (Octagonal arcade bezel + prismatic corners)
- **Merge Rush:** `tabletop-brass` (Double-molded felt tray + brass corner caps)
- **Circuit Run & Minefield:** `notched-cyber` (Stepped blueprint chassis + glowing L-brackets)
- **Daily Flip:** `soft-pillow` (Tactile clay cushion rim + corner specular arcs)
- **Word Ladder:** `riveted-console` (Handheld console shell + metallic corner rivets)
- **Courtyard Craft:** `carved-botanical` (Mitered craft joinery + botanical corner inlays)

### 4.2 Game Card Covers & 15 Luminous 3D Studio Icons
- Game cards NEVER use repetitive corner circles (`cardMotifStyle: 'varied-3d'` assigns 8 unique 3D SVG cover motifs by game family).
- Game cards NEVER default to flat monochrome Material Symbols (`gameIconStyle: 'studio-3d-svg'` maps all 15 games to bespoke Luminous 3D SVG icons in `apps/web/src/assets/game-icons.ts`).
- Every new game MUST add its bespoke Luminous 3D SVG icon (`128×128` viewBox, zero thick black comic outlines, soft SVG bloom, subtle dark-indigo contrast halo) to `apps/web/src/assets/game-icons.ts`.

---

## 5. Ear-Safe Mobile Audio & Game-Feel Contract

### 5.1 Ear-Safe Mobile Mastering Bus (`SoundEngine v2` & `KidsMusicEngine`)
Mobile phone speakers physically drop low pure sine waves and amplify harsh `6–10 kHz` peaks. Every procedural Web Audio engine MUST route through the shared mastering chain:
1. **High-Pass Filter (`80 Hz`)** — removes sub-bass mud wasting mobile speaker headroom.
2. **Warm Presence Shelf (`1.8 kHz`, `+3 dB`, `Q=0.9`)** — projects crisp marimba/crystal clarity clearly on small phone speakers.
3. **Ear-Care Low-Pass Filter (`4.5 kHz`)** — smooths shrill frequencies so sounds stay warm and gentle for both kids and adults.
4. **Soft-Knee `DynamicsCompressorNode` (`-14 dB` threshold, `18 dB` knee, `4:1` ratio)** + **User Master Volume Gain (`0–100%`, default `85%`)** — lifts perceived mobile volume by `+8–10 dB` while preventing clipping or startling spikes.

### 5.2 Procedural BGM Headroom (`PlatformBgmEngine`)
Following `agy-game-studio/skills/procedural-music`:
- Ambient BGM is **opt-in** via the `<gamepad-header>` Audio Mixer popover (persisted in `localStorage`) and pauses automatically when the tab is hidden (`visibilitychange`).
- BGM bass/pads stay warm below `260 Hz` and low-passed so mid/high SFX always cut cleanly through the mix.

### 5.3 Required Juice & Motion Verbs (`JuiceDirector`)
Every game MUST wire audio + visual feedback for its core verbs (while strictly honoring `prefers-reduced-motion`):
- **Tap / Select:** `playUiTap()` / `playStep()` + spring `pop(el)`
- **Valid Move / Match / Merge:** `playMatch()` / `playTileMerge(tier)` + `ParticleEngine.createSparks()` + floating `callout(x, y, '+pts')`
- **Invalid Move / Hazard:** `playMismatch()` / `playExplosion()` + trauma-decayed `shake(boardEl, trauma)`
- **Board Open:** `staggerEnter(boardEl, cellSelector)` (`20–25ms` wave)
- **Victory:** `celebrate(boardEl)` (confetti + gold stars + multi-voice `playVictory()` fanfare)
