# Stats & Profile Screen Audit & Platform Direction Alignment

## Executive Summary
This audit inspects `apps/web/stats.html`, `apps/web/public/session-store.js`, and `packages/game-engine/src/badges.ts` against `docs/product/GAMEPAD-PLATFORM-DIRECTION.md` and the invariant requiring **zero static/invented player names, dummy personas, or fake scores**.

---

## 1. Discovered Legacy Content & Formatting Drift

| Element | Location in `stats.html` | Issue Description | Remediation |
|---|---|---|---|
| **Header & Nav** | Lines 41 | Outdated inline header with hardcoded flame count `14`, hardcoded avatar URL, and broken drawer toggle. | Replace with standard `.games-header` with transparent logo (`gamepadwin-logo-transparent.webp`), dynamic session avatar, and drawer toggle. |
| **Cricket Emoji & Tier** | Lines 79–80 | `ICC 🏏` cricket icon next to player name. | Remove cricket emoji; use verified checkmark and player tier badge. |
| **Pundit Match Predictions** | Lines 164–175 | "Pundit Match Predictions / IPL & Ashes daily picks / 1,420 pts / COMING SOON". Dead cricket betting mockup. | Replace with clean Daily Grand Slam completion / fastest solve telemetry. |
| **Cricket Trophies in Honor Cabinet** | Lines 320–405 | Badges refer to cricket wickets and bowlers (`Hat-trick Master`, `Walking Cricinfo`, `Banter Champion`, `Night Watchman`, `Century Club`, `Subcontinent Pro`). | Modernize badges for GAMEPAD.win board games: `Daily Regular`, `Grand Slam Architect`, `Grand Slam Streak`, `Board Master`, `Speed Demon`, `Duel Champion`, `Faultless Miner`, `Cipher Ace`. |
| **4-Game Stale References** | Lines 420–460 | Badges refer to "all 4 daily games" (cricket wicket is archived; active board games count is 3: GridLock, Minefield, CodeBreak). | Update badge descriptions and logic to "all 3 daily board puzzles". |
| **Fake WhatsApp League** | Lines 473–484 | Hardcoded fictional league "Gully Cricketers League (Rank #2 of 14 • 4 pts behind leader)". | Replace with real Career Dossier Share Card with verified stats. |
| **Duplicate Scripts** | Lines 558, 620, 640 | Three redundant definitions of `window.toggleNavDrawer`, dead cricket language translations (`DAILY WICKET #042`). | Consolidate scripts, remove redundant handlers, use standard `/drawer-menu.js`. |
| **Layout & Responsiveness** | Main container | Lacks `.stats-shell` and `.stats-layout` container classes; wide desktop layout stretches unevenly. | Define `.stats-shell` and `.stats-layout` (`max-w-[680px] mx-auto`) with Alamia Fluid tokens and minimum 44px touch targets. |

---

## 2. Dynamic Real Data Architecture

1. **Central Session Integration (`GET /api/session`)**:
   - `player.nickname`, `player.avatarUrl`, `player.isAnonymous`, `player.eloRating`, `player.level`.
   - `player.streak`: current and best streak.
   - `platform.streaks.grandSlam`: Grand Slam current and max streaks.
   - `player.stats`: `totalWins`, `totalPlayed`, `winRate`, `medianSolveSeconds`, `avgBallsPerSolve`.
   - `player.duels`: `won`, `lost`, `draws`, `winRate`, `played`.
   - `player.badges`: array of evaluated badges with `unlocked` and `progress`.
2. **Cognitive Disciplines**:
   - Spatial Path Planning (GridLock)
   - Grid Deduction (Minefield)
   - Cipher Decryption (CodeBreak)
   - Pattern Recognition (Play & Learn / Kids)

---

## 3. Responsive Styling & Typography

- Space Grotesk (`font-display`) for headings, ratings, streaks, and metric figures.
- Nunito Sans (`font-body`) for descriptions, labels, and settings.
- JetBrains Mono (`font-mono`) for numerical values, timestamps, and codes.
- Centered 680px layout container for visual harmony on mobile, tablet, and wide desktop displays.
