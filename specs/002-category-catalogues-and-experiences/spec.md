# Feature Specification: 002 — Category Catalogues and Experience Specifications (Cards, Kids, Puzzles)

**Feature Branch**: `revamp/platform-foundation` (Tracked in `specs/002-category-catalogues-and-experiences/`)  
**Created**: 18 November 2026  
**Status**: Ready for Review / P1 Baseline  
**Governing Documents**:
- [`docs/platform-revamp/README.md`](file:///e:/Alamia/crickame.com/docs/platform-revamp/README.md)
- [`docs/platform-revamp/DAG.md`](file:///e:/Alamia/crickame.com/docs/platform-revamp/DAG.md) (Tasks P1-04, P1-05, P1-06)
- [`specs/001-platform-vision-and-shell/spec.md`](file:///e:/Alamia/crickame.com/specs/001-platform-vision-and-shell/spec.md)
- [Project Constitution](file:///e:/Alamia/crickame.com/.specify/memory/constitution.md)

---

## 1. Card Category Catalogue & Game Discovery (P1-04)

### 1.1 Overview & Route
The card games category lives at route **`/card-games`**. It provides competitive, trick-taking, and shedding multiplayer card games powered by the Card Category Engine (`packages/card-engine`) and Cloudflare Durable Objects.

### 1.2 Launch Titles & Rule Foundations
1. **Bhaabi Dhola (Get Away):**
   - **Seating:** Variable capacity, 3 to 6 players (default 4).
   - **Objective:** Shed all cards. The last remaining player holding cards is the *Bhaabi* (loser).
   - **Opening Round:** Player holding the Ace of Spades leads the first trick.
   - **Trick Rules:** Must follow suit. If unable to follow suit, player plays a penalty card (*Thulla* / *Dhola*), causing the highest suit-follower to pick up all cards in the trick.
   - **Server Secrecy:** Player hands are private; opponents only receive card counts and public discard history.
2. **Rung / Court Piece:**
   - **Seating:** Fixed capacity, 4 players in fixed cross-table partnerships (2 vs. 2).
   - **Objective:** Win majority of tricks (7 out of 13) or achieve a Court (*Sir* / 7 consecutive tricks).
   - **Trump Selection:** Trump caller chooses the trump suit (*Rung*) based on their initial 5-card deal.
   - **Trick Rules:** Must follow suit if able. Highest trump or highest leading suit card wins trick.

### 1.3 Card Game Discovery & Room Lobby
- **Catalogue Cards:** Each game card displays title, player capacity badge (e.g. `4 Players` or `3–6 Players`), active public room count, estimated match duration (e.g. `8–12 mins`), and a "Create Room" / "Quick Match" action.
- **Quick Play (Auto-Matchmaking):** Submits player into a waiting queue managed by the API worker; matches 4 available players and redirects into a newly spawned Durable Object room within 5 seconds.
- **Private Rooms:** Host configures game variant, turn timer (10s, 15s, 30s), bot backfill toggle, and generates a shareable 6-character room code + WhatsApp link (`https://play.gamepad.win/card-games?room=ABC123`).

---

## 2. Kids Category Catalogue & Guardian Model (P1-05)

### 2.1 Overview & Route
The kids developmental hub lives at route **`/kids`**. It provides safe, playful, cognitive, and educational experiences powered by the Kids Category Engine (`packages/kids-engine`).

### 2.2 Content Boundaries & Child Safety Mandate
- **Guardian Control Gate:** When navigating to `/kids`, the app enters Kids Mode. Exiting to adult areas (Ranks, Duels, Wallet, Settings) requires passing a guardian barrier (e.g. a randomized double-digit multiplication or PIN challenge).
- **Financial & Social Isolation:**
  - ZERO wallet balances, coin balances, or deposit buttons.
  - ZERO wagering, betting, or cashable rewards.
  - ZERO unrestricted open text chat or external link sharing.
  - In-game rewards are purely visual developmental stars, virtual badges, and sound celebrations.
- **Accessibility & UX:**
  - Full voice narration / audio prompts for non-reading children.
  - High-contrast, large touch targets ($\ge 56\times56\text{px}$) with playful animations.
  - Generous timeouts (no punishing countdown buzzers).

### 2.3 Age Bands & Catalogue
1. **Toddler & Early Explorers (Ages 3–4):**
   - *Animal Match:* Tap-to-flip card matching with animal sounds and cheerful audio feedback.
   - *Color & Shape Pop:* Pop floating balloons matching targeted geometric shapes or primary colors.
2. **Primary Learners (Ages 5–7):**
   - *Memory Matrix:* Grid-based pattern memorization and sequence recall.
   - *Number Steps Junior:* Interactive 1–20 number sequencing with animated mascot celebrations.
3. **Junior Strategists (Ages 8+):**
   - *Logic Path:* Connect pipes or routes avoiding obstacles to guide a character home.
   - *Word Spark:* Picture-to-spelling drag-and-drop letter puzzles.

---

## 3. Puzzle Category Catalogue & Progression (P1-06)

### 3.1 Overview & Route
The daily puzzle category lives at route **`/puzzle`** (and `/games.html`). It delivers daily mind sports, logic grids, and spatial challenges powered by the Puzzle Category Engine (`packages/puzzle-engine`).

### 3.2 Top Roadmap Priority: Merge Rush
Per product owner directive, **Merge Rush** is prioritized as candidate #1 on the platform roadmap:
- **Genre & Core Loop:** Fast-paced, high-satisfaction sliding number/tile merge puzzle (evolved 2048-style grid mechanics).
- **Mechanics:**
  - Slide tiles (Swipe / Arrow keys / WASD) across a $4\times4$ or $5\times5$ board. Identical tiles merge on contact into the next numeric power ($2 \rightarrow 4 \rightarrow 8 \rightarrow \dots \rightarrow 2048$).
  - **Rush Mode (Timed Burst):** 60-second rapid-fire sprint where chain merges accumulate a combo multiplier ($1\times, 2\times, 4\times, 8\times$).
  - **Daily Target Mode:** Reach a specific target tile (e.g. 1024 or 2048) in the fewest moves or shortest time.
- **Deterministic Seeding:** Daily puzzle mode uses a deterministic seed (`mergerush:daily:YYYY-MM-DD`) ensuring identical tile spawns for fair competitive leaderboards.
- **Scoring & Streaks:** Merged tile values multiplied by combo speed factor; counts toward platform daily streak and Grand Slam completion.

### 3.3 Daily Mind Sports Suite
- **GridLock:** Sequential numbered checkpoint path puzzle on a logic grid, connecting nodes in order without crossing trails (conforming to docs/rnd/expansion/04-gridlock-specification.md).
- **Daily Flip:** Spatial memory tile-flipping challenge with move-budget constraints.
- **Target Six:** Arithmetic pathfinding puzzle combining numbers to hit a target of 6.
- **Word Ladder:** Transform a 4-letter word to a target word one letter at a time via valid dictionary words.
- **Number Steps:** Ascending arithmetic sequence calculation under move constraints.
- **CodeBreak:** Mastermind-style secret digit deduction with bulls/cows feedback.
- **Minefield:** Hexagonal/grid deduction avoidance puzzle.

### 3.4 Platform Progression & Daily Reset Mechanics
- **Midnight Drop (00:00 UTC):** All daily puzzles refresh simultaneously across the globe at 00:00 UTC.
- **Platform Daily Streak:** Maintained by completing at least 1 puzzle game per UTC day.
- **Grand Slam Architect:** Bonus badge and streak awarded when a player completes all active daily puzzle games within the same UTC calendar day.
- **Career Stats:** Server-authoritative tracking of games started, solved, win rate, best duration, and median solve seconds.

---

## 4. User Stories & Acceptance Scenarios

### User Story 1 — Card Room Discovery & Turn Coordination (P1-04)
**As a** card game enthusiast,  
**I want to** create a private Bhaabi Dhola room and share the link on WhatsApp,  
**So that** my friends can join and play together on their mobile browsers without installing an app.

- **Scenario 1.1 (Room Link Generation):**
  - **Given** a player selects Bhaabi Dhola on `/card-games`,
  - **When** they click "Create Private Room",
  - **Then** the system allocates a unique 6-character room code (e.g. `BHA892`) and provides a 1-tap WhatsApp share link.
- **Scenario 1.2 (Turn Secrecy):**
  - **Given** cards are dealt to 4 players,
  - **When** Player 1 inspects their screen,
  - **Then** they only see their own cards; opponents' cards are rendered as facedown card backs with verified hand counts.

### User Story 2 — Guardian Protection in Kids Mode (P1-05)
**As a** parent,  
**I want** my child to play matching games without any possibility of viewing financial screens or making accidental purchases,  
**So that** I have total peace of mind.

- **Scenario 2.1 (Guardian Pin Gate):**
  - **Given** the child is playing on `/kids`,
  - **When** the child taps the back/home button to leave the kids area,
  - **Then** a guardian challenge modal appears ("Parents: What is $7 \times 8$?") requiring verification before allowing navigation to adult areas.

### User Story 3 — Merge Rush Timed Sprint (P1-06)
**As a** puzzle player,  
**I want to** play the daily Merge Rush sprint,  
**So that** I can test my speed and compete on the daily leaderboard.

- **Scenario 3.1 (Merge Combo Multiplier):**
  - **Given** a Merge Rush session is active,
  - **When** the player executes 3 merges within 2 seconds,
  - **Then** the combo multiplier increases to $3\times$ and visual particle effects trigger on the merged tiles.

---

## 5. Requirements Summary

- **FR-CRD-001**: Card Category Engine MUST support both fixed 4-seat partnerships and variable 3–6 seat free-for-all seating models.
- **FR-CRD-002**: Card dealing MUST be server-authoritative using deterministic PRNG; private hands MUST never be transmitted to opponent clients.
- **FR-KID-001**: Kids Category Engine MUST enforce complete structural isolation from adult wallet ledgers and open communication channels.
- **FR-KID-002**: Kids games MUST support selectable age bands (3–4, 5–7, 8+) and audio narration for non-readers.
- **FR-PUZ-001**: Puzzle Category Engine MUST support Merge Rush as candidate #1 with both timed sprint and daily seed modes.
- **FR-PUZ-002**: All puzzle games MUST synchronize their daily drop with 00:00 UTC and report completions to the unified session store.
