# CrickIQ: The Daily Wicket 🏏

> **A global, mobile-first daily cricket puzzle and logic-games Progressive Web App (PWA).**
> Play the daily cricket puzzle, unlock progressive hints, build winning streaks, and challenge friends — with zero signup friction.

---

## 🌟 What is CrickIQ?

**CrickIQ** (`crickame.com`) brings the viral, daily ritual of Wordle into the world of international cricket. 

Every day at **00:00:00 UTC**, a new mystery cricket puzzle drops globally. Fans have **6 attempts** and **5 progressive hints** to identify the mystery player, bowler, historic match, statistical record, or iconic cricket moment.

### Key Highlights
- ⚡ **Instant, Anonymous Gameplay**: No mandatory account creation or phone numbers. A persistent anonymous ID is generated locally so you can start guessing in under 3 seconds.
- 🧩 **Multi-Category Variety**: Rotating puzzle formats across 7 categories:
  1. *Guess the Cricketer* (caps, domestic teams, batting style, records)
  2. *Guess the Bowler* (bowling action, career-best figures, dismissals)
  3. *Identify the Match* (venue, turning points, iconic commentary)
  4. *Cricket Records* (fastest centuries, rare milestones, bowling feats)
  5. *Player vs. Player (PVP)* (historic rivalries, head-to-head dismissals)
  6. *Historical Moments* (tied tests, super overs, revolutionary tactics)
  7. *Guess the Team* (tournament-winning squads, historic franchise XIs)
- 🔒 **Zero-Leak Server-Side Validation**: Puzzle answers are never shipped in client payloads. All guesses are verified server-side with normalized aliases to prevent inspect-element cheating.
- 📱 **Frictionless Social Virality**:
  - **Spoiler-Free Share Grids**: Share colored emoji matrices (`🟩🟥🟩`) directly to WhatsApp and mobile clipboards without spoiling the puzzle.
  - **1v1 Challenge Links**: Challenge friends via `/challenge/:code` where they play the exact same puzzle to beat your score.
- 📈 **Streaks & Leaderboards**: Compete on daily and weekly global leaderboards while keeping your daily streak alive.\n- 🧠 **Daily Games**: A shared Games lobby begins with GridLock, a numbered path-logic challenge. Future games plug into a reusable registry and runtime without replacing cricket rules.

---

## 🏗️ Architecture & Philosophy

CrickIQ is built on two core principles:
1. **Zero Paid API Dependency**: All trivia and statistics are derived from curated, verified, and open historical datasets (such as Cricsheet). No costly sports telemetry APIs or recurring AI runtime costs.
2. **Free-Tier-First Cloudflare Edge**: Operates entirely within Cloudflare's free tiers for extreme global performance, edge caching, and $0 fixed launch cost.

```mermaid
flowchart TD
    Client["Mobile PWA (React + Vite + Tailwind + Workbox)"]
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
- **Frontend**: React 18, Vite, TypeScript, Tailwind CSS, Workbox PWA.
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
│   ├── web/                     # Mobile-first React PWA
│   └── admin/                   # Puzzle authoring & verification dashboard
├── workers/
│   └── api/                     # Serverless Cloudflare Workers API (Hono)
├── packages/
│   ├── shared/                  # Common DTOs, API contracts, and types
│   ├── game-engine/             # Cricket helpers + generic game contracts, registry and runtime
│   ├── puzzle-schema/           # Zod validation schemas for all puzzle types
│   └── content/                 # Curated 30+ verified seed daily puzzles\n│   └── ...                      # Future game adapters remain isolated by game
├── database/
│   ├── migrations/              # Versioned D1 SQL migration scripts
│   └── seeds/                   # Seed files for initial content rollout
├── tests/
│   ├── unit/                    # Fast unit tests for pure game logic
│   ├── integration/             # Workers + D1 API integration tests
│   └── e2e/                     # Playwright mobile viewport journeys
├── docs/rnd/expansion/          # Multi-game platform, engine and GridLock implementation guide\n└── .ai/                         # Canonical AI architectural knowledge base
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

## 🗺️ Development Roadmap (DAG)

- [x] **D0: Product Specification & Rules** (Documented in `.ai/`)
- [ ] **D1: Architecture & Repository Foundation** (Workspace setup & D1 migrations)
- [ ] **D2: Parallel Foundation Work**
  - **D2A**: PWA UI & Design System
  - **D2B**: D1 Schema & Workers API
  - **D2C**: 30+ Verified Seed Cricket Puzzles & Zod Schemas
  - **D2D**: Minimalist Admin Tooling
- [ ] **D3: Core Daily Game Engine** (Attempts, progressive hints, streaks)
- [ ] **D4: Social Competition** (WhatsApp share cards, 1v1 challenge links, leaderboards)
- [ ] **D5: Monetization-Ready Architecture** (Ad-free entitlement schema, no forced MVP payment)
- [ ] **D6: Quality & Security Validation** (Anti-cheat tests, Miniflare tests, Playwright mobile audit)
- [ ] **D7: Cloudflare Production Deployment** (`crickame.com`)
- [ ] **D8: Launch Acceptance & Verification**

---

## 📄 License
This project is licensed under the MIT License.
