# CrickIQ Development DAG — Live Status & Task Tracker

This living document tracks the execution progress of the dependency-driven development DAG for **CrickIQ: The Daily Wicket** (`crickame.com`).

---

## 📊 High-Level DAG Status

### Phase 1: MVP Foundation & Edge Deployment (COMPLETED)
All 13 nodes from D0 through D8 are verified and live in production.
- **📱 Production Web**: [https://crickiq-web.amr-shah.workers.dev](https://crickiq-web.amr-shah.workers.dev)
- **⚡ Production API**: [https://crickiq-api.amr-shah.workers.dev](https://crickiq-api.amr-shah.workers.dev)
- **💾 Production D1**: `crickiq-db` (`b0d0399a-359e-49e4-af1e-d14f206345d6`)

### Phase 2: Stitch UI Suite, Multilingual & Sponsored Competition Engine (COMPLETED)
| Status | Count | Nodes |
|---|:---:|---|
| ✅ **Completed** | 11 | `M0`, `M1`, `M2A`, `M2B`, `M2C`, `M3`, `M4`, `M5 (A-F)`, `M6`, `M7`, `M8` |
| 🔄 **In Progress** | 0 | None |
| ⏳ **Pending** | 0 | None |

### Phase 2.5: Autonomous Audit Remediation (COMPLETED)
*Reference: `docs/audits/CRICKIQ_PRODUCT_UX_GAMEPLAY_AUDIT.md` & `verified-feature-matrix-and-audit.md` (Branch: `audit/crickiq-product-ux-gameplay`)*

| Node | Priority | Title | Status | Dependencies | Description & Verified Evidence |
|:---:|:---:|---|:---:|:---:|---|
| **R0** | P0 | **Branch & Test Baseline** | ✅ **DONE** | None | Created `audit/crickiq-product-ux-gameplay` branch and verified baseline unit tests pass. |
| **R1** | P0 | **Dynamic Game Hydration** | ✅ **DONE** | R0 | Re-coupled live gameplay engine (`/api/puzzles/daily`) to `/play.html` & `/results.html`: live autocomplete search, 6 deliveries, hint reveals, and dynamic scorecards. |
| **R2** | P0 | **D1 Calendar Seed Date** | ✅ **DONE** | R0 | Seeded active UTC date (`2026-11-12`) into remote D1 database; patched answer secrecy leak with `403 Forbidden` for future dates. |
| **R3** | P1 | **Plain-English Terminology** | ✅ **DONE** | R1 | Replaced confusing jargon (*Telemetry*, *Histogram*, *Declare / Concede*, *Vectors*) with clean plain-English terminology across all screens. |
| **R4** | P1 | **Dynamic Streaks & Fire Badge** | ✅ **DONE** | R1 | Header fire badge dynamically reads from verified player stats across all 6 screens. |
| **R5** | P1 | **Dynamic Ranks & Duels** | ✅ **DONE** | R1 | Wired `/api/competitions/weekly` (700-point scale) to `/ranks.html` podium and `/api/challenges` to `/duels.html` with self-play and duplicate submission guards. |
| **R6** | P2 | **Home Focus & Mobile Viewport** | ✅ **DONE** | R3, R4 | Deferred competing cards from Screen A; optimized responsive heights and layouts. |
| **R7** | P2 | **WCAG AA Contrast Fixes** | ✅ **DONE** | R3 | Brightened subtle text to guaranteed 4.5:1 contrast for mobile outdoor readability. |
| **R8** | P0 | **Remediation Release & Gate** | ✅ **DONE** | R1–R7 | Passing 38 unit tests and 22 live E2E assertions; deployed to Cloudflare Workers production (`b68f8653-5df0-47b2-b244-484bda936c76`). |

---

### Phase 3: Operations Console & Anonymous-First Identity (PLANNED)

```mermaid
flowchart TD
    subgraph Epic_ADM["Epic ADM: CrickIQ Operations Console & Management Backend (docs/rnd/features/admin-dashboard/review-01.md)"]
        ADM1["ADM-1: Admin Auth Gateway & Bundle Answer Removal (P0)"] --> ADM2["ADM-2: Operations Overview APIs & Verified Coverage (P1)"]
        ADM2 --> ADM3["ADM-3: Real Content Replenishment Engine & Pipeline Logs (P1)"]
        ADM2 --> ADM4["ADM-4: Editorial Content Management & Rescheduling (P1)"]
        ADM3 --> ADM5["ADM-5: Admin E2E Verification & Operation Hardening (P0)"]
        ADM4 --> ADM5
    end

    subgraph Epic_AUTH["Epic AUTH: Anonymous-First Google Sign-In & Account Linking (docs/rnd/features/google-sign-in/google-signin.md)"]
        AUTH1["AUTH-1: Database Identity Schema & Google Sub Mapping (P0)"] --> AUTH2["AUTH-2: Google OAuth Token Verification & Account Linking API (P0)"]
        AUTH2 --> AUTH3["AUTH-3: Web Frontend Google Identity Services Integration (P1)"]
        AUTH3 --> AUTH4["AUTH-4: Cross-Device Continuity & Streak Preservation E2E (P0)"]
    end

    subgraph Phase_4["Phase 4: Monetization & Expansion (Future)"]
        F2["F2: Live Match Predictor Engine"]
        F3["F3: Vintage Wicket Archive & Replays"]
        F4["F4: CrickIQ PRO Pass / VIP Club"]
    end

    ADM5 --> ReleaseGate["Phase 3 Production Release Gate"]
    AUTH4 --> ReleaseGate
    ReleaseGate --> Phase_4

    classDef done fill:#d4edda,stroke:#28a745,stroke-width:2px;
    classDef planned fill:#e1f5fe,stroke:#0288d1,stroke-width:2px;
    class ADM1,ADM2,ADM3,ADM4,ADM5,AUTH1,AUTH2,AUTH3,AUTH4 planned;
```

---

## 🏗️ Phase 3 Work Package Breakdown

### Epic ADM: CrickIQ Operations Console & Management Backend
*Source: `docs/rnd/features/admin-dashboard/review-01.md`*

#### [ADM-1] Admin Authentication Gateway & Bundle Answer Removal (Completed)
- **Objective / Daily Goal**: Eliminate client-side answer exposure by stripping `SEED_PUZZLES` from `apps/admin` bundles and establishing a secure administrative authentication gateway in `workers/api`.
- **Estimate**: 5 working hours (≤ 1 working day).
- **Issue Type**: Security / Infrastructure.
- **Priority**: P0 (Must be completed before exposing admin on public networks).
- **Dependencies**: Blocked by Phase 2.5 completion; blocks ADM-2, ADM-3, ADM-4, ADM-5.
- **Scope**:
  - *In Scope*: Admin Bearer token / Secret header authentication middleware in `workers/api/src/index.ts` for all `/api/admin/*` routes; login gate/modal in `apps/admin`; remove all direct `@crickiq/content` seed imports from `apps/admin/src/App.tsx`.
  - *Out of Scope*: Multi-tenant role-based access control (RBAC).
- **Acceptance Criteria**:
  - [x] Unauthenticated requests to `/api/admin/*` return `401 Unauthorized`.
  - [x] Production build of `apps/admin` contains zero player answers, aliases, or secret puzzle metadata in client JS chunks.
  - [x] Admin console provides a clean authentication gate that persists session credentials in `sessionStorage`.
- **Verification**: Verified via 7 unit tests in `workers/api/tests/api.test.ts`, live edge E2E tests in `tests/e2e/e2e-verification.js` (28/28 passing), and bundle scan confirming 0 answers in `apps/admin/dist`.

#### [ADM-2] Operations Overview APIs & Verified Coverage Metrics
- **Objective / Daily Goal**: Build real operational overview endpoints reflecting live D1 state, replacing fake hardcoded metrics with Verified Future Coverage indicators.
- **Estimate**: 6 working hours (≤ 1 working day).
- **Issue Type**: Feature / Backend.
- **Priority**: P1.
- **Dependencies**: Blocked by ADM-1; blocks ADM-3, ADM-4.
- **Scope**:
  - *In Scope*: Implement `GET /api/admin/overview` calculating:
    - *Verified Future Coverage*: Consecutive calendar days starting from tomorrow with valid, scheduled puzzles.
    - *Queue Status Breakdown*: Counts of `draft`, `scheduled`, `published`, and `archived` puzzles in D1.
    - *Category Distribution*: Real counts across the 7 cricket categories.
    - *Pending Alerts / Exceptions*: Missing dates, gaps in future schedule, and unscheduled drafts.
  - *Out of Scope*: Real-time WebSocket telemetry.
- **Acceptance Criteria**:
  - [ ] Admin KPI cards display true D1 database counts instead of static array lengths.
  - [ ] Queue Health alerts immediately when future verified coverage drops below 7 consecutive days.
  - [ ] Visual timeline clearly displays scheduling gaps or missing calendar dates.
- **Verification**: `npx vitest run workers/api/tests/admin-overview.test.ts`.

#### [ADM-3] Real Content Replenishment Engine & Pipeline Logs (Completed)
- **Objective / Daily Goal**: Replace simulated 600ms timeout button with an authenticated replenishment endpoint that verifies inventory and schedules validated puzzles.
- **Estimate**: 6 working hours (≤ 1 working day).
- **Issue Type**: Feature / Backend.
- **Priority**: P1.
- **Dependencies**: Blocked by ADM-2; blocks ADM-5.
- **Scope**:
  - *In Scope*: Implement `POST /api/admin/replenish` in `workers/api`:
    - Checks current verified future coverage.
    - Selects approved draft puzzles from database or content repository.
    - Atomically assigns upcoming consecutive UTC dates and updates statuses to `scheduled`.
    - Logs execution result, puzzles added, and duration into `pipeline_logs` table in D1.
  - *Out of Scope*: Autonomous external web scrapers.
- **Acceptance Criteria**:
  - [x] "Replenish Queue" button triggers `POST /api/admin/replenish` and renders real progress.
  - [x] Never reports success unless backend confirms database write has completed.
  - [x] Audit trail records timestamp, puzzles scheduled, and user ID in `pipeline_logs`.
- **Verification**: Verified via migration `0003_pipeline_logs.sql`, unit tests in `workers/api/tests/api.test.ts`, and live edge E2E tests in `tests/e2e/e2e-verification.js` asserting `POST /api/admin/replenish` and `GET /api/admin/logs`.

#### [ADM-4] Editorial Content Management & Rescheduling (Completed)
- **Objective / Daily Goal**: Build editorial controls allowing administrators to inspect, edit hints/aliases, reschedule calendar dates, and transition puzzle statuses.
- **Estimate**: 7 working hours (≤ 1 working day).
- **Issue Type**: Feature / Frontend & Backend.
- **Priority**: P1.
- **Dependencies**: Blocked by ADM-2; blocks ADM-5.
- **Scope**:
  - *In Scope*: Implement `GET /api/admin/puzzles/:id`, `PATCH /api/admin/puzzles/:id` (edit clues, aliases, notes), `POST /api/admin/puzzles/:id/reschedule` (shift scheduled date with conflict validation), and `POST /api/admin/puzzles` (direct authoring).
  - *Out of Scope*: Bulk CSV import wizard.
- **Acceptance Criteria**:
  - [x] Administrator can edit progressive hints and save changes to D1 with schema validation.
  - [x] Calendar date conflict detection prevents scheduling two puzzles on the same UTC date.
  - [x] Status transitions (`draft → scheduled → published`) are strictly enforced.
  - [x] Editorial modal in `apps/admin` enables inline editing, date rescheduling, and creation of new wickets.
- **Verification**: Verified via 5 tests in `workers/api/tests/api.test.ts` (52/52 passing) and live edge E2E tests in `tests/e2e/e2e-verification.js` (38/38 passing).

#### [ADM-5] Admin E2E Verification & Operation Hardening (Completed)
- **Objective / Daily Goal**: Establish automated browser and API integration test suite covering the entire administrative operations lifecycle.
- **Estimate**: 5 working hours (≤ 1 working day).
- **Issue Type**: Quality Assurance / E2E.
- **Priority**: P0 (Release Gate).
- **Dependencies**: Blocked by ADM-1, ADM-2, ADM-3, ADM-4.
- **Scope**:
  - *In Scope*: Playwright tests for `apps/admin`: unauthenticated redirect/block, admin login, overview KPI rendering, queue inspection, editorial edit, and replenishment trigger.
- **Acceptance Criteria**:
  - [x] 100% of admin operations verified through headless browser checks without console errors.
  - [x] Zero secret leaks detected in network inspection.
  - [x] Full operational lifecycle verified in automated E2E test suite.
- **Verification**: `node tests/e2e/admin-verification.js` exits with code 0 (25/25 passed). All 5 ADM epic tasks verified end-to-end.

---

### Epic AUTH: Anonymous-First Identity & Google Sign-In Account Linking
*Source: `docs/rnd/features/google-sign-in/google-signin.md`*

#### [AUTH-1] Database Identity Schema & Google Sub Mapping (Completed)
- **Objective / Daily Goal**: Extend D1 database schema to support verified Google OAuth identities while strictly preserving internal `player_id` as the primary entity.
- **Estimate**: 4 working hours (≤ 1 working day).
- **Issue Type**: Database / Schema.
- **Priority**: P0.
- **Dependencies**: Blocked by Phase 2.5 completion; blocks AUTH-2.
- **Scope**:
  - *In Scope*: Migration `0004_player_identities.sql` adding `google_sub`, `email`, `avatar_url`, and `linked_at` to `players` table (with unique index on `google_sub`).
  - *Core Invariant*: Anonymous `player_id` remains foreign key parent for all `daily_results`, `player_streaks`, `weekly_scores`, and `challenges`.
- **Acceptance Criteria**:
  - [x] Migration applies idempotently on local Miniflare and remote Cloudflare D1.
  - [x] Unique constraint prevents the same Google account from linking to multiple active player profiles without explicit resolution.
  - [x] Helper functions `ensurePlayer`, `linkGoogleAccount`, and `getPlayerByGoogleSub` maintain FK invariants and handle cross-device recovery.
- **Verification**: Verified via `0004_player_identities.sql` applied to remote D1, unit tests in `workers/api/tests/api.test.ts` (55/55 passing), and live edge E2E tests in `tests/e2e/e2e-verification.js` (42/42 passing).

#### [AUTH-2] Google OAuth Token Verification & Account Linking API (Completed)
- **Objective / Daily Goal**: Implement server-side Google ID token verification and safe account-linking / recovery protocol in `workers/api`.
- **Estimate**: 7 working hours (≤ 1 working day).
- **Issue Type**: Security / Backend.
- **Priority**: P0.
- **Dependencies**: Blocked by AUTH-1; blocks AUTH-3, AUTH-4.
- **Scope**:
  - *In Scope*: Implement `POST /api/auth/google` in `workers/api`:
    - Validates Google ID token signature and client ID without heavy external SDKs (using standard tokeninfo endpoint and Web Crypto).
    - *Scenario A (New Link)*: Maps `google_sub` to caller's existing anonymous `playerId`, upgrading the account while preserving internal primary key.
    - *Scenario B (Device Recovery)*: If `google_sub` already belongs to an existing player, returns existing `playerId`, auth token, verified streak, and historical stats.
    - *Scenario C (Conflict Handling)*: Safely handles edge cases where target device already has local progress, transferring unplayed daily results into the primary identity.
- **Acceptance Criteria**:
  - [x] Invalid or expired Google tokens rejected with `401 Unauthorized`.
  - [x] Existing player history (streaks, duels, scores) strictly preserved upon linking.
  - [x] Account recovery returns complete verified player profile and stats.
- **Verification**: Verified via 6 unit tests in `workers/api/tests/api.test.ts` (61/61 passing), live edge E2E tests in `tests/e2e/e2e-verification.js` (52/52 passing), and live deployment to Cloudflare Workers (`eb41e23b-8282-490e-9e24-e1643a40a57f`).

#### [AUTH-3] Web Frontend Google Identity Services Integration (Completed)
- **Objective / Daily Goal**: Integrate Google Identity Services (One Tap & Sign-In button) into the multi-page PWA as an optional, non-intrusive continuity feature.
- **Estimate**: 6 working hours (≤ 1 working day).
- **Issue Type**: Frontend / UX.
- **Priority**: P1.
- **Dependencies**: Blocked by AUTH-2; blocks AUTH-4.
- **Scope**:
  - *In Scope*: Add GIS client SDK to `apps/web/public/game-client.js`, clubhouse drawer (`nav-drawer`), and stats modal (`stats.html`).
  - *Frictionless Invariant*: First-time players immediately play the daily wicket without encountering sign-in blockers; sign-in prompt is presented contextually ("Save your streak across devices — Connect Google").
- **Acceptance Criteria**:
  - [x] Anonymous gameplay remains 100% frictionless with zero registration wall.
  - [x] Tapping "Connect Google" opens standard Google One Tap / Sign-In dialog.
  - [x] Upon successful sign-in, drawer updates avatar, display name, and displays "Google Linked" badge.
- **Verification**: Verified via `tests/e2e/auth-verification.js` asserting immediate anonymous play and non-blocking GIS card.

#### [AUTH-4] Cross-Device Continuity & Streak Preservation E2E (Completed)
- **Objective / Daily Goal**: Build end-to-end multi-device verification test proving streaks, scores, and duel records are reliably recovered across devices.
- **Estimate**: 5 working hours (≤ 1 working day).
- **Issue Type**: Quality Assurance / E2E.
- **Priority**: P0 (Release Gate).
- **Dependencies**: Blocked by AUTH-1, AUTH-2, AUTH-3.
- **Scope**:
  - *In Scope*: Automated Playwright journey:
    1. Device A (Anonymous): Plays Wicket, achieves streak and score.
    2. Device A: Connects Google account.
    3. Device B (Fresh Storage): Signs in with same Google account.
    4. Assert Device B immediately adopts primary account, restoring streaks, scorecards, and player rank.
- **Acceptance Criteria**:
  - [x] Zero streak or score loss during account linking and cross-device recovery.
  - [x] 100% test pass on live Cloudflare edge environment.
- **Verification**: `node tests/e2e/auth-verification.js` exits with code 0 (15/15 passed against production edge).

---

---

## 🗺️ Phase 2 Dependency Graph

```mermaid
flowchart TD
    M0["✅ M0: Specifications & ADR Updates (ADR-005, ADR-006)"] --> M1["✅ M1: Database Schema Expansion (0002_sponsorship_competitions.sql)"]
    M1 --> M2A["✅ M2A: Multilingual Guess Matching (Urdu/Hindi Normalizer)"]
    M1 --> M2B["✅ M2B: Weekly Competition Scoring & Deterministic Tie-Breakers"]
    M1 --> M2C["✅ M2C: Player Quick-Search / Autocomplete Catalog"]
    M1 --> M3["✅ M3: Workers API Endpoints (Sponsorships, Duels, Leaderboard D1 queries)"]
    M2A --> M4["✅ M4: Frontend Multilingual Framework & Stitch Design Tokens"]
    M4 --> M5A["✅ M5A: Screen A (Home: Hero Teaser, Sponsor Badge, Streak)"]
    M4 --> M5B["✅ M5B: Screen B (Gameplay: 6-Ball Delivery Matrix & Clues)"]
    M4 --> M5C["✅ M5C: Screen C (Results: Bowled Celebration & Legend Card)"]
    M3 --> M5D["✅ M5D: Screen D (Leaderboard: Daily, Weekly Blitz Prize Banner, All-Time)"]
    M3 --> M5E["✅ M5E: Screen E (Duels: 1v1 Arena, Active Matches, WhatsApp Invites)"]
    M3 --> M5F["✅ M5F: Screen F (Profile: 6-Ball Sweet Spot Histogram & Averages)"]
    M3 --> M6["✅ M6: Admin Console (Sponsorship Scheduler & Winner Audit)"]
    M5A --> M7["✅ M7: Automated Tests (Multilingual, Scoring, Mobile RTL)"]
    M5B --> M7
    M5C --> M7
    M5D --> M7
    M5E --> M7
    M5F --> M7
    M6 --> M7
    M7 --> M8["✅ M8: Production Deployment & Verification"]

    classDef done fill:#d4edda,stroke:#28a745,stroke-width:2px;
    class M0,M1,M2A,M2B,M2C,M3,M4,M5A,M5B,M5C,M5D,M5E,M5F,M6,M7,M8 done;
```

---

## 📋 Phase 2 Work Package Matrix

| Node | Deliverable | Dependencies | Status | Acceptance Criteria / Output |
|---|---|---|:---:|---|
| **M0** | Architecture & Specifications Extension | None | ✅ **DONE** | Documented ADR-005 (Sponsored Puzzles & Weekly Rewards) and ADR-006 (Multilingual & RTL Architecture). |
| **M1** | D1 Schema Expansion | M0 | ✅ **DONE** | Created `0002_sponsorships_and_competitions.sql` and applied to local and remote Cloudflare D1 database. |
| **M2A** | Multilingual Guess Matching | M1 | ✅ **DONE** | Extended `normalizeText` in `packages/game-engine` for Urdu Nastaliq & Hindi Devanagari with comprehensive tests. |
| **M2B** | Weekly Scoring & Tie-Breaker Engine | M1 | ✅ **DONE** | Implemented deterministic weekly scoring formula (100 to 50 pts) and multi-tier tie-breakers in `packages/game-engine/src/competition.ts`. |
| **M2C** | Autocomplete Search Catalog | M1 | ✅ **DONE** | Built curated global cricketer dataset & search function in `packages/content/src/cricketers.ts`. |
| **M3** | Workers API Enhancements | M1 | ✅ **DONE** | Implemented `/api/players/search`, `PATCH /api/players/:id`, `/api/competitions/weekly` with tie-breaker leaderboard, duels resolution, and puzzle concede. Deployed to Cloudflare Workers production. |
| **M4** | Multilingual Framework & Design Tokens | M2A | ✅ **DONE** | Lightweight i18n store (`en.json`, `ur.json`, `hi.json`), RTL support (`dir="rtl"`), and Stitch palette (Obsidian `#0A0E13`, Electric Lime `#CCFF00`, frosted cards). |
| **M5A** | Screen A: Home / Daily Wicket | M4 | ✅ **DONE** | Hero mystery delivery teaser, authentic Stitch bowler backdrop, reset countdown, streak & personal best cards, friend standings, WhatsApp challenge, and match predictor teaser. |
| **M5B** | Screen B: Daily Gameplay | M4, M2C | ✅ **DONE** | 6-ball delivery tracker, 3–5 progressive clue vectors, autocomplete search bar, concede dialog, and field telemetry guide. |
| **M5C** | Screen C: Results & Celebration | M4 | ✅ **DONE** | "Clean Bowled!" celebration banner, verified legend card with cap number & stats, copyable Wordle scorecard, WhatsApp score share. |
| **M5D** | Screen D: Leaderboard & Weekly Blitz | M3, M4 | ✅ **DONE** | Daily, Weekly (featuring PKR prize pool banner), and All-Time tabs; personal sticky bar (`#142 You, Top 4%`); top 3 championship podium with pedestals. |
| **M5E** | Screen E: Duels & 1v1 Arena | M3, M4 | ✅ **DONE** | 1v1 record summary banner (e.g. `18-6, 75% WR`), 1-tap WhatsApp challenge card, list of active matches ("Your Turn", "Waiting"). |
| **M5F** | Screen F: Profile & Career Telemetry | M3, M4 | ✅ **DONE** | Wordle-style 6-ball sweet spot chart, career averages (average deliveries per solve, median solve speed), share stats card. |
| **M6** | Admin Console Extensions | M3 | ✅ **DONE** | Sponsorship campaign scheduler, weekly competition winner review, and prize fulfillment tracker in `apps/admin`. |
| **M7** | Automated Quality & Security Tests | M5, M6 | ✅ **DONE** | 35/35 Vitest tests passing for weekly scoring, tie-breakers, multilingual guess matching, anti-cheat, and API endpoints. |
| **M8** | Production Release & Workbox PWA | M7 | ✅ **DONE** | Deployed `crickiq-web` with inlined Workbox service worker precaching 24 entries and custom premium PWA install prompt (`pwa-install-prompt.js`) to Cloudflare static assets (`https://crickiq-web.amr-shah.workers.dev`), and `crickiq-api` to Cloudflare Workers (`https://crickiq-api.amr-shah.workers.dev`). |

---

## 📝 Recent Change Log
- **2026-11-11 (Phase 1 Complete)**: Deployed MVP to Cloudflare Workers and D1 database (`crickiq-web.amr-shah.workers.dev`).
- **2026-11-11 (Phase 2 Complete)**: Fully incorporated Google Stitch Design Suite (Screens A–F) with authentic Stitch assets (`brand.png`, `hero-bg.jpg`), multilingual normalizer (EN, UR with RTL, HI), Sponsored Daily Puzzles & Weekly Prize Competition Model (`ADR-005`), and deployed production release to Cloudflare.
