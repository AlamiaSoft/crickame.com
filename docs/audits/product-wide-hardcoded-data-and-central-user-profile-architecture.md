# Product-Wide Audit: Hardcoded / Prototype Data & Minimal Central Endpoint Architecture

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
User data must not be scattered as hardcoded strings in individual HTML files or fetched through a maze of fragmented, round-tripping micro-APIs. CrickIQ requires a **Minimal-API Central Architecture**: a single consolidated edge endpoint (`GET /api/session`) that provides 100% of the live state required by any screen in one unified, sub-20ms Cloudflare D1 query.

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

## 3. Minimal-API Architecture: Consolidated Central Endpoint (`GET /api/session`)

### The Flaw of Fragmented Micro-APIs
In a traditional REST pattern, client screens make 4 to 6 separate round-trips to hydrate:
1. `GET /api/puzzles/daily` (fetch today's puzzle)
2. `GET /api/players/:id/stats` (fetch career stats)
3. `GET /api/players/:id/duels` (fetch 1v1 duels)
4. `GET /api/competitions/weekly` (fetch leaderboard)
5. `GET /api/leaderboard` (fetch standings)

This causes:
- **Connection Latency & Battery Drain**: On mobile web / PWA 4G/3G connections, 5 SSL round-trips take 800ms–1500ms.
- **Race Conditions**: Player streak might update on `/stats` but not on `/leaderboard`.
- **Code Duplication**: Every screen has to orchestrate multiple `fetch()` promises and error states.

---

### The Consolidated Solution: Single Session Endpoint
We introduce **ONE central read endpoint** that powers the entire frontend:

```
GET /api/session
Header: X-Player-ID: <uuid> (or query: ?playerId=<uuid>)
```

In a **single 15ms Cloudflare D1 query batch**, the Worker returns a unified payload that completely satisfies **all 6 screens**:

```json
{
  "serverTimeUTC": "2026-11-12T11:45:00.000Z",
  "secondsUntilNextWicket": 44100,

  "todayWicket": {
    "id": "puz_20261112",
    "dayNumber": 42,
    "category": "cricketer",
    "difficulty": "medium",
    "hasPlayed": true,
    "solved": true,
    "score": 500,
    "attemptsCount": 2,
    "timeTakenSeconds": 48
  },

  "player": {
    "id": "8445e6e1-edba-4b13-9ded-64fcb1ed182e",
    "nickname": "Ali Raza",
    "email": "aliairesearcher@gmail.com",
    "avatarUrl": "https://lh3.googleusercontent.com/...",
    "isAnonymous": false,
    "googleSub": "113002621475588079137",
    "eloRating": 1200,
    "globalRank": 1,
    "level": 1,
    "streak": {
      "current": 1,
      "max": 1,
      "lastPlayedDate": "2026-11-12"
    },
    "stats": {
      "totalPlayed": 1,
      "totalWins": 1,
      "winRate": 100,
      "avgBallsPerSolve": "2.0",
      "fastestSolve": 2,
      "medianSolveSeconds": 48,
      "guessDistribution": { "1": 0, "2": 1, "3": 0, "4": 0, "5": 0, "6": 0 }
    },
    "duels": {
      "played": 0,
      "won": 0,
      "lost": 0,
      "winRate": 0,
      "activeCount": 0,
      "pendingCount": 0,
      "items": []
    },
    "badges": [
      { "id": "hat_trick", "title": "Hat-trick Master", "unlocked": false, "progress": 1, "target": 3 },
      { "id": "walking_cricinfo", "title": "Walking Cricinfo", "unlocked": false, "progress": 0, "target": 1 },
      { "id": "banter_champion", "title": "Banter Champion", "unlocked": false, "progress": 0, "target": 15 },
      { "id": "night_watchman", "title": "Night Watchman", "unlocked": false, "progress": 0, "target": 1 },
      { "id": "century_club", "title": "Century Club", "unlocked": false, "progress": 1, "target": 100 },
      { "id": "subcontinent_pro", "title": "Subcontinent Pro", "unlocked": false, "progress": 1, "target": 25 }
    ],
    "preferences": {
      "locale": "en",
      "hapticsEnabled": true,
      "notificationsEnabled": false
    }
  },

  "leaderboard": {
    "podium": [
      { "rank": 1, "nickname": "Ali Raza", "score": 500, "tries": 2, "avatarUrl": "..." }
    ],
    "topPlayers": [],
    "userRank": {
      "rank": 1,
      "score": 500,
      "tries": 2,
      "percentile": "Top 1%"
    }
  }
}
```

---

### Total Application API Footprint (Only 6 Endpoints Total!)

By adopting this consolidated endpoint, the entire CrickIQ web platform requires only **6 total endpoints**:

| # | Endpoint | Method | Purpose | When Called |
| :--- | :--- | :--- | :--- | :--- |
| **1** | `/api/session` | `GET` | **The Master Endpoint**: Hydrates 100% of headers, lobby timers, streaks, stats, duels, and leaderboards across all 6 screens in 1 call. | On page load / PWA open (cached in `sessionStorage` for 60s). |
| **2** | `/api/players/search` | `GET` | Cricketer autocomplete typeahead. | Keystrokes in `play.html`. |
| **3** | `/api/puzzles/:id/attempts` | `POST` | Submit a guess during gameplay. | On guess submit in `play.html`. |
| **4** | `/api/auth/google` | `POST` | Verify Google ID token and link identity. | On Google Sign-In success. |
| **5** | `/api/challenges` | `POST` / `GET` | Create or view a 1v1 WhatsApp challenge. | On creating or opening a duel. |
| **6** | `/api/analytics/events` | `POST` | First-party privacy beacon telemetry. | Non-blocking background beacons. |

**Zero extra read endpoints needed.** Everything else is derived cleanly from `/api/session`.

---

## 4. How Each Screen Hydrates from `GET /api/session`

A lightweight client module `apps/web/public/session-store.js` executes on page start:

```javascript
// Universal 1-liner hydration on any screen:
const session = await CrickIQSession.get();
```

1. **Top Header & Drawer** (All screens):
   - Avatar image: `session.player.avatarUrl`
   - Flame streak: `session.player.streak.current`
   - Wicket label: `#0${session.todayWicket.dayNumber}`
2. **`index.html` (Lobby)**:
   - Countdown timer: `session.secondsUntilNextWicket` (real UTC countdown)
   - Personal best: `session.player.stats.fastestSolve` (e.g. `2 GUESSES` or `—`)
   - Active streak: `session.player.streak.current`
   - Leaderboard preview: `session.leaderboard.podium`
3. **`play.html` (Game)**:
   - Already played today? `session.todayWicket.hasPlayed` ➔ redirect to results or show completed state.
4. **`results.html` (Scorecard)**:
   - Score & deliveries: `session.todayWicket.score`, `session.todayWicket.attemptsCount`
   - Real streak count in celebration header.
5. **`ranks.html` (Leaderboard)**:
   - Sticky user bar: `session.player.nickname`, `session.player.eloRating`, `session.leaderboard.userRank.rank`
   - Podium & table: `session.leaderboard.podium` & `session.leaderboard.topPlayers`
6. **`duels.html` (Duels)**:
   - 1v1 record: `${session.player.duels.won}-${session.player.duels.lost}`
   - Duels list: `session.player.duels.items` (or zero-state prompt if empty).
7. **`stats.html` (Career Profile)**:
   - Photo: `session.player.avatarUrl` (fixes the `profile-avatar` selector bug)
   - Rating: `session.player.eloRating`
   - Streaks: `session.player.streak.current` / `max`
   - Solved: `${session.player.stats.totalWins}/${session.player.stats.totalPlayed}`
   - Wordle matrix: `session.player.stats.guessDistribution`
   - Badges: `session.player.badges` (locked vs unlocked)
   - Cloud backup pill: Shows verified email if `!session.player.isAnonymous`.

---

## 5. Phased Implementation Roadmap (For Future Session)

### Phase 1: Edge Endpoint Consolidation (`workers/api`)
- Implement `GET /api/session`:
  - Run parallel queries on Cloudflare D1 for `player`, `todayWicket`, `streaks`, `stats`, and `weeklyCompetition`.
  - Assemble the canonical JSON response.
  - Return in <20ms with proper CORS and cache headers.

### Phase 2: Client Session Store (`apps/web/public/session-store.js`)
- Author a 100-line drop-in client store:
  - Cache payload in `sessionStorage` with 60s TTL.
  - Expose `window.CrickIQSession.get()` and `window.CrickIQSession.refresh()`.
  - Listen to `crickiq-auth-changed` to invalidate cache and re-hydrate instantly on Google Sign-In.

### Phase 3: Screen Template Binding Refactor
- Update each of the 6 HTML screens to replace hardcoded strings with declarative `data-session` bindings.
- Remove all fictional personas (`Rohit`, `Rohan_Dev`, `Alex Mitchell`, `Tariq Khan`, `Sam Billings`).
- Enable honest 0-state for all fresh accounts.

### Phase 4: Quality Gate & Verification
- Automated Playwright E2E test:
  - Verify that a fresh user visiting the app triggers **only 1 network call** to `/api/session`.
  - Verify that all 6 screens display matching, real, un-hardcoded data.
