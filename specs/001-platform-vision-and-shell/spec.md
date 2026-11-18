# Feature Specification: 001 — Platform Vision, Public Marketing & Unified PWA Shell

**Feature Branch**: `revamp/platform-foundation` (Tracked in `specs/001-platform-vision-and-shell/`)  
**Created**: 18 November 2026  
**Status**: Ready for Review / P1 Baseline  
**Governing Documents**:
- [`docs/platform-revamp/README.md`](file:///e:/Alamia/crickame.com/docs/platform-revamp/README.md)
- [`docs/platform-revamp/architecture-decisions.md`](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md)
- [Project Constitution](file:///e:/Alamia/crickame.com/.specify/memory/constitution.md)

---

## 1. Executive Vision & Platform Scope (P1-01)

### 1.1 Product Promise
GamePad is a multi-category, server-authoritative gaming platform delivering daily mind sports, family-friendly card games, logic puzzles, and developmental learning experiences. It operates as a unified platform across desktop and mobile browsers, installable as a standalone progressive web app (PWA).

### 1.2 Multi-Category Experience Map
The platform hosts distinct gaming categories within a unified shell:
- **Card Games (`/card-games`)**: Competitive, trick-taking, and shedding card games including Bhaabi Dhola, Rung-style 4-player games, and future regional variants. Supports multiplayer rooms, turn timers, and computer bot substitutes.
- **Puzzle Games (`/puzzle`)**: Daily logic, word, and spatial board games including GridLock, Daily Flip, Target Six, Word Ladder, Number Steps, Minefield, and CodeBreak.
- **Kids Learning (`/kids`)**: Age-appropriate developmental games (e.g. matching, memory, numeracy) with guardian controls, zero financial hooks, and child safety boundaries.
- **Future Categories**: Dedicated routes for arcade, trivia, and strategy.

### 1.3 Key Audience Personas
1. **The Daily Competitor:** Plays daily puzzles during morning commutes, tracks multi-game platform streaks, and aims for the weekly Championship Podium.
2. **The Social Card Player:** Gathers family/friends via WhatsApp links to play Bhaabi or Rung in private rooms with voice notes and animated reactions.
3. **The Family / Guardian:** Hands an iPad/phone to a 5-year-old in Kids Mode, assured of zero ad tracking, zero chance-based wagering, and zero unrestricted external chat.

### 1.4 Success Metrics & KPIs
- **Consolidated Session Latency:** Sub-20ms edge database hydration on `GET /api/session`.
- **D1 Concurrency:** Zero database locks or serialization errors during peak midnight drops.
- **PWA Installability:** 100% Lighthouse PWA compliance; standalone manifest with offline static fallback.
- **Zero Production Regressions:** 100% test pass rate across all monorepo test suites.

---

## 2. Public Marketing & Discovery Experience: `gamepad.win` (P1-02)

### 2.1 Scope & Purpose
`gamepad.win` serves as the public front door and brand discovery hub for web search and social sharing.

### 2.2 Functional Requirements
- **FR-MKT-001**: Marketing shell MUST present platform brand identity, featured daily challenges, game category highlights, and community links.
- **FR-MKT-002**: MUST provide a high-prominence "Play Now" call-to-action directing visitors seamlessly into `play.gamepad.win` (or in-app PWA route).
- **FR-MKT-003**: MUST include SEO metadata (OpenGraph tags, JSON-LD `WebApplication` schema, Twitter cards) for rich social previews when players share challenge links.
- **FR-MKT-004**: Static assets MUST be cached at the Cloudflare edge with aggressive cache-control headers (`max-age=31536000, immutable` for versioned chunks).

---

## 3. Unified Player PWA Shell: `play.gamepad.win` (P1-03)

### 3.1 PWA Shell Architecture
The player application lives at `play.gamepad.win`. It is a single, installable Progressive Web Application powered by Vite, Tailwind CSS, and Workbox.

```mermaid
flowchart TD
  PWA[Unified PWA Shell: play.gamepad.win]
  
  subgraph Routes [Category Routes]
    HomeRoute["/ (Platform Hub & Daily Grand Slam)"]
    CardRoute["/card-games (Bhaabi, Rung, Room Lobby)"]
    PuzzleRoute["/puzzle (GridLock, Daily Flip, Target Six, etc.)"]
    KidsRoute["/kids (Developmental Hub & Guardian Guard)"]
    RanksRoute["/ranks (Platform Leaderboard & Duels)"]
    StatsRoute["/stats (Career Streaks, Badges, History)"]
  end

  PWA --> Routes
```

### 3.2 Navigation & Routing Requirements
- **FR-PWA-001**: Navigation bar MUST provide persistent bottom navigation (mobile) and top navigation (desktop) accessing Home, Games (with Category filters), Ranks, Duels, and Stats.
- **FR-PWA-002**: Category switching MUST feel instantaneous (<50ms) using client-side routing and pre-cached bundles without full page reloads.
- **FR-PWA-003**: In Kids Mode (`/kids`), the navigation bar MUST lock out adult navigation (Ranks, Duels, Wallet) behind a PIN or guardian math challenge.
- **FR-PWA-004**: Workbox service worker MUST precache the core PWA app shell, CSS tokens, fonts, and offline fallback screens.
- **FR-PWA-005**: All UI elements MUST respect fluid typography and responsive safe-area insets (`pt-safe`, `pb-safe`) across phones, tablets, and desktops.

---

## 4. User Stories & Acceptance Scenarios

### User Story 1 — Multi-Category Discovery & Instant Play (Priority: P1)
**As a** player opening the GamePad PWA,  
**I want to** see today's active games organized by category (Card, Puzzle, Kids),  
**So that** I can immediately start playing my preferred game without confusion.

- **Scenario 1.1 (Category Hub):**
  - **Given** an open session on `play.gamepad.win`,
  - **When** the player views the home screen,
  - **Then** they see category cards for "Card Games", "Daily Puzzles", and "Kids Learning" showing active challenges and player progress.
- **Scenario 1.2 (Direct Play):**
  - **Given** the player clicks "Play" on a game card,
  - **When** the game screen opens,
  - **Then** the game loads in a focused immersive container with fluid layout and responsive controls.

### User Story 2 — Single Consolidated Hydration (Priority: P1)
**As a** player navigating between categories and profile screens,  
**I want** my streak, wallet balance, and puzzle statuses to update instantly without loading spinners,  
**So that** my experience feels native and uninterrupted.

- **Scenario 2.1 (Sub-20ms Hydration):**
  - **Given** the PWA initializes,
  - **When** the client calls `GET /api/session`,
  - **Then** the server responds with HTTP 200 within 20ms containing full player state, streaks, wallet balance, and today's completion matrix.

### User Story 3 — Guardian Mode Protection (Priority: P2)
**As a** parent letting my child play matching games in `/kids`,  
**I want** adult features (wallets, real-name duels, and external sharing) to be hidden and locked,  
**So that** my child is completely protected from financial and unmoderated social interactions.

- **Scenario 3.1 (Kids Isolation):**
  - **Given** the user navigates to `/kids`,
  - **When** browsing available games,
  - **Then** wallet buttons, cashable prizes, and duel invitations are omitted from the UI.

---

## 5. Non-Functional & Operational Requirements

1. **Performance**: Initial PWA load under 1.5 seconds on 4G networks; DOM render cycle under 16ms (60 FPS).
2. **Accessibility**: WCAG 2.1 Level AA compliance; minimum 44x44px touch targets; dark-mode contrast ratio $\ge$ 4.5:1.
3. **PWA Compliance**: Meets installability criteria; custom before-install prompt with deferred trigger.
4. **Isolated Deployments**: Must build and deploy to `gamepad-staging` (`https://gamepad-staging.amr-shah.workers.dev/`) without modifying production.
