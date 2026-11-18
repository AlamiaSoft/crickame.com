# 01 - CrickIQ System Architecture

## 1. Architectural Intent
CrickIQ (`crickame.com`) is a high-velocity, mobile-first cricket trivia and social competition Progressive Web App (PWA). The architecture delivers a frictionless, Wordle-like daily habit for cricket fans across the globe (especially South Asia, the UK, Australia, the Caribbean, and the diaspora) with **zero paid external API dependencies** and **free-tier-first Cloudflare infrastructure**.

---

## 2. System Topology

```mermaid
flowchart TD
    subgraph Client ["Client Layer (Mobile-First PWA)"]
        User["Cricket Fan (Browser / Installed PWA)"]
        LocalStorage["Client Storage (Anonymous Player ID, Offline Cache, Streaks)"]
        User <--> LocalStorage
    end

    subgraph CDN ["Edge & CDN Layer (Cloudflare)"]
        CFPages["Cloudflare Pages (Static PWA Assets, Vite Build)"]
        CFTurnstile["Cloudflare Turnstile (Bot & Abuse Prevention)"]
    end

    subgraph Backend ["Serverless Backend (Cloudflare Workers)"]
        HonoAPI["Cloudflare Workers API (Hono Framework)"]
        CronTrigger["Workers Cron Trigger (00:00 UTC Daily Puzzle Release & Replenishment)"]
        GameEngine["Game Engine (Scoring, Guess Evaluation, Hint Reveal)"]
        ContentPipeline["Automated Content Generator (Template Engine + Uniqueness Validator)"]
        AdminAPI["Admin API (Exception Handling, Queue Oversight, Overrides)"]

        HonoAPI --> GameEngine
        CronTrigger --> GameEngine
        CronTrigger --> ContentPipeline
        ContentPipeline --> D1
        HonoAPI --> AdminAPI
    end

    subgraph Data ["Persistence Layer (Cloudflare D1 & R2)"]
        D1[(Cloudflare D1 SQLite Database)]
        R2[(Cloudflare R2 Object Storage - Optional Image Assets)]
    end

    User -->|HTTPS| CFPages
    User -->|API Requests with Anon ID| CFTurnstile
    CFTurnstile --> HonoAPI
    GameEngine --> D1
    AdminAPI --> D1
    HonoAPI -.-> R2
```

---

## 3. Core Architectural Invariants

### Invariant 1: Zero External Paid APIs
- **Rule:** Under no circumstance may the application call paid cricket score APIs, sports telemetry feeds, or recurring AI model inference APIs at runtime.
- **Implementation:** Daily puzzles, player statistics, historical match data, and records are sourced from curated JSON/DB datasets (e.g., Cricsheet historical ball-by-ball, open licensed public archives, and hand-verified editorial datasets).

### Invariant 2: Server-Side Answer Secrecy
- **Rule:** The correct answer and accepted answer variants are **NEVER** sent to the client browser in puzzle definitions, hint requests, or network responses until the puzzle attempt is finalized (solved or all 6 attempts exhausted).
- **Evaluation:** When a player submits a guess `POST /api/puzzles/:id/attempts`:
  1. The server compares the sanitized guess string against `correct_answer` and `accepted_variants`.
  2. The server records the attempt in `puzzle_attempts`.
  3. The response returns boolean match status, remaining attempts, and if incorrect, unlocks the next progressive hint.
  4. Only on final game over (win or 6 failed attempts) does the server disclose the verified answer and explanation.

### Invariant 3: Anonymous-First Player Identity
- **Rule:** Players must be able to play immediately with zero signup friction.
- **Implementation:**
  - On first visit, the client generates a cryptographic UUIDv4 `player_id` stored in `localStorage`.
  - The server records this identity in `players` upon first interaction.
  - Streaks, challenge records, and stats attach to this anonymous ID.
  - Future account linking (email/OAuth) merges anonymous history into the registered profile without data loss.

### Invariant 4: Global UTC Midnight Cadence
- **Rule:** One canonical daily puzzle per UTC calendar day (`YYYY-MM-DD`).
- **Implementation:**
  - Puzzle release trigger runs at `00:00:00 UTC` daily via Workers Cron Triggers.
  - Players across all timezones compete against the exact same daily puzzle instance for global leaderboard fairness.

---

## 4. Component Boundaries & Monorepo Structure

```
crickame.com/
├── apps/
│   ├── web/                 # PWA frontend (React, Vite, TypeScript, Tailwind, Workbox)
│   └── admin/               # Exception handling & queue oversight dashboard
├── workers/
│   └── api/                 # Cloudflare Workers API (Hono, D1 client, Cron replenishment)
├── packages/
│   ├── shared/              # Shared types, DTOs, API contracts, constants
│   ├── game-engine/         # Pure logic: scoring algorithms, fuzzy guess matching, streak calculation
│   ├── puzzle-engine/       # Domain-neutral automated puzzle generator, template runner & uniqueness checker
│   ├── puzzle-schema/       # Zod schemas for multi-format puzzles and validation
│   └── content/             # Structured cricket knowledge base + templates + 30+ day queue
├── database/
│   ├── migrations/          # Versioned D1 SQL migration files
│   └── seeds/               # Seed scripts for initial knowledge base & emergency fallback
└── tests/
    ├── unit/                # Unit tests for game engine, template generator & schemas
    ├── integration/         # D1 + Workers API integration tests (Miniflare)
    ├── e2e/                 # Playwright mobile/desktop browser tests
    └── security/            # Anti-cheat, payload inspection, and rate limit tests
```

