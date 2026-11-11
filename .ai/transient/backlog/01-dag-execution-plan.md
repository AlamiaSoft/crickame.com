# Backlog: CrickIQ Development DAG Work Packages

This backlog tracks the complete dependency graph specified in `Instructions.txt`.

---

```mermaid
flowchart TD
    D0["D0: Product Specification & Rules"] --> D1["D1: Architecture & Repository Foundation"]
    D1 --> D2A["D2A: PWA UI & Design System"]
    D1 --> D2B["D2B: D1 Schema & Workers API"]
    D1 --> D2C["D2C: Puzzle Content & Validation System"]
    D1 --> D2D["D2D: Admin Content Management"]
    D2B --> D3["D3: Core Daily Game Engine"]
    D2C --> D3
    D2A --> D3
    D3 --> D4A["D4A: Share Grid & Challenge Links"]
    D3 --> D4B["D4B: Leaderboards & Streaks"]
    D4A --> D5["D5: Monetization-Ready Architecture"]
    D4B --> D5
    D5 --> D6A["D6A: Unit & Integration Tests"]
    D5 --> D6B["D6B: Security & Anti-Cheat Validation"]
    D5 --> D6C["D6C: Mobile & Performance Testing"]
    D6A --> D7["D7: Production Deployment & Cloudflare Config"]
    D6B --> D7
    D6C --> D7
    D7 --> D8["D8: Launch Acceptance & Verification"]
```

---

## Work Package Breakdown

### [D0] Product Specification
- **Deliverables**: Detailed game rules, scoring logic, progressive hints schedule, accepted answer variant rules, and acceptance criteria.
- **Status**: **Completed** (Documented in `.ai/permanent/architecture/` and `.ai/permanent/standards/`).

### [D1] Architecture & Repository Foundation
- **Deliverables**: Monorepo root setup (`pnpm`), shared TypeScript configs, Cloudflare Wrangler environment templates, GitHub Actions CI workflow skeleton.
- **Dependencies**: D0
- **Status**: In Progress

### [D2A] PWA UI & Design System
- **Deliverables**: Mobile-first responsive shell, virtual keypad/guess input, progressive hint cards, countdown to next UTC puzzle, victory/defeat modal, offline service worker.
- **Dependencies**: D1

### [D2B] D1 Database Schema & Workers API
- **Deliverables**: SQL migrations for `players`, `puzzles`, `puzzle_hints`, `puzzle_attempts`, `daily_results`, `player_streaks`, `challenges`, `referrals`, `subscriptions`. Hono API routes for daily puzzle, attempt submission, streak retrieval.
- **Dependencies**: D1

### [D2C] Puzzle Content & Validation System
- **Deliverables**: Multi-format Zod schemas (`packages/puzzle-schema`), 30+ verified seed cricket puzzles (`packages/content`) across 7 categories with hints and alias lists.
- **Dependencies**: D1

### [D2D] Admin Content Management
- **Deliverables**: Authenticated dashboard (`apps/admin`) to preview, test-solve, schedule, and publish puzzles to Cloudflare D1.
- **Dependencies**: D1, D2C

### [D3] Core Daily Game Engine
- **Deliverables**: End-to-end integration of attempt submission, server-side guess matching, hint reveal cascade, daily result recording, and streak updating.
- **Dependencies**: D2A, D2B, D2C

### [D4A] Social Sharing & Challenge Links
- **Deliverables**: WhatsApp and Native Web Share formatted emoji grids, unique 1v1 challenge links (`/challenge/:code`), challenge recipient gameplay without login.
- **Dependencies**: D3

### [D4B] Competition: Leaderboards & Streaks
- **Deliverables**: Global daily and weekly leaderboard endpoints, streak protection algorithms, player statistics modal.
- **Dependencies**: D3

### [D5] Monetization-Ready Architecture
- **Deliverables**: Ad placement slots (designed to be non-intrusive) and database subscription entitlement flags (`is_premium`, `ad_free_until`) without mandatory payment integration for MVP.
- **Dependencies**: D4A, D4B

### [D6A] Unit & Integration Tests
- **Deliverables**: Automated test suite (Vitest + Miniflare) for all game engine rules, attempt limits, hint progressions, and D1 transactional rollbacks.
- **Dependencies**: D5

### [D6B] Security & Anti-Cheat Validation
- **Deliverables**: Automated security verification ensuring answers are never sent in network payloads, duplicate submission blocks, Turnstile verification, and rate limiting.
- **Dependencies**: D5

### [D6C] Mobile & Performance Testing
- **Deliverables**: Playwright mobile viewport tests (iOS / Android), Lighthouse PWA audit (score > 90 across performance, accessibility, best practices).
- **Dependencies**: D5

### [D7] Production Deployment
- **Deliverables**: Cloudflare Pages & Workers deployment configurations, custom domain setup (`crickame.com`), Cloudflare Web Analytics activation.
- **Dependencies**: D6A, D6B, D6C

### [D8] Launch Acceptance & Final Verification
- **Deliverables**: Complete manual and automated E2E run-through on production URL, operational documentation, and production readiness sign-off.
- **Dependencies**: D7
