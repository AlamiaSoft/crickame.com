# Standardized Dual-Orientation Game HUD Specification (v2)

**Status:** Canonical Platform Reference (Web & Google Play Store)  
**Reusable Components:** `apps/web/src/components/hud/StandardGameHud.tsx` (React), `apps/web/src/components/hud/dom-standard-hud.ts` (Standalone DOM/Canvas), and `apps/getaway/src/components/hud/StandardGameHud.tsx` (Card Club mirror)  
**Interactive Workbench:** `apps/web/src/arcade-suite/components/StudioHudPreviewWorkbench.tsx` (inside Creator Studio at `/studio?tab=ui&view=hud` or `/studio?tool=hud`)

---

## 1. Core Design Invariants

Every playable game HUD across Web and Google Play Store builds must prioritize an uncluttered playfield and immediate comprehension on first launch (especially for mobile-first players across South Asia and global casual markets):

1. **88–92%+ Unobstructed Playfield:** Keep the active game canvas completely open. Never wrap gameplay in permanent multi-row headers, sidebars, mode pills, soundtrack dropdowns, or instructional banners.
2. **Bhaabi-Pattern Collapsed `i` Control Bar:** All secondary controls live behind a tiny circular **`i`** button (top-left, `32–36px`, collapsed by default). Tapping **`i`** expands a single compact scrollable glass pill directly below the top row (zero overlap with the centered Score capsule). It auto-collapses when tapping the playfield or pressing `Escape`.
3. **Unified Settings Dialog (`⚙`):** Audio, music tracks, haptics, visual/glow presets, difficulty, and game-specific options live strictly inside a centered Settings dialog triggered by a tiny circular **`⚙`** button (top-right, omitted when a game has zero settings).
4. **Per-Game `orientationPolicy` (`portrait` | `landscape` | `adaptive`):**
   - Each game declares its natural default aspect ratio (`portrait` 9:16, `landscape` 16:9, or `adaptive`).
   - Portrait phones opening a `landscape`-preferred game adapt smoothly without blocking play and surface a **Landscape / Portrait Layout Switch** inside the expanded **`i`** control bar.
5. **Optional Tools Dock Only:** Display a compact bottom (or right-rail in landscape) Tools/Boosters dock *only* for games with active mid-match tools (`max 3–4` buttons). Omit completely for pure skill/card games.

---

## 2. Standardized Zone Map (v2)

### Layer A — Always-Visible Top Micro-HUD
| Zone | Element | Required | Behavior & Rules |
| :--- | :--- | :--- | :--- |
| **Top-Left** | Tiny Circular **`i`** Button | **Yes** | `34×34px` (`aspect-ratio: 1/1`, `padding: 0`) crisp translucent circle using a bare dot+stem `i` glyph (no outer `<circle>` ring inside the bordered button; Luminous Cyan fill when expanded). Expands Layer B. |
| **Top-Center** | Compact Score Capsule | **Yes** | Translucent Cosmic Sapphire pill (`#101733/88`, `border-[#2BE4FF]/30`) with star icon (`#FFC21C`), micro `SCORE` label, and bold tabular numerals (`font-mono-tabular`). May include at most **one** compact secondary metric (`Moves`, `Time`, or `Lives`) separated by a hairline divider. |
| **Top-Right** | Tiny Circular **`⚙`** Button | **Optional** | `34×34px` (`aspect-ratio: 1/1`, `padding: 0`) translucent circle. Opens the centered Layer C Settings dialog (and auto-closes Layer B). When omitted, an invisible spacer preserves Score centering. |

### Layer B — Expandable `i` Control Bar (Collapsed by Default)
Positioned directly below the `i` button (`top-12 left-3`/`left-4`, `max-w-[calc(100%-24px)]`, horizontally scrollable single row):
- **Exit / Back (`← Exit`)** — returns cleanly to the game launch screen (confirm only when leaving an active staked/multiplayer match).
- **Layout Switch (`Landscape` / `Portrait`)** — toggles orientation cleanly when `allowOrientationSwitch` is enabled.
- **Restart** *(optional)* — resets the active run/deal.
- **Fullscreen (`⛶`)** *(optional)* — toggles fullscreen mode.
- **Mode / Level / Status chips** *(optional)* — e.g., `Daily` / `Endless`, `Lv 1 · Par 8`, `Trick 4 · 12 burned`.

### Layer C — Unified Settings Dialog (Behind `⚙`)
Centered modal overlay over a dimmed backdrop (never navigates away from live state; pauses action games while open):
- **Audio:** Sound Effects toggle, Music Track selector (`SoundEngine`).
- **Feel:** Vibration / Haptics toggle.
- **Visuals:** Glow / Lighting / Theme preset (`PlatformVisualSettings`, when applicable).
- **Game-Specific:** Difficulty, Card Pace, Bot Speed, etc.

