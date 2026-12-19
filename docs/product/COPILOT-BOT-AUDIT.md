# Co-Pilot & Bot Playtester Security & Playability Audit

**Date:** 2026-12-19  
**Branch:** `feat/arcade-wave-3-games`  
**Invariant:** Bots / Co-Pilot auto-playtesters are **strictly Dev / Admin-only** — production players can never hand active games over to a bot.

---

## 1. Access Control Boundary (`coPilotAccess.ts`)

All Co-Pilot / Bot UI toggles, cursor overlays, tester bars, and simulation hooks route through [coPilotAccess.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/coPilotAccess.ts):

| Environment / Condition | `isCoPilotAuthorized()` | Rationale |
| --- | --- | --- |
| Vite dev server (`import.meta.env.DEV`) | `true` | Local engineering & QA |
| `localhost`, `127.0.0.1`, `[::1]` | `true` | Local preview builds |
| `platformadmin.gamepad.win`, `admin.gamepad.win` | `true` | Admin portals |
| Active authenticated Admin session token (`setRuntimeAdminSessionToken`, `sessionStorage.gamepad_admin_token`, `localStorage.crickiq_admin_key`) | `true` | Verified owner/admin QA on staging/prod |
| Production players (`play.gamepad.win`, `gamepad.win`, `*.workers.dev`) without Admin token | **`false`** | Bots completely hidden **and** disabled in hooks |

### Gated Surfaces (Zero `App.tsx` modifications required)
- [GameHUD.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/GameHUD.tsx) — Co-Pilot button inside `i` menu bar
- [CoPilotTesterBar.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/CoPilotTesterBar.tsx) — `useCoPilotSession`, `CoPilotTesterBar`, `CoPilotCursorOverlay`
- [CreatorStudioOverlays.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/CreatorStudioOverlays.tsx) — `useBuiltinCoPilotSession` + Admin token sync
- [GameSpecPlayOverlay.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/GameSpecPlayOverlay.tsx) — AI-built game fullscreen overlay
- [AiGameBuilderModal.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/AiGameBuilderModal.tsx) — Creator Studio live builder stage
- [StudioPackagePlayOverlay.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/StudioPackagePlayOverlay.tsx) — Factory V2 `Bot` button & simulation injection

---

## 2. TinyHorde Level-Up Reward Fix & Smart AI

- **Root Cause:** `useBuiltinCoPilotSession` previously mapped `gameState === 'LEVEL_UP'` to `status: 'PAUSED'`, causing Co-Pilot to release the joystick and wait indefinitely whenever the `HordeUpgradeModal` opened.
- **Fix:**
  1. Preserved `status: 'LEVEL_UP'` in `CoPilotTelemetry`.
  2. Added stable selectors (`data-horde-upgrade-modal`, `data-horde-upgrade-option`, `data-horde-upgrade-index`) on [HordeUpgradeModal.tsx](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/components/HordeUpgradeModal.tsx).
  3. Added lightweight read-only `getBotSnapshot()` on [hordeEngine.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/hordeEngine.ts).
  4. In [coPilotTester.ts](file:///e:/Alamia/crickame.com/apps/web/src/arcade-suite/game/coPilotTester.ts):
     - Auto-selects the highest-value upgrade (`vitality` when HP `<= 45%`, else `twin_barrel > overclock > chain_arc > orbit_blades > pierce > nova_pulse > thrusters > vitality`) after a `0.42s` readable delay by clicking the real modal button (falling back to `Digit1` keydown in headless tests).
     - Upgraded TinyHorde steering from blind figure-8 kiting to a live potential-field AI that pulls toward XP gems while repelling enemies within `135px`.

---

## 3. Platform-Wide Bot / Co-Pilot Playability Matrix

| Family / Game | Input Model | Co-Pilot Playable? | Notes / Fix Applied |
| --- | --- | --- | --- |
| **Tiny Horde** (`horde`) | `drag_joystick` | **YES (Fixed)** | Smart XP gem attraction + enemy evasion + auto-picks `LEVEL_UP` rewards |
| **Orbit Snap** (`orbit`) | `tap` | YES | Calls `orbit.triggerAction()` |
| **Stack & Crush** (`stack`) | `tap` | YES | Calls `stack.triggerDrop()` |
| **Flip & Stick** (`flip`) | `tap` | YES | Calls `flip.flipGravity()` |
| **Slice & Balance** (`slice`) | `swipe` | YES | Animated horizontal/vertical cuts across shape |
| **Snack Drop** (`merge`) | `drag_aim` | YES | Varied X drops across bin |
| **Pocket Golf** (`golf`) | `drag_aim` | YES | Pull-back slingshot shots |
| **Ricochet Shot** (`ricochet`) | `drag_aim` | YES | Pull-back laser bank shots |
| **Carrom Strike** (`carrom`) | `drag_aim` | **YES (Fixed)** | Moved `fromNorm.y` from `0.76` (baseline slider trap) to `0.52` (open-board aim zone) |
| **Turbo Ludo** (`ludo`) | `board_tap` | **YES (Fixed)** | Calls `triggerAction()` directly instead of blind coordinate taps |
| **Classic Ludo** (`classic_ludo`) | `board_tap` | **YES (Fixed)** | Calls `handleSpaceAction()` directly instead of blind coordinate taps |
| **10 GameSpec AI Genres** | `gamespec` | YES | Dedicated BFS maze, lane racer, platformer, tap-fly, brick breaker, flick & dodge AI |
| **Factory V2 Packages** | `studio_sim` | YES (Dev/Admin only) | Uses `sim.getCoPilotInput('skilled')`, now double-gated by `isStudioPreview && useCoPilotAuthorized()` |
| **Standalone Puzzles & Wave 1–3 Arcade 3D** (`orbitlink`, `gridlock`, `brickit`, `galaxy-invaders`, `prism-break`, etc.) | Player-controlled | N/A (No bot UI) | Zero player-facing auto-play bots exposed (baked hints remain player-initiated assists) |
| **Card / Board AI Opponents** (`bhabi-thulla`, `rung`, `eight-ball-legend`, `ludo`) | Server/local AI seats | Legitimate Opponents | Opponent bots play rival seats only — never take over the human player's hand/turn |
