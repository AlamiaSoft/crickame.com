# 01 - CrickIQ Coding Standards & Engineering Discipline

## 1. Core Engineering Principles
- **Minimal, Zero-Bloat Dependencies**: Use standard web platforms and lightweight tools (React, Vite, Hono, Zod, Tailwind). Avoid massive utility bundles, unnecessary runtime frameworks, or heavy state managers.
- **Strict TypeScript Everywhere**: All code in `apps/`, `workers/`, and `packages/` must be written in TypeScript with `strict: true` and no explicit `any`.
- **Pure Game Logic Separation**: Game scoring, fuzzy string matching, hint progressive unlocks, and share-grid generation must live in pure functions in `packages/game-engine/` and be 100% covered by unit tests.
- **Fail-Safe & Idempotent Migrations**: Database schema changes must be written as reversible, numbered SQL migrations in `database/migrations/`.

---

## 2. Monorepo Organization & Conventions
- **Workspaces Manager**: `pnpm` workspace (fast, deterministic disk usage).
- **Directory Layout**:
  - `apps/web`: React 18+ Single Page App / Progressive Web App.
  - `apps/admin`: Minimalist authenticated dashboard for editorial review of daily puzzles.
  - `workers/api`: Cloudflare Worker handling HTTP requests via Hono.
  - `packages/shared`: Contract types, API interfaces, constants.
  - `packages/game-engine`: Pure business rules for puzzle gameplay.
  - `packages/puzzle-schema`: Zod validation schemas for all puzzle types.
  - `packages/content`: Verified puzzle catalog and curation files.
- **Path Aliases**: Clean package imports via `@crickiq/shared`, `@crickiq/game-engine`, `@crickiq/puzzle-schema`.

---

## 3. Security & Anti-Cheat Invariants
1. **Never Return Answers in Pre-Completion Payloads**:
   ```typescript
   // BAD:
   return c.json({ id: puzzle.id, question: puzzle.question, answer: puzzle.correct_answer });

   // GOOD:
   return c.json({
     id: puzzle.id,
     category: puzzle.category,
     question: puzzle.question,
     difficulty: puzzle.difficulty,
     currentHint: activeHintText,
     attemptsCount: playerAttempts.length
   });
   ```
2. **Sanitize & Normalize Guesses**:
   - Strip leading/trailing whitespaces, remove punctuation, convert to lowercase, normalize accents (`normalize("NFD")`).
   - Match against primary answer AND editorial aliases (e.g. `["AB de Villiers", "de villiers", "abd", "ab de villiers"]`).
3. **Database Constraints Enforce Business Rules**:
   - Unique index on `daily_results(puzzle_id, player_id)` guarantees one score record per player per daily puzzle.
   - Foreign keys enabled on SQLite/D1 connection (`PRAGMA foreign_keys = ON;`).

---

## 4. Testing Discipline
- **Unit Tests (`tests/unit/`)**:
  - Test every scoring scenario (solving in 1 attempt = max points; solving on attempt 6 = minimum points; failure after 6 attempts = 0 points).
  - Test streak calculations (consecutive daily completion increments streak; missed day resets streak; streak freezes if paused).
  - Test puzzle schema validation (validating required fields, hint count, category enum).
- **Integration Tests (`tests/integration/`)**:
  - Use `miniflare` or Cloudflare Worker test harness to test D1 queries, transactional integrity, and Hono route handlers against an in-memory SQLite database.
- **End-to-End Tests (`tests/e2e/`)**:
  - Playwright mobile emulation (iPhone SE, Pixel 5 viewport).
  - Test the full gameplay loop: page load -> view question -> submit 1st guess -> hint revealed -> submit winning guess -> victory modal displayed -> share button copies emoji grid to clipboard.
- **Coverage Target**: >90% coverage on `packages/game-engine` and `packages/puzzle-schema`.

---

## 5. UI/UX & PWA Standards
- **Mobile-First Responsive Design**: 90%+ of cricket audience will play on mobile phones (Android / iOS). Layouts must fit smoothly within 360px - 430px viewports without horizontal scrolling.
- **Touch-Friendly Hit Targets**: Interactive buttons and inputs must be at least 44x44px.
- **Instant Haptic & Visual Feedback**: Keypad clicks, guess submissions, and streak animations must feel snappy (<100ms response).
- **Service Worker / Offline Shell**:
  - Cache static assets with Workbox.
  - If a player loses connection while pondering a guess, the UI remains responsive and queues the attempt upon reconnection.
