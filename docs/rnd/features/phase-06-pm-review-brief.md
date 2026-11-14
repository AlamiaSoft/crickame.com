# Phase 06 Product & Implementation Review Brief: Multi-Game Platform Completion, Motion Polish & Domain Cutover

**Target Audience:** Senior Product Manager / Product Lead  
**Prepared By:** Engineering & Architecture Team  
**Date:** November 14, 2026  
**Current Platform Baseline:** Phase 05 Complete (`GAMEPAD.win` Platform Hub, 5-Tab Nav, 4 Active Daily Games, Gold Accent `#FFC21C` Design System, 85/85 Unit Tests & 56/56 E2E Assertions Passing)

---

## Executive Summary

In Phase 05, we transformed the home page (`/`) and games lobby (`/games.html`) into the **GAMEPAD.win Multi-Game Daily Hub**, featuring 4 daily puzzles that reset at `00:00:00 UTC`:
1. **CrickIQ: The Daily Wicket** (`/play.html`) — Flagship cricket mystery puzzle (up to 6 attempts, 5 progressive clues).
2. **GridLock** (`/gridlock.html`) — Spatial path & logic flow puzzle.
3. **Minefield** (`/minefield.html`) — Deductive hazard-sweeping logic grid.
4. **CodeBreak** (`/codebreak.html`) — Cryptic sequence deduction challenge.

While the **Home Hub**, **Games Lobby**, **How to Play** (`/how-to-play.html`), and individual game arenas now operate as a unified multi-game platform, three core retention surfaces—**Leaderboards (`/ranks.html`)**, **1v1 Duels (`/duels.html`)**, and **Career Stats (`/stats.html`)**—remain anchored primarily to CrickIQ data. Additionally, we have queued **UI Motion & Explicit Game-State Polish** and the **Canonical Domain Cutover (`gamepad.win`)**.

This document outlines the **5 Phase 06 Objectives**, how each should be achieved within our architectural invariants (Zero Paid APIs, Single Consolidated `GET /api/session` Hydration, Server-Authoritative Anti-Cheat), and the specific **Product Decisions** required from you to lock the specification.

---

## Architectural Guardrails (Non-Negotiable Invariants)

Any implementation across these 5 objectives must preserve our four platform invariants:
1. **Consolidated Session Read Invariant (`GET /api/session`)**: Screens must hydrate from the single consolidated edge endpoint without client-side request waterfalls. Multi-game stats, standings, and duel summaries must be bundled into the unified session payload (with optional lazy filtering only when switching non-default leaderboard cohorts).
2. **Server-Authoritative Anti-Cheat**: Scores, solve times, attempt counts, and duel outcomes are computed exclusively by the Cloudflare Worker against D1 records (`daily_results` for CrickIQ; `game_sessions` and `game_player_stats` for GridLock, Minefield, and CodeBreak).
3. **Anonymous-First Frictionless Play**: Every feature (including 1v1 duels and Pentathlon standings) must work seamlessly for anonymous `X-Player-ID` users, with optional Google Sign-In cloud sync.
4. **Cloudflare Free-Tier Cost Ceiling (\$0 Fixed Cost)**: Queries must use indexed D1 lookups and batched statements (`db.batch([...])`) to remain well under the 5M reads/day free allowance.

---

## Objective 1: Multi-Game Leaderboards & "Tetrad / Pentathlon" Platform Score (`/ranks.html`)

