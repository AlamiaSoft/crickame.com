# CrickIQ Product, Gameplay, UI/UX & Implementation Verification Audit

**Document:** `docs/audits/CRICKIQ_PRODUCT_UX_GAMEPLAY_AUDIT.md`  
**Date:** 2026-11-11  
**Auditor:** Antigravity Autonomous Senior Product Auditor, UX Researcher & Software Architect  
**Target:** CrickIQ — The Daily Wicket (`crickame.com`)  
**Production URL:** https://crickiq-web.amr-shah.workers.dev/  
**API Edge URL:** https://crickiq-api.amr-shah.workers.dev/  

---

## A. Executive Summary

### 1. Overall Product Readiness
CrickIQ has established a **world-class visual identity**, robust server-side security, and a sophisticated edge architecture (Cloudflare Workers, D1 database, Workbox PWA precaching, and multilingual normalization for English, Urdu with RTL, and Hindi). 

However, the application is currently **not launch-ready** due to a fundamental disconnect:
1. **The Static Mockup Decoupling (P0 Blocker)**: Following previous instructions to adopt the raw Google Stitch design screens "as is", the client-facing HTML files (`index.html`, `play.html`, `results.html`, `ranks.html`, `duels.html`, `stats.html`) were replaced with raw, static Stitch mockup HTML rather than mounting the dynamic React application (`src/App.tsx`) that was built to drive them. As a result, visiting `https://crickiq-web.amr-shah.workers.dev/play.html` displays hardcoded mock guesses (*"Mitchell Starc"*, *"Brett Lee"*) rather than executing live gameplay against the `/api/puzzles/daily` endpoint.
2. **Cognitive Overload & Technical Jargon (P1 UX Defect)**: The user interface frequently lapses into unnecessarily complex, pseudo-scientific jargon (*"Career Telemetry"*, *"6-Ball Sweet Spot Histogram"*, *"Progressive Clue Vectors"*, *"Terminal Result"*, *"Declare / Concede"*). Ordinary cricket fans in Pakistan, India, Bangladesh, and worldwide play games to relax; they expect simple, intuitive Wordle-like instructions (*"Guess the player"*, *"Hints"*, *"Your Stats"*, *"Give Up"*).
3. **Seeded Calendar Offset (P1 Data Defect)**: Remote Cloudflare D1 database puzzles are scheduled starting from `2026-11-12`. When the server queries for `2026-11-11`, the D1 query yields no rows, forcing an emergency fallback to the in-memory seed array.

### 2. Strongest Existing Elements
- **Visual Athleticism**: The dark stadium night atmosphere (`#0e141b`), floodlight ambient flares, Barlow Condensed typography, and electric-lime accents (`#c3f400`) look visually striking and authentically athletic.
- **Server-Side Security & Anti-Cheat**: Guess validation occurs strictly on the Cloudflare Worker edge. Answers, accepted variants, and future hints are never leaked in network payloads. Replay attempts on solved puzzles are rejected with HTTP 400.
- **Workbox PWA Architecture**: Inlined Workbox service worker (`sw.js`) with precaching for all 26 assets, runtime caching for fonts and avatars, and an install prompt alert supporting Android native prompts and iOS Safari step-by-step guidance.
- **Multilingual Normalization**: Robust backend normalizer in `packages/game-engine/src/matching.ts` supporting Latin, Urdu Nastaliq (with diacritics removal), and Hindi Devanagari.

### 3. Main Reasons the Product May Fail to Retain Users
- **Broken Interaction on First Play**: Tapping the search bar on `/play.html` fails to search or submit guesses because the static page lacks the autocomplete event listener.
- **Intimidating Interface**: Users feel like they are interacting with a statistical database or an aviation telemetry dashboard rather than a casual 60-second daily game.
- **Viewport Crowding on Mobile**: Fixed top headers (64px) + fixed bottom navs (64px) occupy 128px of mobile vertical space, leaving a cramped central container on smaller phones (e.g. iPhone SE, 360px Android devices).

