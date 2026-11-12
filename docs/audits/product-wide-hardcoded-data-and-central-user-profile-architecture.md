# Product-Wide Audit: Hardcoded / Prototype Data & Central User Profile Architecture

**Document ID:** `CRICKIQ-AUDIT-2026-11-PROFILE`  
**Date:** November 12, 2026  
**Status:** Audit & Architecture Specification (Implementation Frozen per User Directive)  
**Target Repository:** `crickame.com` (`apps/web`, `workers/api`)  

---

## 1. Executive Summary & Root Cause

The frontend web application (`apps/web`) was initially authored by translating high-fidelity Stitch/Figma UI prototype screens (`screen_a.html` through `screen_f.html`) into production HTML templates. While the Daily Wicket game engine, Google OAuth, and Admin analytics have been made fully dynamic, multiple frontend screens still retain **hardcoded mockup residue**:

1. **Fictional Personas & Hardcoded Identities**: User identity is arbitrarily rendered as `"Rohan_Dev"`, `"Rohit"`, or generic guest IDs across multiple screens, with hardcoded national flags (`🇮🇳`) and static Google AIDA portrait images.
2. **Fabricated Stats & Fantasy Accomplishments**: Fresh accounts and newly linked Google users see inflated accomplishments: `LVL 24`, `1,840 Rating Pts`, `15D Streak`, `94% Solved`, `18-6 Duels Record`, and pre-unlocked trophy badges.
3. **Broken Avatar Binding Selectors**: While the small header avatar binds to the Google avatar URL in `game-client.js`, the primary identity photos in `stats.html` and other screens use unindexed attributes (`data-alt` without `id` or matching `alt`), preventing Google photos from rendering.
4. **Mock Leaderboards & Opponents**: Leaderboard standings (`ranks.html`), friend duels (`duels.html`), and lobby rankings (`index.html`) reference fictional opponents (`Alex Mitchell`, `Tariq Khan`, `Sam Billings`, `BabarCoverDrive`, `KohliKing18`) rather than querying live D1 database records.
5. **Simulated Timers**: Countdown timers simulate arbitrary static durations (e.g., `8h 42m 19s` on `index.html`) rather than computing the true wall-clock time remaining until the next canonical 00:00 UTC daily puzzle release.

### Core Architectural Mandate
User data must not be scattered as hardcoded strings in individual HTML files. CrickIQ requires a **Central User Profile & Game State Engine** that serves as the single source of truth across all 6 frontend screens. Fresh accounts must display honest, zero-state telemetry (`0` streak, `0` duels, `1200` base Elo, `0` solved, empty guess distribution) until real gameplay is recorded.

---

## 2. Screen-by-Screen Exhaustive Audit