---

## 5. Data Flow & Game Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Player as Player (Browser/PWA)
    participant Worker as Cloudflare Worker (Hono)
    participant DB as Cloudflare D1 (SQLite)

    Player->>Worker: GET /api/puzzles/daily (Headers: X-Player-ID)
    Worker->>DB: Query published puzzle for UTC date
    DB-->>Worker: Puzzle row (question, category, difficulty, initial hint)
    Worker-->>Player: Sanitized puzzle JSON (No answer fields!)

    loop Up to 6 Attempts
        Player->>Worker: POST /api/puzzles/:id/attempts { guess: "Sachin Tendulkar" }
        Worker->>DB: Check player attempt count & puzzle status
        Worker->>Worker: Validate guess against server-side answer variants
        Worker->>DB: Insert into puzzle_attempts
        alt Guess is Correct
            Worker->>DB: Record daily_results (status=WON, score, attempts_count)
            Worker->>DB: Update player_streaks (+1 current, max check)
            Worker-->>Player: { correct: true, answer: "Sachin Tendulkar", stats, shareGrid }
        else Guess is Incorrect (Attempts < 6)
            Worker->>DB: Fetch next progressive hint
            Worker-->>Player: { correct: false, attemptsLeft: N, nextHint: "..." }
        else Guess is Incorrect (Attempt 6 reached)
            Worker->>DB: Record daily_results (status=LOST, score=0, attempts_count=6)
            Worker->>DB: Reset player_streaks (current=0)
            Worker-->>Player: { correct: false, attemptsLeft: 0, answer: "Sachin Tendulkar", shareGrid }
        end
    end
```

---

## 6. Social Mechanics & Anti-Cheat

### Spoiler-Free Share Grids
Players share results to WhatsApp, Twitter/X, and clipboard using an emoji matrix:
```
CrickIQ #42 🏏 3/6
🟩🟥🟩
🔥 Streak: 7 days
https://crickame.com/play?c=ch_9f82d1
```
- Green box: Correct guess on that turn.
- Red box: Incorrect guess.
- White box: Hint unlocked.

### Friend Challenge Links
- Player completes puzzle -> generates challenge URL `/challenge/:challenge_id`.
- Recipient can play the exact same puzzle, comparing their attempt count and time against the challenger.
- The challenge endpoint does **not** leak the challenger's guesses or correct answer before recipient completion.

---

## 7. Failure Modes & Mitigations

| Failure Mode | Impact | Architectural Mitigation |
|---|---|---|
| Client inspects Network Tab / Memory | Cheating / Leaking Answers | Server **never** returns `correct_answer` or `accepted_variants` in public payloads. Validation is strictly server-side. |
| Timezone spoofing to access future puzzles | Early play / spoiler leakage | Puzzles are released strictly based on Worker's UTC system clock, not client local date headers. |
| Duplicate score submission | Leaderboard inflation | Unique composite index on `daily_results(puzzle_id, player_id)` rejects subsequent submissions with `409 Conflict`. |
| Bot brute-force attacks | D1 quota exhaustion | Cloudflare Turnstile verification on submission endpoints + IP/player rate limiting via Workers memory. |
| Network disconnect during game | Lost player progress | Client caches current puzzle attempt list in `localStorage`; upon reconnection, client synchronizes state with server. |

---

## 8. GamePad Client Shell Architecture (GP-ADR-014)

The web frontend operates under a strict dual-mode shell model:

```
[Discovery Mode: Hub, Catalog, Ranks, Stats]
       ↓ (Launch Game)
[Gameplay Focus Mode: Full Viewport Arena (<gamepad-focus-shell>)]
   ├── Discreet Top HUD (Exit Gate, Metrics, Sound, Pause)
   ├── In-Game State Preservation (Memory & Local Storage)
   ├── Accessible Pause Modal (Resume, Restart, Exit to Hub)
   └── Completion & Progression Modal (Score, Replay, Next Game)
       ↓ (Exit to Hub)
[Discovery Mode]
```

- **Discovery Mode**: Platform navigation (`<gamepad-header variant="hub">`, `<gamepad-bottom-nav>`, `<gamepad-drawer>`) provides cross-category exploration.
- **Gameplay Focus Mode**: Global discovery chrome is hidden (`body.gamepad-focus-mode`). The arena host maximizes vertical and horizontal viewport area, protects active runs from accidental exits, and guarantees state preservation.