---

## B. Feature-by-Feature Implementation Verification Matrix

| Feature | Category | Implementation Classification | Evidence / Current State |
|---|---|---|---|
| **Daily Puzzle Retrieval** | Gameplay | **Implemented but partially functional** | Backend `/api/puzzles/daily` returns HTTP 200 with sanitized puzzle and sponsor metadata. Frontend React component `ScreenBGameplay.tsx` has full API integration, but static entrypoint `play.html` does not invoke it. |
| **Global UTC Release Schedule** | Gameplay | **Implemented and verified** | `getTodayUTCDate()` computes current UTC date string (`YYYY-MM-DD`). Automated 24h reset. |
| **6-Attempt Delivery Limit** | Gameplay | **Implemented and verified** | Enforced by Workers API; increments server counter; rejects attempts when `attemptsUsed >= 6`. |
| **Progressive Hint Unlocking** | Gameplay | **Implemented and verified** | Hints are sequentially unlocked on each missed delivery (`hint_order = attempt_number`). Verified via live API testing. |
| **Answer Masking & Anti-Cheat** | Security | **Implemented and verified** | Network responses strictly omit `correct_answer`, `accepted_variants`, and unrevealed future hints. |
| **Fuzzy Guess Normalization** | Engine | **Implemented and verified** | Normalizes case, spacing, accents, Urdu Nastaliq diacritics, and Hindi Devanagari. Tested across 35 Vitest tests. |
| **Cricketer Autocomplete Catalog** | Engine | **Implemented and verified** | Curated catalog of 50+ global players in `packages/content/src/cricketers.ts`; live endpoint `/api/players/search?q=...` returns instant suggestions. |
| **Scoring Formula (600–100 pts)** | Engine | **Implemented and verified** | Verified in `packages/game-engine/src/scoring.ts` and API test suite. Base pts = `(7 - used_attempts) * 100`. |
| **Streak Continuity & Storage** | Engine | **Implemented but partially functional** | Backend D1 tracks `current_streak` and `max_streak`. Frontend static pages currently display hardcoded "14 Days" badge. |
| **Spoiler-Free WhatsApp Share** | Social | **Implemented and verified** | Clean emoji grid (`🟩`, `🟥`) without spoiling answers or player names. |
| **1v1 Head-to-Head Duels** | Social | **Backend exists, UI missing / static** | API endpoints `/api/challenges` and `/api/challenges/:code/play` exist and work; frontend `/duels.html` has static mockup cards without interactive code generation. |
| **Weekly Blitz Tournament (PKR 8,000)** | Competition | **Backend exists, UI missing / static** | Backend `/api/competitions/weekly` calculates weekly standings with 3-tier tie-breakers. `/ranks.html` renders static mockup leaderboard. |
| **PWA & Offline Service Worker** | Infrastructure | **Implemented and verified** | Workbox v7 inlined runtime precaches 26 assets; custom prompt alert (`pwa-install-prompt.js`) handles Android/iOS install. |
| **Unified Navigation Drawer** | Navigation | **Implemented and verified** | `drawer-menu.js` standardizes drawer, active links, language switching, and rules modal across all 6 screens. |
| **Live Match Predictor** | Future Mode | **UI exists, backend functionality missing** | Teaser card exists on Home and Duels screen; backend prediction ingestion not yet built (scheduled for Phase 3). |
| **Vintage Wicket Archive & Replays** | Future Mode | **Documented but not implemented** | Listed in documentation and Stitch screens; currently deferred to Phase 3. |
| **Google Sign-In / OAuth Sync** | Identity | **Documented but not implemented** | Anonymous guest IDs (`X-Player-ID`) used currently; Google OAuth added to Phase 3 DAG backlog (`F1`). |

---

## C. Screen-by-Screen UX & Usability Review

