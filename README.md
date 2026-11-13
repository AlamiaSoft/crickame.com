# GAMEPAD.win 🎮

> **A global, mobile-first daily games and quick-play challenges Progressive Web App (PWA).**  
> Play daily puzzles and brain-teasers (CrickIQ, GridLock, Minefield, CodeBreak), unlock hints, build winning streaks, and challenge friends — with zero signup friction.

---

## 🌟 What is GAMEPAD.win?

**GAMEPAD.win** (`gamepad.win`) is the modern web gaming platform for daily games, brain puzzles, and quick-play competition.

Every day at **00:00:00 UTC**, a fresh drop of daily challenges goes live across all featured games:
- 🏏 **CrickIQ (The Daily Wicket)**: The premier daily cricket intellect ritual. 6 attempts and 5 progressive clues to identify the mystery cricketer, bowler, historic match, or record.
- 🟩 **GridLock**: Numbered path-logic challenge. Draw an unbroken path through checkpoints to conquer the board.
- 💣 **Minefield**: Tactical grid clearance puzzle. Deduce safe zones and flag hidden mines.
- 🔐 **CodeBreak**: 4-symbol secret sequence deduction challenge. Test your deductive speed and logic.

### Key Highlights
- ⚡ **Instant, Anonymous Gameplay**: No mandatory account creation or phone numbers. A persistent anonymous ID is generated locally so you can start playing in under 3 seconds.
- 🧩 **Multi-Game Daily Ecosystem**: Reusable game engine, shared streak engine, cross-game leaderboard tracking, and modular game adapters.
- 🔒 **Zero-Leak Server-Side Validation**: Game solutions and puzzle answers are never shipped in client payloads. All attempts and turns are verified server-side to prevent inspect-element cheating.
- 📱 **Frictionless Social Virality**:
  - **Spoiler-Free Share Cards**: Share colored emoji matrices (`🟩🟥🟩`) directly to WhatsApp, Twitter/X, and mobile clipboards without spoiling the puzzle.
  - **1v1 Challenge Links**: Challenge friends to beat your completion time and delivery economy.
- 📈 **Streaks & Leaderboards**: Compete on daily and weekly global leaderboards while keeping your cross-game daily streak alive.

---

## 🏗️ Architecture & Philosophy

GAMEPAD.win is built on two core principles:
1. **Zero Paid API Dependency**: All trivia, game states, and statistics are derived from curated, verified, and open historical datasets (such as Cricsheet). No costly sports telemetry APIs or recurring AI runtime costs.
2. **Free-Tier-First Cloudflare Edge**: Operates entirely within Cloudflare's free tiers for extreme global performance, edge caching, and $0 fixed launch cost.

```mermaid
flowchart TD
    Client["Mobile PWA (Vite + Tailwind + Workbox + Vanilla/React)"]
    CDN["Cloudflare Pages & Turnstile (Bot Protection)"]
    Worker["Cloudflare Workers API (Hono)"]
    Cron["Workers Cron Trigger (00:00 UTC Release)"]
    D1[("Cloudflare D1 (Edge SQLite Database)")]
    R2[("Cloudflare R2 (Optional Asset Storage)")]

    Client -->|HTTPS| CDN
    CDN --> Worker
    Cron --> Worker
    Worker --> D1
    Worker -.-> R2
```

### Technology Stack
- **Frontend**: Vite, TypeScript, Tailwind CSS, Workbox PWA, Lucide Icons.
- **Backend**: Cloudflare Workers running the [Hono](https://hono.dev/) framework.
- **Database**: Cloudflare D1 (serverless SQLite at the edge).
- **Scheduled Triggers**: Workers Cron Triggers (`0 0 * * *` UTC).
- **Security & Bot Protection**: Cloudflare Turnstile & rate limiting.
- **Testing**: Vitest, Miniflare (D1 SQLite mock), and Playwright E2E mobile testing.

---

## 📁 Repository Structure

```text
crickame.com/
├── apps/
│   ├── web/                     # Mobile-first PWA & game client shell
│   └── admin/                   # Operations & game management dashboard
├── workers/
│   └── api/                     # Serverless Cloudflare Workers API (Hono)
├── packages/
│   ├── shared/                  # Common DTOs, API contracts, and types
│   ├── game-engine/             # Multi-game contracts, registry and runtime
│   ├── puzzle-schema/           # Zod validation schemas for all puzzle types
│   └── content/                 # Curated seed daily puzzles & challenges
├── database/
│   ├── migrations/              # Versioned D1 SQL migration scripts
│   └── seeds/                   # Seed files for initial content rollout
├── tests/
│   ├── unit/                    # Fast unit tests for pure game logic
│   ├── integration/             # Workers + D1 API integration tests
│   └── e2e/                     # Playwright mobile viewport journeys
├── docs/
│   ├── brand/                   # Authoritative brand guidelines & master logo
│   └── branding/                # GAMEPAD.win rebrand instructions & audit notes
└── .ai/                         # Canonical AI architectural knowledge base
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- `pnpm` (`corepack enable pnpm` or `npm i -g pnpm`)
- Cloudflare Wrangler CLI (`pnpm add -g wrangler`)

### Local Development
```bash
# Install workspace dependencies
pnpm install

# Run database migrations locally (Miniflare D1)
pnpm run db:migrate:local

# Start API worker and Web PWA in development mode
pnpm run dev
```

### Running Tests
```bash
# Run unit tests across all packages
pnpm test

# Run end-to-end mobile tests
pnpm run test:e2e
```

---

## 🗺️ Platform Milestones

- [x] **Core Daily Game Engine**: Attempts, hints, streaks, and server-side verification
- [x] **Social Competition**: WhatsApp share cards, 1v1 challenge links, leaderboards
- [x] **Multi-Game Expansion**: Universal game registry, GridLock, Minefield, CodeBreak
- [x] **GAMEPAD.win Platform Rebrand**: Central navigation shell, master brand lockups, design tokens, and unified PWA manifest
- [ ] **Multiplayer & Arcade Modes**: Synchronous duels, weekly cups, and arcade leaderboards

---

## 📄 License
This project is licensed under the MIT License.
