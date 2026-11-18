# Feature Specification: 003 — Player Identity, Account Progression, and Consolidated Session

**Feature Branch**: `revamp/platform-foundation` (Tracked in `specs/003-player-identity-and-progression/`)  
**Created**: 18 November 2026  
**Status**: Ready for Review / P1 Baseline  
**Governing Documents**:
- [`docs/platform-revamp/README.md`](file:///e:/Alamia/crickame.com/docs/platform-revamp/README.md)
- [`docs/platform-revamp/DAG.md`](file:///e:/Alamia/crickame.com/docs/platform-revamp/DAG.md) (Tasks P1-07 & P1-15)
- [Project Constitution](file:///e:/Alamia/crickame.com/.specify/memory/constitution.md)

---

## 1. Identity Architecture & Account Model (P1-07)

### 1.1 Canonical Internal Player ID
- Every player in the GamePad platform is identified by an internal, immutable UUID (e.g. `gp_usr_9f8b2c4e1a`).
- **Identity Invariant:** The canonical GamePad player ID is internal to GamePad. External identity provider identifiers (such as Google `sub`, email, or phone numbers) MUST NOT serve as internal primary keys. External accounts are linked as auth provider credentials on the player record.

### 1.2 Authentication Lifecycle & Guest Conversion
1. **First-Time Visitors (Guest State):**
   - Immediate guest identity issued on first interaction (`guest_<random6>`) stored in client `localStorage`.
   - Guest players can play single-player puzzles and explore the platform immediately.
2. **Permanent Account Linking (Google OAuth 2.0):**
   - Google Sign-In is the default and required account path for competitive multiplayer, persistent records, and leaderboard podiums.
   - **Zero Streak Loss Invariant:** When a guest logs in with Google, the server atomically transfers all guest puzzle completions, streaks, and wallet credits to the authenticated player profile in a single D1 transaction.
   - If an existing Google-linked account already exists, the server reconciles records by taking the maximum streak and merging historical solve entries.

### 1.3 Account Recovery & Device Handoff
- Transfer tokens generated via `/api/migration/token` allow migrating game states between browsers or devices via QR code / PIN.
- Signing in with Google on any new device automatically restores all streaks, badges, achievements, and wallet balances.

---

## 2. Minimal-API & Consolidated Session Hydration (P1-07, P1-15)

### 2.1 The Central Session Invariant
Read APIs for the multi-screen player PWA MUST NOT produce network round-trip waterfalls. A single edge request to `GET /api/session` hydrates all screens (`index.html`, `play.html`, `ranks.html`, `duels.html`, `stats.html`).

```mermaid
sequenceDiagram
  autonumber
  participant Client as Web PWA (session-store.js)
  participant Edge as Cloudflare Worker (GET /api/session)
  participant DB as Cloudflare D1 (Batch Query)

  Client->>Edge: GET /api/session (Headers: X-Player-ID, Authorization)
  activate Edge
  Note over Edge,DB: Single atomic D1 batch query (<20ms)
  Edge->>DB: db.batch([select player, streaks, wallet, today_status, leaderboard])
  DB-->>Edge: [player_row, streak_row, wallet_row, today_matrix, podium_rows]
  Edge-->>Client: 200 OK (Unified JSON Session State)
  deactivate Edge
  Client->>Client: Dispatch 'gamepad-session-synced' (All views render instantly)
```

### 2.2 Unified Session Payload Structure
The consolidated endpoint returns:
- `serverTimeUTC`: Canonical server UTC timestamp and countdown to midnight UTC drop.
- `player`: Internal ID, nickname, avatar, level, ELO rating, streaks, and preferences.
- `platform`: Today's completion matrix across all 7 platform daily games, platform daily streak, and Grand Slam completion status.
- `wallet`: Play credit balance, lifetime earned, and lifetime spent.
- `leaderboard`: Current weekly championship standing, podium top 3, and user percentile rank.
- `badges` & `achievements`: Unlocked accomplishments and progress toward targets.

---

## 3. Progression, Streaks & Leaderboard Engine (P1-15)

### 3.1 Streaks Engine
- **Game-Specific Streak:** Consecutive calendar days with a solve in a specific game (e.g. GridLock streak, Daily Flip streak).
- **Platform Daily Streak:** Maintained by completing at least 1 platform game per UTC day.
- **Grand Slam Streak:** Consecutive calendar days on which the player achieved a Grand Slam (solved *all* daily games on that day).
- **Grace Window & Reset:** Evaluated strictly at 00:00 UTC. If no game is completed between 00:00 and 23:59 UTC, the active streak resets to 0 while `max_streak` is permanently recorded.

### 3.2 Weekly Championship Podium
- Leaderboard scores accumulate across all games played within the ISO week (Monday 00:00 UTC to Sunday 23:59 UTC).
- **Championship Podium:** The top 3 ranked players receive Gold, Silver, and Bronze podium highlights on `/ranks.html`.
- Ties broken deterministically by total solve speed (cumulative time elapsed across winning games).

---

## 4. User Stories & Acceptance Scenarios

### User Story 1 — Guest to Google Account Linking (P1-07)
**As a** player who solved today's daily puzzle as a guest,  
**I want to** sign in with Google,  
**So that** my solve, streaks, and stats are safely saved without resetting to 0.

- **Scenario 1.1 (Seamless Upgrade):**
  - **Given** a guest player with a 1-day streak and 1 solved puzzle,
  - **When** they click "Sign In with Google" and authenticate,
  - **Then** the server associates the existing progress with their permanent player UUID and returns HTTP 200 with the streak intact.

### User Story 2 — Single Central Session Hydration (P1-15)
**As a** mobile player on a cellular connection,  
**I want** my stats, streaks, and ranks to load instantly in a single request,  
**So that** I don't see jarring layout shifts or cascading spinners across tabs.

- **Scenario 2.1 (Sub-20ms Hydration):**
  - **Given** the app launches,
  - **When** the client initiates `GET /api/session`,
  - **Then** the response is returned in <20ms and all 5 navigation tabs are fully hydrated.

---

## 5. Functional Requirements Summary

- **FR-IDN-001**: System MUST generate an internal, immutable UUID for every player; Google OAuth subject MUST NOT be used as the internal primary key.
- **FR-IDN-002**: System MUST atomically merge guest game completions, streaks, and credits upon Google authentication.
- **FR-IDN-003**: `GET /api/session` MUST execute in a single D1 atomic batch query returning unified player, streak, wallet, and leaderboard state.
- **FR-IDN-004**: Streaks MUST be evaluated against UTC calendar dates at 00:00 UTC.
- **FR-IDN-005**: Championship Podium MUST rank players by weekly composite score with solve-time tiebreakers.