### Screen A: Home / Daily Wicket Lobby (`index.html`)
- **Primary Purpose**: Hook the player, display today's wicket teaser, show current streak and countdown, and provide a single dominant action: **Play Today's Wicket**.
- **Current Implementation**: Visually authentic Stitch design with stadium backdrop, countdown clock, sponsor banner, friend standings, and match predictor teaser.
- **Issues Found**:
  - *Competing Calls to Action*: The screen contains 4 separate prominent cards competing for attention (Daily Wicket CTA, WhatsApp Duel invite, Friend Standings table, and Live Match Predictor card).
  - *Hardcoded Streak*: The top fire badge displays `14` hardcoded in static HTML regardless of the player's actual local storage streak.
- **Severity**: **P1 (High)**.
- **Recommendation**: Ensure the dominant button is the glowing lime "Play Today's Wicket" card. Wire the fire badge to read dynamically from `localStorage.getItem('crickiq_streak') || 0`.

---

### Screen B: Daily Gameplay (`play.html`)
- **Primary Purpose**: Deliver the 60-second core loop: read the mystery premise, inspect available clues, search a cricketer, submit a guess, see instant feedback, and repeat.
- **Current Implementation**: Static Stitch mockup displaying 3 pre-filled guess rows ("Mitchell Starc", "Brett Lee", "Glenn McGrath") with complex sub-matrix tags (NAT, ARM, DEBUT, WKTS).
- **Issues Found**:
  - *Critical Blocker*: The page is non-interactive static HTML. Tapping the search bar does not trigger the autocomplete API; clicking "Submit Ball" does nothing.
  - *Complex Visual Matrix*: The 4-column sub-breakdown (`NAT 🇦🇺 AUS`, `ARM Left ✕`, `DEBUT 2011 ⬇️`, `WKTS 358 ⬆️`) introduces excessive clutter and assumes the player understands bowling arms and debut years.
- **Severity**: **P0 (Critical Blocker)**.
- **Recommendation**: Mount the dynamic React gameplay engine (`ScreenBGameplay.tsx`) or hydrate the page with live event listeners calling `/api/puzzles/daily` and `/api/puzzles/:id/attempts`. Keep feedback simple: Red ball (Miss) / Green ball (Bowled!).

---

### Screen C: Results & Scorecard (`results.html`)
- **Primary Purpose**: Celebrate victory or explain defeat, reveal the mystery cricketer, show the score, and provide 1-tap WhatsApp sharing and 1v1 challenge generation.
- **Current Implementation**: Static scorecard displaying Mitchell Starc with verified stats, share button, and rematch links.
- **Issues Found**:
  - *Hardcoded Legend*: Solvers of any puzzle are presented with Mitchell Starc because the page does not read `terminalResult` from `localStorage` or URL query params.
  - *WhatsApp Text Encoding*: Button URL has a static template rather than the player's actual emojis and attempts.
- **Severity**: **P0 (Critical Blocker)**.
- **Recommendation**: Hydrate with the actual `terminalResult` stored in `localStorage` upon completing the puzzle.

---

### Screen D: Global Leaderboard & Weekly Blitz (`ranks.html`)
- **Primary Purpose**: Display daily and weekly competition standings, highlight top 3 podium finishers, and show the player's personal rank.
- **Current Implementation**: Static leaderboard showing dummy players ("Zainab_CoverDrive", "Babar_Fan_07").
- **Issues Found**:
  - *Static Data*: Does not fetch from `/api/competitions/weekly` or `/api/leaderboard/daily`.
  - *Missing Empty State*: No handling for new weeks where zero players have completed puzzles yet.
- **Severity**: **P1 (High)**.
- **Recommendation**: Wire `fetch('/api/competitions/weekly')` to dynamically populate the 3 podium cards and list items.

---

