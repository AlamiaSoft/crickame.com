# Current Sprint State: Sprint 02 - Stitch UI Suite, Multilingual & Sponsored Competition Engine

**Current Phase:** `Phase 2 Complete / Live Production Edge Deployed`  
**Target Milestone:** Google Stitch Design Suite integration (Screens A–F), authentic brand & hero assets, Multilingual Normalization (EN, Urdu with RTL, Hindi), Sponsored Puzzles & Weekly Competition Engine (`ADR-005`, `ADR-006`), Cloudflare Workers & D1 Edge Production.  
**Branch:** `main`  
**Status:** Healthy / Production Live / All Phase 2 DAG Nodes Complete

---

## 1. Phase 2 Work Package Status

- [x] **M0**: Product specification & ADRs (`ADR-005` Sponsored Puzzles & Weekly Rewards, `ADR-006` Multilingual & RTL Architecture).
- [x] **M1**: D1 Schema Expansion (`0002_sponsorships_and_competitions.sql` applied to local and remote D1).
- [x] **M2A**: Multilingual Guess Matching (`packages/game-engine/src/matching.ts` with Urdu Nastaliq & Hindi Devanagari normalization).
- [x] **M2B**: Weekly Competition Scoring & Deterministic Tie-Breakers (`packages/game-engine/src/competition.ts`).
- [x] **M2C**: Curated Cricketer Autocomplete Catalog (`packages/content/src/cricketers.ts`).
- [x] **M3**: Workers API Enhancements deployed to Cloudflare Workers (`https://crickiq-api.amr-shah.workers.dev`).
- [x] **M4**: Multilingual Framework & Design Tokens.
- [x] **M5**: Full Google Stitch UI Suite connected with authentic assets (`brand.png`, `hero-bg.jpg`):
  - [x] **Screen A**: Flagship Home & Daily Wicket Lobby (`index.html`)
  - [x] **Screen B**: Daily Puzzle Gameplay & Clue Stack (`play.html`)
  - [x] **Screen C**: Results & Celebration Scorecard (`results.html`)
  - [x] **Screen D**: Global Leaderboard & 3-Tier Podium (`ranks.html`)
  - [x] **Screen E**: Head-to-Head Duels Arena (`duels.html`)
  - [x] **Screen F**: Career Stats & Identity Dossier (`stats.html`)
- [x] **M6**: Admin Console Extensions for Sponsor scheduling & Weekly competition winner audit (`apps/admin`).
- [x] **M7**: Automated Tests (35/35 Vitest tests passing in 481ms).
- [x] **M8**: Production Edge Release & Workbox PWA:
  - Deployed to Cloudflare static assets (`https://crickiq-web.amr-shah.workers.dev`).
  - Workbox PWA service worker with inlined runtime (`sw.js`), pre-caching 24 entries across all 6 screens and assets.
  - Premium PWA install prompt alert system (`pwa-install-prompt.js`) with Android/Chrome native prompt integration, iOS Safari step-by-step guidance, and drawer menu install triggers.

## 2. Phase 2.5 Autonomous Audit Remediation Status
*Reference Audit Report: `docs/audits/CRICKIQ_PRODUCT_UX_GAMEPLAY_AUDIT.md` & `verified-feature-matrix-and-audit.md`*

- [x] **R0**: Git Branch & Test Baseline (`audit/crickiq-product-ux-gameplay`).
- [x] **R1**: Dynamic Game Hydration (live autocomplete, real 6 deliveries, hint unlocks, dynamic scorecards).
- [x] **R2**: D1 Calendar Seed Date & Answer Secrecy Leak Patch (`403 Forbidden` for future dates).
- [x] **R3**: Plain-English Terminology Pass across all screens.
- [x] **R4**: Dynamic Header Fire Badge & Streaks.
- [x] **R5**: Dynamic 700-point Weekly Blitz Leaderboard & Friend Duels Mechanics.
- [x] **R6**: Mobile Viewport & Focus Optimization.
- [x] **R7**: WCAG AA Contrast Compliance.
- [x] **R8**: Production Release Gate & Verification (38 unit tests, 22 live E2E assertions passing).

