# Current Sprint State: Sprint 07 - Focus Platform on Daily Board & Kids Games

**Current Phase:** `CrickIQ Decoupling, Board & Kids Games Focus Completed & Deployed`  
**Active Branch:** `main` (synced with `origin/main` at `50ab08f`)  
**Standard:** `responsive-pwa-engineering` (v1.1.0) & AGENTS.md Bootstrap Protocols  
**Rule Compliance:** Full compliance with minimal-API central session store, source preservation invariant, zero device resolution hardcoding, 100% test pass rate.

---

## 1. Platform Implementation Status

- [x] **Source Code Preservation**:
  - Zero source files deleted. `play.html`, `results.html`, `trivia.html`, `packages/content/`, `packages/puzzle-engine/`, and cricketer search APIs preserved in codebase.
- [x] **Repositioned Two-Tier Platform Catalog**:
  - **Daily Board Games**: GridLock (`/gridlock.html`), Minefield (`/minefield.html`), CodeBreak (`/codebreak.html`).
  - **Kids Games**: Play & Learn (`/learn.html`) featuring Pictures, Letters, and Numbers matching for ages 3+.
- [x] **Multi-Screen UI Decoupling**:
  - **Lobby (`index.html`)**: Daily challenge counter updated to `0 of 3 Solved Today`; featured 3 board games + Play & Learn showcase card.
  - **Games Hub (`games.html`)**: Play & Learn top banner + 3 board games grid. CrickIQ flagship card removed.
  - **Ranks (`ranks.html`)**: CrickIQ tab removed; rules modal calibrated for 3-game Grand Slam.
  - **Duels (`duels.html`)**: CrickIQ removed; default duel game set to `gridlock`.
  - **Stats (`stats.html`)**: Repositioned to game solve breakdown and cognitive disciplines.
  - **How to Play (`how-to-play.html`)**: CrickIQ section replaced with Play & Learn guide.
  - **Drawer Menu (`drawer-menu.js`)**: Quick play links directly to the 3 board games and Play & Learn.
- [x] **Engine & Streaks Calibration**:
  - `REQUIRED_GAMES_COUNT = 3`; Grand Slam bonus calibrated for the 3 daily board puzzles (+200 bonus, max 2,300 pts).
  - Maintained `'crickiq'` in `GameId` TypeScript type union for backward compatibility.
- [x] **Production Deployment**:
  - Web: `https://crickiq-web.amr-shah.workers.dev` (Version `957d7309-a6c0-4af5-8dee-3175d9357df6`, 200 OK)
  - API: `https://crickiq-api.amr-shah.workers.dev` (Version `62d5020a-8741-4095-bedd-f092275384f6`, 200 OK)

---

## 2. Quality Verification Gates

- **Vitest Unit & Integration Suites**: 156 / 156 passing across 15 test files (100% pass rate).
- **Monorepo Build**: `tsc && vite build` passed cleanly across all packages; 47 PWA precache entries generated.
- **Playwright Headless Audit**: Verified exact strings, element counts, and links across all 7 routes.