### Screen 1: `stats.html` (Career Stats & Trophy Room)
*Location: [`apps/web/stats.html`](file:///e:/Alamia/crickame.com/apps/web/stats.html)*

| Section / Element | Line(s) | Current State (Hardcoded / Bug) | Root Cause | Required Dynamic State |
| :--- | :--- | :--- | :--- | :--- |
| **Cloud Backup Pill** | 61–72 | Shows *"Guest Account #1489 Active • 15-day streak vulnerable to cache clears • [Sync Cloud]"* even when signed in with Google. | Hardcoded HTML markup with no conditional auth visibility logic. | If Google user: show green verified badge *"Google Synced • user@gmail.com"* with *"Manage"* button. If guest: show backup prompt. |
| **Main Profile Avatar** | 80–82 | Displays static Google AIDA image; does not update after Google Sign-In. | Image has `data-alt="..."` with no `id="profile-avatar"` and no `alt="Profile Avatar"`. `game-client.js` selector misses it. | Add `id="profile-avatar"` and `alt="Profile Avatar"`; bind directly to `userProfile.avatarUrl`. |
| **Level Badge** | 84–87 | Hardcoded `LVL 24` badge. | Static markup from Figma prototype. | Dynamically compute level based on total career wins (e.g. `LVL 1` for new users: `Math.max(1, Math.floor(wins / 5) + 1)`). |
| **Global ELO Rank** | 98–100 | Hardcoded `#1,402 (Top 4%)`. | Prototype placeholder. | Query actual leaderboard rank from API or display `Elo: 1200 (Unranked)` for fresh players. |
| **Quick Metric: Rating** | 105–111 | Hardcoded `1,840 Rating Pts`. | Prototype placeholder. | Bind to `player.elo_rating` (1,200 default). |
| **Quick Metric: Streak** | 112–118 | Hardcoded `15D • Best: 28D`. | Prototype placeholder. | Bind to `player_streaks.current_streak` and `max_streak` (default `0D / Best: 0D`). |
| **Quick Metric: Accuracy** | 119–125 | Hardcoded `94% • 47/50 Solved`. | Prototype placeholder. | Bind to `totalWins / totalPlayed` (default `0% • 0/0 Solved`). |
| **Average Guesses** | 141–153 | Hardcoded `3.2 guesses/solve` with `78%` bar width. | Static HTML. | Bind to calculated `avgBallsPerSolve` from `daily_results`. If 0 wins: show `—`. |
| **Solve Speed** | 155–165 | Hardcoded `52s median`. | Static HTML. | Bind to median `time_taken_seconds` from `daily_results`. If 0 wins: show `—`. |
| **WhatsApp Duels Stat** | 167–177 | Hardcoded `75% WR • 18-6 • +4 streak • 24 completed`. | Static HTML. | Bind to real record from `challenges` / `GET /api/players/:id/duels`. If 0 duels: show `0-0 • No duels played`. |
| **Prediction ELO** | 179–190 | Hardcoded `1,420 pts (IPL & Ashes daily picks)`. | Unreleased feature residue. | Hide or badge as *"Coming Soon"* to avoid misleading users. |
| **Guess Distribution** | 192–262 | Fixed bars 1 to 6 (`2, 9, 21, 8, 4, 3`) with Guess 3 tagged as *"MOST COMMON"*. | Static HTML. | Dynamically generate bars from `guessDistribution: { 1: n, 2: n, ... }`. If 0 wins, show empty baseline with *"Play Daily Wickets to build distribution"*. |
| **Knowledge Wheel** | 263–327 | Fixed percentages: Pace 98%, Spin 92%, T20 85%, Ashes 78%. | Static HTML. | Compute from categories of correctly solved puzzles (`puzzles.category`) or gate until 10 wins. |
| **Trophy Badges** | 328–423 | 4 badges falsely marked **Done** (Hat-trick, Cricinfo, Banter, Night Watchman); 2 in progress. | Static HTML. | All badges start **Locked** for new accounts; unlock only when criteria in `daily_results` are met. |
| **Social WhatsApp League** | 424–450 | Hardcoded *"Gully Cricketers League • Rank #2 of 14"*. | Fictional prototype league. | Bind to user's real challenges or offer clean WhatsApp challenge creation. |
| **Settings Toggles** | 458–483 | Haptics and Midnight Alert toggles only toggle inline classes without persisting. | Missing `localStorage` event listener. | Persist preferences in `localStorage` (`crickiq_haptics`, `crickiq_notifications`) and audio engine. |
| **Dead Buttons** | 498–507 | *"Export Stats JSON"* and *"Reset Local Streak"* buttons have no handlers. | Missing script bindings. | Implement JSON export handler and confirmation modal for streak reset. |

---

### Screen 2: `index.html` (Lobby / Home Screen)
*Location: [`apps/web/index.html`](file:///e:/Alamia/crickame.com/apps/web/index.html)*

| Section / Element | Line(s) | Current State (Hardcoded / Bug) | Root Cause | Required Dynamic State |
| :--- | :--- | :--- | :--- | :--- |
| **Countdown Timer** | 58–69, 84 | Simulated timer `let secondsLeft = 8 * 3600 + 42 * 60 + 19;` counting down from arbitrary 8h 42m. | Hardcoded initial offset. | Calculate real time difference: `new Date().setUTCHours(24,0,0,0) - Date.now()`. |
| **Hero Badge** | 80 | Hardcoded `TODAY'S WICKET #042`. | Static text. | Bind to real puzzle sequential day number (e.g. days since launch or puzzle counter from API). |
| **Hero Metadata** | 108–122 | Hardcoded `Category: Test Legends`, `Difficulty: MED`, `Guesses: 6 Guesses`. | Static HTML. | Bind to `/api/puzzles/today` metadata (`category`, `difficulty`). |
| **Personal Best Stat** | 163–173 | Hardcoded `2 GUESSES • Fastest Solve`. | Static HTML (`id="home-best-display"` has `2`). | Bind to user's best solve from `daily_results` (`MIN(attempts_count)` where `status = 'WON'`). If 0 wins: show `—`. |
| **Friend Standings** | 175–253 | Fictional leaderboard: `Alex M. (18 pts)`, `You 🇮🇳 (17 pts)`, `Tariq K. (14 pts)`. User is forced to Indian flag `🇮🇳`. | Hardcoded prototype mockup. | Show user's actual 1v1 challenge opponents or top global D1 players with dynamic user row. |
| **Header Profile Pic** | Line 55 in header | Static Google AIDA image. | Not updated by `game-client.js` on initial load. | Use universal header profile photo hydration. |

---

### Screen 3: `ranks.html` (Leaderboard & Weekly Blitz)
*Location: [`apps/web/ranks.html`](file:///e:/Alamia/crickame.com/apps/web/ranks.html)*

| Section / Element | Line(s) | Current State (Hardcoded / Bug) | Root Cause | Required Dynamic State |
| :--- | :--- | :--- | :--- | :--- |
| **Filter Button Counts** | 60–80 | Hardcoded counts: `Global (28.4k)`, `Friends (8)`. | Static HTML. | Display real participant counts from D1 or remove fake numbers. |
| **User's Sticky Bar** | 82–116 | Hardcoded `Rank #142`, `You (Rohan_Dev)`, `1,840 PTS`, `Streak 15`, `🇮🇳` flag. | Static HTML mockup. | Bind to real logged-in player: `player.nickname` (`Ali Raza`), real `elo_rating`, real streak, and real D1 rank. |
| **Top 3 Podium** | 131–196 | Hardcoded podium: `1. BabarCoverDrive (700 pts, 11 tries)`, `2. KohliKing18 (680 pts, 13 tries)`, `3. SultanOfSwing (670 pts, 14 tries)`. | Static seed data. | Bind to `GET /api/competitions/weekly` or `GET /api/leaderboard` D1 results. If weekly competition has no entries, show empty podium or live players. |
| **Top Players #4–#8** | 233–320 | Hardcoded rows: `YorkerBumrah (610)`, `DoosraWizard (590)`, `LaraPrince (550)`, `GullySlogger (520)`, `StraightDrive (490)`. | Static HTML rows. | Hydrate table rows from `GET /api/leaderboard`. |
| **Create League CTA** | 213–221 | *"Create Friend League"* button has no JavaScript click handler. | Dead UI button. | Connect to WhatsApp challenge creation or modal. |

---

### Screen 4: `duels.html` (1v1 Challenges & Head-to-Head Arena)
*Location: [`apps/web/duels.html`](file:///e:/Alamia/crickame.com/apps/web/duels.html)*

| Section / Element | Line(s) | Current State (Hardcoded / Bug) | Root Cause | Required Dynamic State |
| :--- | :--- | :--- | :--- | :--- |
| **Win/Loss Telemetry** | 73–84 | Hardcoded `Active Duels: 3`, `1v1 Record: 18-6`, `75% Win rate`. | Static HTML. | Bind to `GET /api/players/:id/duels`. For fresh users, display `0-0` with prompt to challenge a friend. |
| **Filter Tabs** | 86–102 | Hardcoded badge counts: `Active (3)`, `Pending (2)`, `Completed (24)`. | Static HTML. | Compute counts from real duels state. |
| **Duel Card 1** | 147–213 | Fictional duel with `Alex Mitchell 🇦🇺`, refers to user as `"Rohit"`, fake delivery card. | Static HTML. | Render real active challenge from D1 or display *"No active duels. Send a challenge via WhatsApp!"*. |
| **Duel Card 2** | 215–252 | Fictional duel with `Tariq Khan 🇵🇰`, claims *"You scored 4/5 in 38s"*. | Static HTML. | Render real pending challenge or empty state. |
| **Duel Card 3** | 254–291 | Fictional incoming challenge from `Sam Billings 🏴󠁧󠁢󠁥󠁮󠁧󠁿`. | Static HTML. | Render real incoming challenge or empty state. |
| **WhatsApp Locker Rooms** | 292–328 | Hardcoded group chat: *"Gully Cricketers • 8 Peps • Leader: Kabir_Cric99 • Rank #2"*. | Fictional prototype residue. | Provide an authentic WhatsApp group challenge link generator. |
| **Arch-Rival Telemetry** | 329–350 | Hardcoded series: `"Rohit (You) 5 WINS vs Tariq 3 WINS"`. | Fictional prototype residue. | Remove or bind to a player's most frequent 1v1 opponent once 3+ matches are played. |
| **Action Stubs** | 129, 247, 283 | Buttons call stubbed functions (`nudgeFriend`, `acceptDuel`, `declineDuel`). | Stubs with no API connection. | Wire to `/api/challenges` endpoints. |

---

### Screen 5: `results.html` (Match Scorecard & Results)
*Location: [`apps/web/results.html`](file:///e:/Alamia/crickame.com/apps/web/results.html)*

| Section / Element | Line(s) | Current State (Hardcoded / Bug) | Root Cause | Required Dynamic State |
| :--- | :--- | :--- | :--- | :--- |
| **Header Avatar** | 85 | Static Google AIDA image. | Not updated if user navigates directly. | Hydrate from central profile store. |
| **Header Streak Counter** | 82 | Hardcoded `0`. | Only updated if local session variable exists. | Bind to `userProfile.currentStreak`. |
| **Next Wicket Countdown** | 216 | Static text placeholder `id="countdown-timer"`. | Timer logic depends on external script. | Unify with canonical UTC midnight countdown helper. |

---

### Screen 6: `play.html` (Daily Wicket Game Arena)
*Location: [`apps/web/play.html`](file:///e:/Alamia/crickame.com/apps/web/play.html)*

| Section / Element | Line(s) | Current State (Hardcoded / Bug) | Root Cause | Required Dynamic State |
| :--- | :--- | :--- | :--- | :--- |
| **Header Avatar** | 85 | Static Google AIDA image. | Not updated on initial load. | Hydrate from central profile store. |
| **Header Streak Counter** | 82 | Hardcoded `0`. | Needs central profile sync. | Bind to `userProfile.currentStreak`. |

---

## 3. The Proposed Architecture: Central User Profile & Game State Engine

Rather than writing fragmented, ad-hoc `document.getElementById` calls across 6 HTML files, we will implement a unified **Central User Profile & Game State Engine**:

```
                                  ┌─────────────────────────────┐
                                  │      Cloudflare D1 DB       │
                                  │ (players, daily_results,    │
                                  │  player_streaks, challenges)│
                                  └──────────────┬──────────────┘
                                                 │
                                       REST API Endpoints
                                       • GET /api/players/:id/profile
                                       • GET /api/players/:id/stats
                                       • GET /api/players/:id/duels
                                       • GET /api/leaderboard
                                                 │
                                                 ▼
                             ┌───────────────────────────────────────┐
                             │    client/user-profile-engine.js      │
                             │  • Single Source of Truth             │
                             │  • Offline Cache & Memory Fallback    │
                             │  • Reactive Event Dispatcher          │
                             └───────────────────┬───────────────────┘
                                                 │
                         ┌───────────────────────┼───────────────────────┐
                         ▼                       ▼                       ▼
                   stats.html               ranks.html              duels.html
              (Identity, Ratings,     (Live D1 Podium &       (Real 1v1 Matches &
               Real Distribution)       Rankings Table)         Zero-State CTA)
                         │                       │                       │
                         ▼                       ▼                       ▼
                   index.html               play.html               results.html
              (Real Best Score,        (Universal Header,      (Universal Header,
               True UTC Timer)           Live Streak)            Live Streak)
```

---

### 3.1. Unified Data Model (`CrickIQProfile`)

Every client screen binds to this single TypeScript/JavaScript data model:

```typescript
export interface CrickIQProfile {
  // Identity
  id: string;                         // UUID
  nickname: string;                   // e.g. "Ali Raza"
  email: string | null;               // Verified Google email
  avatarUrl: string | null;           // High-res Google avatar
  isAnonymous: boolean;               // false when Google linked
  googleSub: string | null;           // OAuth Sub
  linkedAt: string | null;            // ISO timestamp

  // Competitive Ratings & Streaks
  eloRating: number;                  // Default: 1200
  globalRank: number | null;          // Real D1 position
  currentStreak: number;              // Current consecutive days won
  maxStreak: number;                  // All-time best streak
  totalPlayed: number;                // Total matches attempted
  totalWins: number;                  // Total matches won
  winRate: number;                    // Percentage (0-100)
  level: number;                      // Computed: Math.max(1, Math.floor(totalWins / 5) + 1)

  // Performance Telemetry
  avgBallsPerSolve: number | null;    // Career average (1.0 - 6.0)
  medianSolveTimeSeconds: number | null; // Median seconds to solve
  fastestSolveGuesses: number | null;// Best solve (1-6 balls)
  guessDistribution: {                // Wordle matrix
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
    6: number;
  };

  // 1v1 Friend Duels
  duels: {
    totalPlayed: number;
    wins: number;
    losses: number;
    winRate: number;
    activeCount: number;
    pendingCount: number;
    items: Array<{
      id: string;
      opponentNickname: string;
      opponentAvatarUrl: string | null;
      status: 'active' | 'waiting' | 'completed';
      yourScore: number | null;
      opponentScore: number | null;
      expiresAt: string;
    }>;
  };

  // Badges & Achievements
  badges: Array<{
    id: string;
    title: string;
    description: string;
    isUnlocked: boolean;
    unlockedAt: string | null;
    currentProgress: number;
    targetProgress: number;
  }>;

  // Preferences
  preferences: {
    locale: 'en' | 'ur' | 'hi' | 'ar';
    hapticsEnabled: boolean;
    notificationsEnabled: boolean;
  };
}
```

---

### 3.2. Clean Zero-State Specification (Fresh User Experience)

When a player first visits or signs in without having played games:

1. **Stats Screen (`stats.html`)**:
   - Avatar: Shows Google profile photo (or fallback letter avatar).
   - Rating: Displays `⭐ 1,200 Elo` (authoritative starting rating).
   - Level: Displays `LVL 1 • Rookie Analyst`.
   - Streaks: Displays `0D • Best: 0D`.
   - Solved: Displays `0% • 0/0 Solved`.
   - Averages: Displays `—` for average guesses and median solve time.
   - Guess Distribution: All 6 bars show `0` with clean message: *"Play your first Daily Wicket to record guess distribution"*.
   - Duels: Displays `0-0` with button: *"Create your first 1v1 challenge"*.
   - Badges: All 6 badges show `Locked (0/6)` with transparent progress bars (`0/3`, `0/100`, etc.).
   - Cloud Backup Banner: Displays green verified status: *"Google Account Synced • user@gmail.com"*.

2. **Leaderboard Screen (`ranks.html`)**:
   - User Standing Bar: Displays real player nickname (`Ali Raza`), user avatar, real Elo (`1,200`), real streak (`0`), and actual D1 rank or *"Unranked (Play 1 game to enter leaderboard)"*.
   - Top 3 Podium & Rows: Hydrated with real D1 players who have completed games. If no players exist in the current weekly cycle, displays a clean seasonal reset state.

3. **Duels Screen (`duels.html`)**:
   - Win/Loss: Displays `0-0 • 0% Win Rate`.
   - Duels List: Replaces the 3 fictional opponent cards with a clean empty state: *"No active duels yet. Tap below to challenge a friend on WhatsApp!"*.
   - Removes fictional personas (`Rohit`, `Alex Mitchell`, `Tariq Khan`, `Sam Billings`).

4. **Home Screen (`index.html`)**:
   - Timer: Shows exact wall-clock time until `00:00:00 UTC`.
   - Personal Best: Displays `—` until first game is won.
   - Friend Standings: Displays live D1 leaderboard top 3 with the user's real row.

---

## 4. Phased Implementation Roadmap (For Future Session)

### Phase 1: API & Database Completeness
- Create consolidated endpoint `GET /api/players/:id/profile` that joins:
  - `players` (identity, elo_rating, language)
  - `player_streaks` (current, max, wins, played)
  - `daily_results` (guess distribution, fastest solve, median time)
  - `challenges` (active, pending, completed)
- Ensure all queries are backed by existing D1 indices (`idx_daily_results_player`, `idx_challenges_puzzle`).

### Phase 2: Client Profile Engine Module
- Author `apps/web/public/user-profile-engine.js`:
  - Fetches and caches the profile in `sessionStorage` with a 60-second TTL.
  - Automatically updates all DOM elements containing `data-profile="avatar"`, `data-profile="nickname"`, `data-profile="elo"`, `data-profile="streak"`, etc.
  - Re-triggers hydration on `crickiq-auth-changed` event.

### Phase 3: Screen-by-Screen Markup Refactor
- Update `stats.html`: Wire all sections to the profile engine; remove all hardcoded mock numbers and badges.
- Update `ranks.html`: Wire user bar and table rows to live D1 leaderboard.
- Update `duels.html`: Remove hardcoded cards; render real challenges with zero-state fallbacks.
- Update `index.html`: Replace simulated countdown timer with true UTC countdown; bind personal best.
- Update `results.html` & `play.html`: Ensure header avatar and streak bind to the central store.

### Phase 4: E2E Verification Quality Gate
- Playwright automated test asserting:
  - Fresh Google user sees 0-state everywhere (no `LVL 24`, no `1840 pts`, no fictional opponents).
  - Winning a game immediately reflects in `stats.html` (streak = 1, distribution Guess N = 1, win rate = 100%).
  - Google avatar renders identically across all 6 screens.
