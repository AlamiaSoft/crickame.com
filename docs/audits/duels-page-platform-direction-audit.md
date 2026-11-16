# Duels Screen Audit & Platform Direction Alignment

## Executive Summary
This audit inspects `apps/web/duels.html`, `apps/web/public/session-store.js`, and related backend/frontend services against `docs/product/GAMEPAD-PLATFORM-DIRECTION.md` and the invariant requiring **zero static/invented player names, dummy personas, or fake scores**.

`duels.html` is the sole remaining active screen containing legacy cricket prototype personas (`Alex Mitchell`, `Tariq Khan`, `Sam Billings`, `Gully Cricketers`, `Kabir_Cric99`, `Rohit`).

---

## 1. Discovered Invented Personas & Static Mock Data

| Element | Location in `duels.html` | Issue Description | Remediation |
|---|---|---|---|
| **Header & Nav** | Lines 40 | Outdated inline header with hardcoded fire streak `14`, hardcoded avatar URL, broken drawer menu binding. | Replace with standard `.games-header` with transparent logo (`gamepadwin-logo-transparent.webp`), dynamic session avatar, and drawer toggle. |
| **Duel Card 1** | Lines 156–222 | Hardcoded fictional duel with `Alex Mitchell 🇦🇺` (LVL 28, Ashes Bragging Rights, 4 balls, delivery card, Rohit). | Purge entirely from static markup. Replace with dynamic container hydrated from `session.player.duels.items`. |
| **Duel Card 2** | Lines 223–261 | Hardcoded fictional duel with `Tariq Khan 🇵🇰` ("RIVAL", Fast-Bowler Speed Blitz, 4/5 wickets, 100 Banter Pts). | Purge entirely from static markup. |
| **Duel Card 3** | Lines 262–300 | Hardcoded fictional challenge from `Sam Billings 🏴󠁧󠁢󠁥󠁮󠁧󠁿` (250 Banter PTS, 60s limit). | Purge entirely from static markup. |
| **WhatsApp Locker Rooms** | Lines 302–338 | Hardcoded fictional group chat "Gully Cricketers" (Leader: `Kabir_Cric99`, Rank #2). | Purge fake group data. Replace with "How Duels Work" 3-step viral guide or clean share hub. |
| **Arch-Rival Telemetry** | Lines 339–378 | Hardcoded lifetime series: `Rohit (You) 5 WINS vs Alex Mitchell 3 WINS`, fake outcome badges (`W W L W L`). | Bind to real `session.player.duels` record (`won`, `lost`, `draws`, `winRate`). If no matches played, display clean zero-state. |
| **Duplicate Scripts & Lang** | Lines 382, 570, 589 | Three redundant definitions of `window.toggleNavDrawer`, dead cricket language translations (`DAILY WICKET #042`). | Consolidate scripts, remove redundant handlers, use standard `/drawer-menu.js`. |
| **Incoming Challenge Missing** | Full file | URL parameter `?duel=CODE` is ignored on page load; no UI to accept or view incoming duel details. | Add URLSearchParams listener on page load to fetch `GET /api/challenges/:code` and present an Incoming Duel Card with 1-click accept. |

---

## 2. Dynamic Real Data Architecture

1. **Central Session Integration (`GET /api/session`)**:
   - `session.player.duels` provides:
     - `played`: Total matches completed.
     - `won`: Total victories.
     - `lost`: Total defeats.
     - `draws`: Total ties.
     - `winRate`: Percentage (0–100%).
     - `activeCount`: Duels awaiting opponent completion.
     - `items`: Real array of `ChallengeRecord` items from Cloudflare D1.

2. **Empty State Invariant**:
   - When `items.length === 0`:
     - Quick Win/Loss grid displays `0 Active Duels`, `0-0 Record`, `0% Win rate`.
     - Active Duels list renders an elegant empty state:
       - Icon: `swords`
       - Heading: *"No Active 1v1 Duels"*
       - Body: *"Challenge a friend to beat your time or score on today's GridLock, Minefield, or CodeBreak!"*
       - Action: WhatsApp share / Copy link buttons.
     - Lifetime series renders:
       - Heading: *"Head-to-Head Analytics"*
       - Body: *"Complete your first 1v1 challenge to unlock live opponent comparisons and win-loss streaks."*

3. **Dynamic Duel Item Cards (When Real Items Exist)**:
   - For each duel in `items`:
     - Opponent nickname (or *"Waiting for Friend"* if opponent hasn't joined yet).
     - Game badge (`GridLock`, `Minefield`, `CodeBreak`).
     - Status: `Your Turn` (if opponent finished first), `Waiting` (if user finished, awaiting opponent), or `Completed` (with Win/Loss badge and scores).
     - CTAs: `Play Now` (navigates to game with duel context) or `Nudge on WhatsApp` (sends reminder).

4. **Incoming Duel Landing Flow**:
   - If `window.location.search` contains `?duel=ch_...`:
     - Query `GET /api/challenges/:code`.
     - If found and active:
       - Present highlighted Hero Card:
         - Avatar & Creator Nickname: *"{creatorNickname} challenged you!"*
         - Game: *"{GameTitle}"*
         - Challenge: *"Beat their score/time on today's puzzle!"*
         - Primary CTA: *"Accept & Play Duel"* -> routes to `/${gameId}.html?duel=${code}`.

---

## 3. Alamia Fluid Design & Typography

- Header: `.games-header` with `gamepadwin-logo-transparent.webp`.
- Container: `.duels-shell` with max-width `var(--fluid-max-hub, 1240px)` and balanced responsive layout.
  - Desktop: 2-column balanced grid (Left: Instant Challenge Creator & Quick Stats; Right: Incoming Challenge Hero, Dynamic Matches / Clean Zero State, and How It Works Guide).
  - Mobile: Single column with smooth vertical rhythm and minimum 44px touch targets.
- Typography: Space Grotesk (`font-display`) for headings, stats, buttons; Nunito Sans (`font-body`) for descriptions; JetBrains Mono (`font-mono`) for codes and metrics.