### Layer D — Optional Tools / Boosters Dock
- **Portrait (`9:16`):** Bottom-center thumb dock (`bottom-3`), horizontal row of up to 4 tactile square slots (`60×60px`).
- **Landscape (`16:9`):** Centered `bottom-3.5` dock (`56×56px` slots) or vertical right-edge rail (`landscapeDockPosition="right"`).
- **Zero-Tool Games:** Pass `tools={[]}` (or omit) so the dock does not render.

---

## 3. Visual, Brand & Responsive Stage Guidelines

- **Play Platform Palette (`apps/web` — Cosmic Sapphire / Luminous 3D):** Match `docs/design/VISUAL-DIRECTION.md` `--gp-*` tokens: `#070B1E` deep ground, `#101733` glass surfaces (`backdrop-blur-md`), `#18224A` recessed chips/controls, `#28376B` crisp borders, `#08BCEB`–`#2BE4FF` luminous cyan interactive accents (`#7CEEFF` text highlights), `#F8FAFF` primary ink, `#9FB0D9` muted labels, and `#FFC21C` score star. Support **Daylight Paper Light** (`#F4F2EC` / `#FFFFFF` / `#ECE9E0` / `#D5CFC0` / `#2563EB`) when `themeTokens.isLight` is true.
- **Scoped Card Club Exception (`apps/getaway`):** Card Club's dark emerald felt + warm amber palette applies **only** inside `apps/getaway` and must never leak into `apps/web` Play Platform HUDs.
- **Exact `1:1` Circular Micro-Buttons:** Corner `i` and `⚙` buttons must enforce `padding: 0; aspect-ratio: 1 / 1; box-sizing: border-box;` (with `appearance: none` in standalone DOM stylesheets) and use a bare dot+stem `i` glyph (`InfoGlyph` / `INFO_SVG`) with no redundant outer `<circle>` ring.
- **Uniform Responsive Stage Scaling & Portrait FOV:** Use `apps/web/src/components/hud/responsive-stage.ts` (`computeSafeStageViewport`, `clientToLogicalPoint`, `getHudSafeInsets`) so 2D/isometric canvases render full-bleed backgrounds while transforming gameplay sprites, boards, and pointer input with a **single uniform `scale`** strictly inside the HUD-safe rect (zero non-uniform `scaleX !== scaleY` stretching). 3D arenas use `computePortraitFov` in `Arcade3DStage.tsx` so narrow portrait viewports preserve horizontal framing without side-edge cropping.
- **Touch Targets:** Clean tappable controls (`34px` micro circles in corners, `28–32px` pill chips inside the expanded bar, `56–60px` tool buttons) with `active:scale-95` feedback and visible `focus-visible` cyan rings.
- **Hard Boundaries:** Marketing pages (`/landing`, `/privacy`, `/terms`) and COPPA-isolated Kids Zone (`/kids`, `/piano`, `/bubbles`, `/learn`) keep their dedicated shells.

---

## 4. Usage Contract (`StandardGameHud`)

```tsx
import {
  StandardGameHud,
  type HudOrientation,
  type GameOrientationPolicy,
} from './components/hud/StandardGameHud';

<StandardGameHud
  orientation={orientation}
  onToggleOrientation={() => setOrientation(o => (o === 'landscape' ? 'portrait' : 'landscape'))}
  allowOrientationSwitch
  score={score}
  secondaryMetric={{ label: 'Moves', value: String(movesLeft) }} // optional
  onBack={handleReturnToLaunchScreen}
  onRestart={handleRestart}
  isFullscreen={isFullscreen}
  onToggleFullscreen={toggleFullscreen}
  statusSummary="Lv 1 · Daily"
  menuActions={[{ id: 'daily', label: 'Daily', active: true, onClick: setDaily }]}
  showSettings={hasConfigurableSettings}
  settingsOpen={settingsOpen}
  onOpenSettings={() => setSettingsOpen(true)}
  tools={activeTools} // pass [] when game has no tools
  landscapeDockPosition="bottom" // 'bottom' | 'right'
>
  {/* Unobstructed Game Canvas / Playfield */}
</StandardGameHud>
```

Dev agents implementing new games should import or mirror `StandardGameHud.tsx` (or `mountDomStandardHud` for standalone DOM/Canvas arenas) and preview themes & layouts live in Creator Studio at `/studio?tab=ui&view=hud` (`StudioHudPreviewWorkbench.tsx`).