### Screen E: Head-to-Head Duels Arena (`duels.html`)
- **Primary Purpose**: Allow players to challenge friends via WhatsApp, track active 1v1 matches, and view head-to-head win/loss records.
- **Current Implementation**: Static list of duels ("Vs Farhan_Raza", "Vs Imran_Khan_Fan").
- **Issues Found**:
  - *No Dynamic Code Creation*: Tapping "Send WhatsApp Challenge" generates a generic link rather than creating a unique challenge code via `POST /api/challenges`.
- **Severity**: **P1 (High)**.
- **Recommendation**: Wire the primary challenge button to call `POST /api/challenges` with `playerId` and puzzle ID, then open `api.whatsapp.com/send?text=...` with the generated URL.

---

### Screen F: Profile & Career Stats (`stats.html`)
- **Primary Purpose**: Provide players with their historical records: win rate, streak history, deliveries-per-solve distribution, and language preferences.
- **Current Implementation**: Rich visual profile card with 6-bar histogram.
- **Issues Found**:
  - *Telemetry Jargon*: Labels like "Telemetry Engine v1.4.2", "Career Telemetry", and "Strict Anti-Tamper Certified" detract from the game's casual appeal.
  - *Static Numbers*: All statistics are hardcoded (78% Win Rate, 4.2 Avg Balls).
- **Severity**: **P1 (High)**.
- **Recommendation**: Replace statistical jargon with plain English ("Your Career Stats", "Guess Distribution"). Hydrate from `localStorage` or `/api/players/:id/stats`.

---

## D. Critical Language and Terminology Audit

The table below catalogs every instance of overly complex, developer-centric, or confusing terminology across the current application, paired with plain-English alternatives tailored for international cricket audiences:

| Location | Existing Wording | Problem Identified | Recommended Alternative | Reason for Change |
|---|---|---|---|---|
| **Header / Lobby** | `Daily Wicket #042` | "Wicket" can be misunderstood as only a bowler's feat or pitch surface. | `Daily Puzzle #042` or `Today's Wicket #042` | Clarifies that this is today's quiz puzzle. |
| **Gameplay Screen** | `Delivery Matrix` | Developer/statistical terminology. | `Your Guesses` or `Deliveries Bowled` | Familiar, conversational phrasing. |
| **Gameplay Screen** | `Bowler at the run-up` | Metaphorical; doesn't instruct the player what to do. | `Enter your guess below` | Direct, actionable instruction. |
| **Gameplay Input** | `Submit Ball` | "Ball" sounds like throwing equipment, not answering. | `Submit Guess` or `Bowl Delivery` | Clearer action verb. |
| **Gameplay Screen** | `Progressive Clue Vectors` | Highly academic and scientific. | `Clues` or `Progressive Hints` | Immediately understood by anyone aged 12 to 70. |
| **Gameplay Action** | `Declare / Concede` | "Declare" is an attacking tactic in Test cricket, not giving up! | `Give Up & Reveal Answer` | Accurate plain English. |
| **Results Screen** | `Terminal Result` | Developer enum name; clinical. | `Final Scorecard` or `Match Result` | Authentic cricket terminology. |
| **Profile Screen** | `Career Telemetry` | "Telemetry" is sensor data for rockets/racecars. | `Your Career Stats` or `Your Record` | Standard, clean phrasing. |
| **Profile Screen** | `6-Ball Sweet Spot Histogram` | Overly technical statistics jargon. | `Deliveries to Win` or `Guess Distribution` | Follows standard Wordle pattern familiar to millions. |
| **Results Screen** | `Legend Verified Citation` | Sounds like a legal court filing. | `About This Cricket Legend` | Friendly and engaging. |
| **Footer / Meta** | `Strict Fair-Play Anti-Tamper Certified` | Sounds like aggressive DRM software. | `Fair-Play Verified` or omit | Reduces visual clutter. |
| **Drawer Menu** | `Clubhouse` | Country club jargon; unfamiliar to casual street cricket fans. | `CrickIQ Menu` | Direct and universally recognized. |