### 1.1 Current State vs. Target Experience
- **Current State**: [`apps/web/ranks.html`](file:///d:/MyApps/Alamia/crickame.com/apps/web/ranks.html) displays `Daily #042`, `Weekly Blitz`, and `All-Time` tabs, plus geographic cohort pills (`Global`, `Friends`, `India`, `Australia`, `England`), but only ranks **CrickIQ** scores (`weekly_scores` / `daily_results`).
- **Target Experience**: Players can view global and weekly rankings across **All Games (Combined Platform Standing)** or filter by individual game (**CrickIQ**, **GridLock**, **Minefield**, **CodeBreak**).

### 1.2 Proposed Scoring Normalization (Platform Combined Score)
Because each game has different native mechanics (CrickIQ awards 100–650 pts based on attempts + speed; GridLock, Minefield, and CodeBreak track `score` and `duration_seconds` in `game_sessions`), we recommend a normalized **1,000-Point Daily Platform Index** (up to **2,800 pts/day** across all 4 games):

| Game | Base Solve Points | Efficiency / Speed Bonus | Max Daily Score | Completion Bonus |
| :--- | :---: | :---: | :---: | :---: |
| **CrickIQ** | 100 – 600 pts (1–6 tries) | Up to +100 pts (speed) | **700 pts** | — |
| **GridLock** | 400 pts | Up to +300 pts (time & move par) | **700 pts** | — |
| **Minefield** | 400 pts | Up to +300 pts (clear speed) | **700 pts** | — |
| **CodeBreak** | 400 pts | Up to +300 pts (fewer guesses + speed) | **700 pts** | — |
| **Daily Grand Slam Bonus** | — | Awarded when all 4 daily games are solved before 00:00 UTC | **+200 pts** | **3,000 pts Total Cap** |

### 1.3 Proposed Implementation Plan
1. **UI Layer (`apps/web/ranks.html` & `session-hydrator.js`)**:
   - Add a primary horizontal **Game Selector Bar** above the timeframe toggle:
     - `🏆 All Games` (Default) | `🏏 CrickIQ` | `🧩 GridLock` | `💣 Minefield` | `🔐 CodeBreak`
   - Update the sticky personal rank bar (`#user-sticky-rank`, `#user-sticky-score`, `#user-sticky-status`) to show `"X of 4 Solved Today"` in `All Games` mode, or the specific game status when filtered.
2. **Backend & D1 Layer (`workers/api/src/db.ts` & `games.ts`)**:
   - Extend `getSessionState()` to aggregate completed daily/weekly scores across `daily_results` (CrickIQ) and `game_sessions` (`status = 'completed'`) in a single D1 `db.batch()` call.
   - Tie-breaker order: `Total Score DESC` $\rightarrow$ `Games Solved DESC` $\rightarrow$ `Total Time Seconds ASC` $\rightarrow$ `Earliest Last-Solved Timestamp ASC`.

### 1.4 Product Manager Decisions Needed (Objective 1)
- **Q1.1 (Naming):** Since we currently have **4 active games** (with a 5th slot planned later), should the combined score be branded **"Daily Grand Slam" / "Quad Crown"** now and renamed **"Pentathlon"** when Game #5 launches, or branded **"Platform Pentathlon"** immediately?
- **Q1.2 (Grand Slam Bonus):** Do you approve the **+200 pt Daily Grand Slam Bonus** for completing all 4 daily puzzles in a single UTC day to drive cross-game habit loops?
- **Q1.3 (Cohort Pills):** Should the country cohort pills (`India`, `Australia`, `England`) remain visible across all logic games, or only appear when `CrickIQ` is selected (keeping `Global` and `Friends` universal)?

---

## Objective 2: Multi-Game 1v1 Friend Duels (`/duels.html`)

### 2.1 Current State vs. Target Experience
- **Current State**: [`apps/web/duels.html`](file:///d:/MyApps/Alamia/crickame.com/apps/web/duels.html) and `POST /api/challenges` only generate 1v1 links for CrickIQ (`puzzle_id`, `creator_score`, `creator_attempts`), shared via WhatsApp or clipboard (`/?challenge=ch_xxxxxx`).
- **Target Experience**: A player can challenge a friend to a 1v1 showdown in **any of the 4 games**—either from `/duels.html` ("Create Custom Duel") or immediately from the victory modal after finishing GridLock, Minefield, or CodeBreak.

### 2.2 Duel Formats & Win Conditions by Game

| Game Mode | Duel Archetype | Primary Win Condition | 1st Tie-Breaker | 2nd Tie-Breaker |
| :--- | :--- | :--- | :--- | :--- |
| **CrickIQ** | *Wicket Showdown* | Higher Score | Fewer Deliveries (Attempts) | Faster Solve Time (`s`) |
| **GridLock** | *Speed Flow Duel* | Solved vs. Unsolved | Faster Solve Time (`duration_seconds`) | Fewer Path Resets/Moves |
| **Minefield** | *Sweep Speed Duel* | Solved vs. Unsolved | Faster Clear Time (`duration_seconds`) | Higher Accuracy / No Faults |
| **CodeBreak** | *Cryptic Code Duel* | Solved vs. Unsolved | Fewer Guess Rows Used | Faster Solve Time (`duration_seconds`) |

### 2.3 Proposed Implementation Plan
1. **Database Schema Migration (`database/migrations/0006_multi_game_duels.sql`)**:
   - Add `game_id TEXT NOT NULL DEFAULT 'crickiq'`, `creator_time_seconds INTEGER DEFAULT 0`, and `opponent_time_seconds INTEGER DEFAULT 0` to the `challenges` table.
2. **API Contract (`POST /api/challenges` & `GET /api/challenges/:code`)**:
   - Accept `gameId` (`'crickiq' | 'gridlock' | 'minefield' | 'codebreak'`) and `challengeDate`.
   - Look up the creator's authoritative completed session from `daily_results` (if `crickiq`) or `game_sessions` (if `gridlock`/`minefield`/`codebreak`) so scores/times cannot be spoofed.
   - Route incoming challenge links to the appropriate arena:
     - `/play.html?challenge=ch_xxx`
     - `/gridlock.html?challenge=ch_xxx`
     - `/minefield.html?challenge=ch_xxx`
     - `/codebreak.html?challenge=ch_xxx`
3. **UI Updates (`apps/web/duels.html` & Game Victory Views)**:
   - Add a **4-Game Picker Pill Bar** inside the "Challenge a Friend" card on `/duels.html`.
   - Display a game badge icon (`🏏`, `🧩`, `💣`, `🔐`) on each active and completed duel card in the feed.

### 2.4 Product Manager Decisions Needed (Objective 2)
- **Q2.1 (Pre-Solve vs. Post-Solve Duel Creation):** Should a player be required to **complete today's puzzle first** before generating a duel link for that game (ensuring the creator always has a locked score), or can they create an "Open Duel" where whichever player finishes first sets the target? *(Recommendation: Require creator completion first, or auto-redirect creator into the game to set their score before sharing).*
- **Q2.2 (WhatsApp Share Copy):** Should each game have its own tailored locker-room banter template for WhatsApp shares (e.g., *"I cleared today's Minefield in 34s on GAMEPAD.win! Beat my time:"*)?

---

## Objective 3: Multi-Game Career Stats & Platform Super-Streak (`/stats.html`)

### 3.1 Current State vs. Target Experience
- **Current State**: [`apps/web/stats.html`](file:///d:/MyApps/Alamia/crickame.com/apps/web/stats.html) displays player identity, ELO rating, a single streak counter, CrickIQ guess distribution (`1`–`6` deliveries), and 6 cricket-themed badges.
- **Target Experience**: `/stats.html` serves as the player's **GAMEPAD.win Career Dossier**, highlighting both their overarching **Platform Super-Streak** and per-game performance breakdowns across all 4 daily games.

### 3.2 Streak Mechanics Definition
We recommend a two-tier streak model to maximize daily retention without punishing casual players:
1. **Platform Daily Streak (Primary Header Flame 🔥)**:
   - Increments by `+1` every UTC calendar day the player completes **at least 1** of the 4 daily games.
   - Keeps the entry barrier low so a busy player can play a 45-second GridLock or CrickIQ to keep their flame alive.
2. **Grand Slam / Super-Streak (Elite Badge ⚡)**:
   - Increments by `+1` every consecutive UTC day the player completes **all 4** daily puzzles (`4/4 Solved`).
   - Displayed prominently in the Career Dossier on `/stats.html` and as an elite badge on leaderboards.

### 3.3 Per-Game Career Stat Cards on `/stats.html`
Below the top Identity & Super-Streak banner, `/stats.html` will render a **4-Game Career Grid** (or tabbed dossier):
- **CrickIQ**: Played, Win %, Avg Deliveries, Fastest Solve, 1–6 Guess Distribution Histogram.
- **GridLock**: Played, Completion %, Best Time (`s`), Median Time (`s`), Current/Best Streak.
- **Minefield**: Played, Clear Rate %, Best Clear Time (`s`), Flawless Sweeps, Current/Best Streak.
- **CodeBreak**: Played, Crack Rate %, Avg Attempts Used, Best Time (`s`), Current/Best Streak.

### 3.4 Product Manager Decisions Needed (Objective 3)
- **Q3.1 (Streak Rule Confirmation):** Do you agree with the two-tier model (**Any 1 Game = Daily Streak survives**; **All 4 Games = Super-Streak increments**)?
- **Q3.2 (Trophy Room Badges):** Currently, all 6 badges in `/stats.html` are cricket-specific (*Hat-trick Master*, *Walking Cricinfo*, *Banter Champion*, *Night Watchman*, *Century Club*, *Subcontinent Pro*). Should we replace 3 of them with platform-wide/multi-game badges (e.g., *Grand Slam Architect*, *Speed Demon*, *Logic Master*), or expand the Trophy Room from 6 to **8–10 badges**?

---

## Objective 4: UI Motion, CSS Animations & Explicit Game-State Layer

### 4.1 Current State vs. Target Experience
- **Current State**: Originally noted in [`01-ui-motion-and-game-state-todo.md`](file:///d:/MyApps/Alamia/crickame.com/.ai/transient/handoffs/01-ui-motion-and-game-state-todo.md). While gameplay is functional and fast, state transitions (clue unlocks, wrong-guess shakes, victory/loss reveals, and midnight rollovers) rely on abrupt DOM swaps, and game states are inferred from scattered booleans (`hasPlayed`, `isCompleted`, `status`).
- **Target Experience**: Tactile, 60fps micro-interactions and a deterministic state machine that makes every guess, tile reveal, and victory transition feel like a flagship mobile game.

### 4.2 Technical Architecture & Hybrid Stack Note
Our frontend (`apps/web`) uses a hybrid architecture:
- React (`src/App.tsx` & components) + multi-page Vite HTML arenas (`play.html`, `gridlock.html`, `minefield.html`, `codebreak.html` powered by `session-hydrator.js`).
- **Implementation Strategy**:
  1. **Explicit Game-State Layer (`packages/game-engine/src/state-machine.ts`)**:
     - Define a strict finite state model shared across all 4 games:
       $$\text{GameState} \in \{\texttt{loading}, \texttt{playing}, \texttt{won}, \texttt{lost}, \texttt{expired}\}$$
     - Legal transitions:
       - `loading` $\rightarrow$ `playing` | `won` | `lost` | `expired` (on initial session hydration)
       - `playing` $\rightarrow$ `playing` (valid non-terminal move/guess)
       - `playing` $\rightarrow$ `won` (solve condition met)
       - `playing` $\rightarrow$ `lost` (max attempts exhausted / mine triggered / conceded)
       - `playing` $\rightarrow$ `expired` (UTC clock crosses `00:00:00 UTC` while session is active; triggers "New Daily Drop Ready" banner)
  2. **Motion & CSS Animation Primitives**:
     - **Framer Motion (`framer-motion`)** in React views + lightweight **Web Animations API / CSS 3D Keyframes** in the standalone HTML arenas so bundle weight stays minimal and 100% of screens get identical motion physics:
       - **Clue Reveal**: Spring-physics accordion slide + opacity fade-in (`stiffness: 300, damping: 24`).
       - **Guess Feedback**: 3D horizontal flip (`rotateX(180deg)`) on attempt tiles + horizontal shake keyframe (`±6px`) on invalid/wrong guess.
       - **Victory / Defeat Transition**: Staggered card elevation + confetti/glow pulse on `won`; subtle desaturation + answer reveal slide on `lost`.
       - **Button & Countdown Feedback**: Tactile press (`active:scale-95`), urgent pulse glow when `< 60s` remain until 00:00 UTC.

### 4.3 Product Manager Decisions Needed (Objective 4)
- **Q4.1 (Expired State UX):** When a player is mid-game at `23:59:59 UTC` and the clock rolls over to `00:00:00 UTC` (`expired` state), should we:
  - **Option A (Grace Window):** Allow them a 5-minute grace window to finish submitting their active puzzle before locking it?
  - **Option B (Hard Cutover):** Immediately transition the UI to `expired` with a friendly modal CTA: *"Midnight UTC Reset! Load Today's New Puzzle"*? *(Note: `workers/api/src/games.ts` currently enforces a strict UTC date check `410 Gone` on command submission).*
- **Q4.2 (Reduced Motion Accessibility):** We will automatically respect `prefers-reduced-motion: reduce`. Should we also add a manual **"Animations / Haptics"** toggle in the Drawer Menu / Profile Settings?

---

## Objective 5: Canonical Domain Cutover (`gamepad.win`)

### 5.1 Current State vs. Target Experience
- **Current State**: Live production runs on `https://crickiq-web.amr-shah.workers.dev` and `https://crickiq-api.amr-shah.workers.dev`. Canonical `<link rel="canonical">` and OpenGraph tags in several HTML files still reference `https://crickame.com/...`, while share graphics reference `https://gamepad.win/assets/...`.
- **Target Experience**: `https://gamepad.win` (and `https://api.gamepad.win` or same-origin `/api/*` routing) serves as the canonical production origin, with seamless redirect and zero loss of anonymous player streaks or Google OAuth sessions.

### 5.2 Cutover Checklist & Zero-Data-Loss Migration Plan
Because anonymous player identity (`crickiq_player_id`) and local cache live in browser `localStorage` (which is strictly origin-scoped per browser security rules), changing domains from `crickame.com` / `workers.dev` to `gamepad.win` requires a deliberate handoff:

1. **Cloudflare Custom Domain & Routing**:
   - Attach `gamepad.win` and `www.gamepad.win` to the `crickiq-web` Worker/Pages deployment.
   - Route `gamepad.win/api/*` (or `api.gamepad.win`) directly to `crickiq-api` (same-origin `/api/*` eliminates CORS preflight `OPTIONS` overhead, cutting API latency in half).
2. **Cross-Domain Identity Bridge (Preserving Anonymous Guest Streaks)**:
   - When a returning player visits `crickame.com` or `crickiq-web.amr-shah.workers.dev`, instead of a blind HTTP 301 that strands their `localStorage.getItem('crickiq_player_id')`, a lightweight client redirect script reads `crickiq_player_id` and redirects to:
     `https://gamepad.win/?migrate_pid=<player_id>`
   - On `gamepad.win`, if `migrate_pid` is present and no local ID exists yet, the client adopts `migrate_pid` into `localStorage` and strips the query param via `history.replaceState`. **Result: 0% streak loss for anonymous players.**
3. **SEO, OpenGraph & Sitemap Canonicalization**:
   - Update all `<link rel="canonical">`, `og:url`, `robots.txt`, `sitemap.xml`, and share-grid URLs (`GAMEPAD.win`) across all 12 HTML templates.
4. **Google OAuth Origins**:
   - Add `https://gamepad.win` to Authorized JavaScript Origins in Google Cloud Console alongside existing origins.

### 5.3 Product Manager Decisions Needed (Objective 5)
- **Q5.1 (Domain Readiness):** Is `gamepad.win` already active in the target Cloudflare account (`be941241fb3499e9567c7ec28528c984`), or should we prepare the codebase with environment-driven domain variables first and execute the DNS cutover once the domain is active?
- **Q5.2 (Legacy Domain Behavior):** Should `crickame.com` permanently redirect all routes to `gamepad.win` (with the `?migrate_pid=` streak-preservation bridge), or should `crickame.com` land directly on `gamepad.win/play.html` (CrickIQ)?

---

## Recommended Implementation Sequence (Suggested Sprint DAG)

Once you review and confirm the decisions above, we recommend executing these in 4 focused, verifiable increments (< 1 working day each):

```mermaid
flowchart LR
    S1["Step 1: Explicit Game-State & Motion Layer\n(State machine + Framer Motion / CSS flips)"] --> S2["Step 2: Multi-Game Career Stats (/stats.html)\n(Super-Streak + 4-Game Dossier + GET /api/session)"]
    S2 --> S3["Step 3: Multi-Game Leaderboards (/ranks.html)\n(5-Tab Game Filter + Grand Slam / Pentathlon Score)"]
    S3 --> S4["Step 4: Multi-Game 1v1 Duels (/duels.html)\n(D1 migration + 4-Game Duel Links & Share Copy)"]
    S4 --> S5["Step 5: Canonical Domain Cutover (gamepad.win)\n(Same-origin /api proxy + Streak Bridge + SEO tags)"]
```

### Summary of Open PM Questions for Quick Sign-Off

| # | Topic | Question | Recommended Default |
| :---: | :--- | :--- | :--- |
| **Q1.1** | Leaderboard Naming | Call combined 4-game score **"Daily Grand Slam"** now or **"Pentathlon"** immediately? | **Daily Grand Slam** (until 5th game launches) |
| **Q1.2** | Combined Scoring | Approve **700 pts max per game + 200 pt Grand Slam bonus (3,000 cap)**? | **Yes (Approved)** |
| **Q1.3** | Country Filters | Keep `India / Australia / England` pills universal or CrickIQ-only? | **Universal across all tabs** |
| **Q2.1** | 1v1 Duel Creation | Must creator finish today's puzzle before sharing a duel link? | **Yes (or play first to lock target score)** |
| **Q2.2** | WhatsApp Copy | Game-specific WhatsApp share banter per puzzle? | **Yes** |
| **Q3.1** | Streak Rules | **1 game/day** = Daily Streak; **All 4 games/day** = Super-Streak? | **Yes (Two-tier model)** |
| **Q3.2** | Trophy Badges | Expand Trophy Room from 6 cricket badges to **10 multi-game badges**? | **Expand to 10 (keep 6 cricket + add 4 platform)** |
| **Q4.1** | Midnight Expiry | **5-minute grace window** vs. **immediate `expired` modal** at 00:00 UTC? | **5-minute grace window for active session** |
| **Q5.2** | `crickame.com` Redirect | Redirect `crickame.com` to `gamepad.win/` (Hub) or `gamepad.win/play.html` (CrickIQ)? | **`gamepad.win/play.html` with `?migrate_pid=` bridge** |
