# Standardized Dual-Orientation Game HUD Specification

**Status:** Canonical Platform Reference (Web & Google Play Store)  
**Reusable Component:** `apps/getaway/src/components/hud/StandardGameHud.tsx`  
**Interactive Visual Sample:** `apps/getaway/src/components/hud/HudDesignSample.tsx` (dev-only preview via `/hud-preview` or `?hud=1`; never linked from player-facing menus)

---

## 1. Core Design Invariants

Every playable game HUD across Web and Google Play Store builds must prioritize an uncluttered playfield and immediate comprehension on first launch (especially for mobile-first players across South Asia and global casual markets):

1. **80%+ Unobstructed Playfield:** Keep the center canvas clean. Never wrap gameplay in heavy sidebars, text instructions, profile cards, coin shops, or chat chrome during active play.
2. **Dual-Orientation Support (`landscape` & `portrait`):** Some games play best in `16:9` Landscape and others in `9:16` Portrait. Every game HUD must support switching cleanly between both layouts via the built-in **Layout Switch** button.
3. **Minimal Essential Controls Only:** Show only the controls a player genuinely uses mid-match:
   - **Back (`←`)** — returns directly to the game launch screen.
   - **Score** — primary numeric readout (tabular numerals).
   - **Layout Switch** — flips between Landscape and Portrait layout.
   - **Settings (`⚙`, optional)** — shown *only* if the game has tweakable settings (e.g., sound, haptics, difficulty, pace). Omit completely if not applicable.
   - **Tools / Weapons / Boosters Dock (optional)** — shown *only* if the game has active tools or abilities. Omit completely for pure skill/card games without tools.

---

## 2. Standardized Zone Map

### Top Bar (Consistent Across Landscape & Portrait)
| Zone | Element | Required | Behavior & Rules |
| :--- | :--- | :--- | :--- |
| **Top-Left** | Back Button (`←`) | **Yes** | `40px–44px` rounded square tactile button. Returns cleanly to the game launch screen (confirm only if leaving an active staked/multiplayer match). |
| **Top-Center** | Score Readout | **Yes** | Translucent dark capsule with star accent, micro `SCORE` label, and bold tabular numerals (`font-mono-tabular`). May include at most **one** compact secondary metric separated by a hairline divider (e.g., `Moves` or `Time`) when the game requires it. |
| **Top-Right** | Layout Switch + Settings (`⚙`) | Switch: **Yes**<br>Settings: **Optional** | Layout switch button (`Monitor` / `Smartphone` icon) toggles Landscape ↔ Portrait. Settings gear sits to its right and opens a lightweight centered overlay modal (never navigates away from the live game state). |

### Tools / Weapons Dock (Optional)
- **Portrait (`9:16`):** Anchored bottom-center thumb dock (`bottom-3`), horizontal row of up to 4 tactile square slots (`64×64px`), each with crisp vector icon, 1-word uppercase label, and optional high-contrast amber count badge (`top-right` corner).
- **Landscape (`16:9`):** Supports two standardized placements via `landscapeDockPosition`:
  - `'bottom'` (default): Compact floating horizontal dock centered at `bottom-3.5` (`56×56px` slots).
  - `'right'`: Vertical right-edge thumb rail (`right-4 top-1/2 -translate-y-1/2`) for games that need full vertical height in landscape.
- **Zero-Tool Games:** Pass `tools={[]}` (or omit) so the dock does not render at all.

---

## 3. Visual & Ergonomic Guidelines

- **Surface Treatment:** Translucent dark slate glass (`bg-slate-900/80 backdrop-blur-md border-white/15`) so HUD controls remain legible over bright or dark game worlds without clashing with game-specific art direction.
- **Accent & Contrast:** Warm amber-gold (`amber-400` / `amber-300`) for primary score highlight and item counts; crisp white numerals and icons; `disabled:opacity-40` for depleted tools (`count === 0`).
- **Typography:** Tabular monospace (`font-mono-tabular`) for all live counters (`Score`, `Moves`, `Time`, tool counts) so numbers never jitter as values change.
- **Touch Targets:** Minimum `40×40px` (`44×44px` preferred on mobile) for all interactive HUD buttons with subtle `active:scale-95` press feedback.
- **Show, Don't Tell:** Keep HUD labels to 0–1 words (`Score`, `Hint`, `Undo`, `Blast`, `Boost`). Never place instructional paragraphs inside the HUD.

---

## 4. Usage Contract (`StandardGameHud`)

```tsx
import { StandardGameHud, type HudOrientation } from './components/hud/StandardGameHud';

<StandardGameHud
  orientation={orientation}
  onToggleOrientation={() => setOrientation(o => (o === 'landscape' ? 'portrait' : 'landscape'))}
  score={score}
  secondaryMetric={{ label: 'Moves', value: String(movesLeft) }} // optional
  onBack={handleReturnToLaunchScreen}
  showSettings={hasConfigurableSettings}
  onOpenSettings={() => setSettingsOpen(true)}
  tools={activeTools} // pass [] when game has no tools
  landscapeDockPosition="bottom" // 'bottom' | 'right'
>
  {/* Unobstructed Game Canvas / Playfield */}
</StandardGameHud>
```

Dev agents implementing new games should import or mirror `StandardGameHud.tsx` directly and inspect `HudDesignSample.tsx` for the canonical Launch Screen return flow, Settings overlay, and tool count state transitions.