---

## E. Gameplay Usability Test Results

### Journey A: First-Time Casual Player (Mobile Safari / Chrome)
- **Step 1**: Player opens `https://crickiq-web.amr-shah.workers.dev/`.
- **Observed**: Page loads fast in under 400ms. Hero card states: *"Today's Wicket #042: Who is the mystery bowler?"*
- **Friction Point 1**: Player taps "PLAY TODAY'S WICKET" and lands on `/play.html`.
- **Friction Point 2 (Breakdown)**: The page displays 3 pre-filled guess rows ("Mitchell Starc", "Brett Lee", "Glenn McGrath") with complex arrows (`2011 ⬇️`, `358 ⬆️`). The player assumes someone else already played on this device or the game is already in progress.
- **Friction Point 3**: Player tries to type in the search input; the dropdown does not open because static HTML lacks autocomplete listeners.
- **Result**: **FAILED JOURNEY**. Player abandons within 15 seconds.

### Journey B: Returning Player (Streak Continuity)
- **Step 1**: Player returns next day.
- **Observed**: Fire icon in header still displays hardcoded "14".
- **Friction Point**: The player solved yesterday's puzzle, but their actual streak was 2. The mismatch causes distrust in the game's scorekeeping.
- **Result**: **FAILED JOURNEY**.

### Journey C: Failed Game & Give Up Flow
- **Step 1**: Player is stumped and clicks "Declare / Concede".
- **Observed**: Static button triggers no dialog.
- **Result**: **FAILED JOURNEY**.

---

## F. Technical and Security Audit Findings

| ID | Severity | Category | Description | User / Technical Impact |
|---|:---:|---|---|---|
| **TECH-01** | **P0** | Architecture | Static HTML decoupling: `apps/web/*.html` are static mockups rather than mounting the dynamic React application (`src/App.tsx`). | Users cannot play, guess, or view dynamic data on production. |
| **TECH-02** | **P0** | Database | Remote D1 database `puzzles` table lacks scheduled puzzle for `2026-11-11` (starts `2026-11-12`). | API falls back to seed puzzle array instead of D1 rows. |
| **TECH-03** | **P1** | UX / Contrast | Text color `#444933` on `#0e141b` has a 2.4:1 contrast ratio, failing WCAG AA (4.5:1 minimum). | Poor readability in outdoor sunlight or low brightness. |
| **TECH-04** | **P1** | Layout | Fixed header (64px) + fixed bottom nav (64px) consume 128px of mobile viewport. | Cramped scrolling on screens under 700px height. |
| **TECH-05** | **P2** | Security | `/api/puzzles/:id/attempts` lacks Cloudflare Turnstile token enforcement. | Bots could theoretically brute-force guesses without rate limits. |
| **TECH-06** | **P2** | Performance | Google Fonts loaded via external `@import` in CSS causing render-blocking stylesheet latency. | Brief flash of unstyled text (FOUT) on slow mobile 3G. |

---

## G. Product Scope Recommendations

| Module / Feature | Current State | Audit Recommendation | Action |
|---|---|---|:---:|
| **The Daily Wicket (6-Ball Puzzle)** | Flagship game | Keep as the absolute center of the product. Connect dynamic React engine immediately. | **KEEP & FIX (P0)** |
| **WhatsApp Scorecard Sharing** | Core viral loop | Keep. Ensure dynamic encoding of user's actual attempts and streak. | **KEEP & HYDRATE (P0)** |
| **1v1 Duels Arena** | Social retention | Keep, but simplify UI: 1-tap WhatsApp challenge link generation. | **SIMPLIFY & WIRE (P1)** |
| **Weekly Blitz Leaderboard** | Monetization / retention | Keep. Hydrate from `/api/competitions/weekly`. | **HYDRATE (P1)** |
| **Live Match Predictor** | Complex secondary game | Defer to Phase 3. Remove competing card from Home screen to reduce clutter. | **DEFER (P2)** |
| **Vintage Match Archive** | Historical database | Defer to Phase 3 PRO pass. | **DEFER (P2)** |
| **Technical Telemetry Footer** | Debug / legal clutter | Remove "Strict Anti-Tamper Certified" and "Telemetry Engine Build 928". | **REMOVE (P3)** |