---

## 3. Phase 3 Sprint Backlog (In Progress)

### Epic ADM: Operations Console & Admin Backend (Completed)
- [x] **ADM-1 (P0)**: Admin Authentication Gateway & Bundle Answer Removal (Verified zero answers in bundle; 401 gate).
- [x] **ADM-2 (P1)**: Operations Overview APIs & Verified Future Coverage Metrics (Implemented `/api/admin/overview`).
- [x] **ADM-3 (P1)**: Real Content Replenishment Engine & Pipeline Logs (Implemented D1 `pipeline_logs`, `POST /api/admin/replenish`, `GET /api/admin/logs`, and UI audit tab).
- [x] **ADM-4 (P1)**: Editorial Content Management, Hint Editing & Rescheduling (Implemented `/api/admin/puzzles/:id`, date conflict guard, and UI authoring modal).
- [x] **ADM-5 (P0)**: Admin E2E Verification & Operation Hardening Gate (25/25 automated tests passing; verified live in browser).

### Epic AUTH: Anonymous-First Identity & Google Sign-In Account Linking (Completed)
- [x] **AUTH-1 (P0)**: D1 Schema Migration `0004_player_identities.sql` (mapped to internal `player_id`, conditional unique index, `ensurePlayer` / `linkGoogleAccount` / `getPlayerByGoogleSub`).
- [x] **AUTH-2 (P0)**: Google OAuth Token Verification & Account Linking API (`POST /api/auth/google`, Scenarios A/B/C, 61/61 unit tests, 52/52 live E2E assertions).
- [x] **AUTH-3 (P1)**: Web Frontend Google Identity Services Integration (Non-intrusive One Tap & Drawer, clean canonical URLs fix).
- [x] **AUTH-4 (P0)**: Cross-Device Continuity & Streak Preservation E2E Verification Gate (15/15 assertions passing against live edge).

- [x] **R0**: Dedicated branch creation & test baseline (`audit/crickiq-product-ux-gameplay`).
- [x] **R1 (P0)**: Dynamic Gameplay Engine Hydration on `play.html` & `results.html` (re-coupled live `/api/puzzles/daily`, autocomplete search, 6 attempts, progressive hints, and dynamic scorecard; stripped out frozen Turn-3 mockups).
- [x] **R2 (P0)**: Seed current UTC date in remote Cloudflare D1 database.
- [x] **R3 (P1)**: Plain-English Terminology Refactor (removed "telemetry", "histogram", "declare", "vectors" across HTML and locales).
- [x] **R4 (P1)**: Dynamic Header Fire Badge & Streaks from `localStorage` / player stats (starts at 0 for new players).
- [x] **R5 (P1)**: Dynamic Leaderboard (`ranks.html`) & 1-Tap WhatsApp Challenge Generator (`duels.html`).
- [x] **R6 (P2)**: Home Screen Focus & mobile viewport height optimization.
- [x] **R7 (P2)**: WCAG AA contrast fix on subtle text `#444933` to `#8e9379`.
- [x] **R8 (P0)**: Regression verification, 35/35 tests passing, Cloudflare deployment live (`676618dc-8bac-4b4e-997c-810538e1bc31`).

---

## 3. Invariants Check
- **Zero Paid APIs**: Maintained (Deterministic generation, local cricketer catalog, Cloudflare free tier).
- **Stitch Visual Authenticity**: Verified (Authentic `brand.png` and `hero-bg.jpg` assets, deep stadium night glows, Barlow Condensed & JetBrains Mono typography).
- **Answer Secrecy**: Maintained (Normalized answer validation on edge Worker API without client exposure).
- **Multilingual Support**: Verified (EN, UR with RTL, HI).
- **Zero-Token Waste / Multi-page Speed**: Verified (Instant static edge serving, <500ms build).