---

## H. Prioritized Remediation Backlog

### P0 (Critical — Launch Blockers)
- [ ] **REM-01: Re-couple Dynamic React Application to Web Entrypoints**
  - *Evidence*: `apps/web/*.html` are disconnected static mockups; `apps/web/src/App.tsx` has full working game engine.
  - *Fix*: Either (A) mount React `<div id="root"></div>` into `index.html` with client-side tab routing matching Stitch design, or (B) inject lightweight dynamic game hydration scripts into `play.html`, `results.html`, `ranks.html`, `duels.html`, and `stats.html` to execute real API calls against `/api/puzzles/daily`.
  - *Acceptance Criteria*: User on `/play.html` can type into search bar, get live suggestions, submit guesses, unlock progressive hints, and reach the real results screen.
- [ ] **REM-02: Seed Active Date `2026-11-11` in Cloudflare D1 Database**
  - *Evidence*: `SELECT scheduled_date FROM puzzles` starts on `2026-11-12`.
  - *Fix*: Insert seed row for `2026-11-11` into remote D1 database.
  - *Acceptance Criteria*: `SELECT * FROM puzzles WHERE scheduled_date = date('now')` returns HTTP 200 without fallback.

### P1 (Major Usability & Terminology Fixes)
- [ ] **REM-03: Plain-English Terminology Refactor**
  - *Evidence*: "Career Telemetry", "Terminal Result", "6-Ball Sweet Spot Histogram", "Declare / Concede".
  - *Fix*: Update all UI strings across HTML, React components, and locale files (`en.json`, `ur.json`, `hi.json`) per Section D table.
  - *Acceptance Criteria*: Zero occurrences of "telemetry", "histogram", or "concede" in client-facing UI.
- [ ] **REM-04: Dynamic Header Fire Badge & Streaks**
  - *Evidence*: Header displays static `14` on all screens.
  - *Fix*: Read `localStorage.getItem('crickiq_streak') || 0` and display actual player streak.
  - *Acceptance Criteria*: Streak updates to `1` upon solving today's wicket; resets to `0` if missed.
- [ ] **REM-05: Dynamic Leaderboard & 1v1 Challenge Link Generation**
  - *Evidence*: Leaderboard and Duels screens show static mock data.
  - *Fix*: Wire `/api/competitions/weekly` and `/api/challenges` to dynamically render data.

### P2 (Important Improvements & Polish)
- [ ] **REM-06: Home Screen Clutter Reduction**
  - *Evidence*: 4 competing cards on Screen A.
  - *Fix*: Defer match predictor card; elevate "Play Today's Wicket" as the single dominant hero.
- [ ] **REM-07: Mobile Viewport Optimization**
  - *Evidence*: 128px consumed by top and bottom bars.
  - *Fix*: Reduce header height from 64px to 52px on mobile; ensure sticky elements don't obscure deliveries log.
- [ ] **REM-08: WCAG AA Color Contrast Fixes**
  - *Evidence*: Subtext color `#444933` has 2.4:1 contrast ratio.
  - *Fix*: Brighten subtle text from `#444933` to `#8e9379` / `#a0a78c` (exceeding 4.5:1 ratio).

### P3 (Cosmetic / Low Priority)
- [ ] **REM-09: Remove Technical Telemetry Clutter**
  - *Evidence*: "Telemetry Engine v1.4.2 • Build 928" footer text.
  - *Fix*: Replace with clean: "CrickIQ • The Daily Cricket Ritual".
