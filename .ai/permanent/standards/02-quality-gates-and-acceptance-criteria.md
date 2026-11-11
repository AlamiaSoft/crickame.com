# 02 - Quality Gates & MVP Acceptance Criteria

## 1. Hard Quality Gates
Every development DAG node must meet concrete validation standards before being marked complete.
- **No Pseudo-Completion**: A feature is NOT complete merely because code files exist. It must be accompanied by unit tests, build validation, and runnable evidence.
- **CI / CD Pipeline Integrity**: Every pull request must pass:
  1. `pnpm run lint` (ESLint / Prettier formatting)
  2. `pnpm run typecheck` (`tsc --noEmit`)
  3. `pnpm run test` (Vitest unit tests)
  4. `pnpm run build` (Pages & Worker bundle verification)

---

## 2. The 12 Non-Negotiable MVP Completion Criteria
The MVP is complete and production-deployable only when each of the following 12 criteria is demonstrably verified:

1. **Anonymous Instant Play**: A new visitor can navigate to the URL, load the game, and complete the puzzle without any login or registration prompt.
2. **UTC Daily Release**: Puzzles release automatically at `00:00:00 UTC` globally via Workers Cron Triggers.
3. **Progressive Hints & Scoring**: Max 6 attempts; hints 1 through 5 unlock sequentially upon failed attempts; scoring reflects attempt efficiency.
4. **Answer Secrecy in Public APIs**: Network inspection (DevTools) confirms that the puzzle answer and aliases are never leaked in pre-completion API responses.
5. **Mobile WhatsApp Sharing**: Completed puzzle results generate a spoiler-free emoji grid (e.g. 🟩🟥🟩) that shares natively to WhatsApp and mobile clipboards.
6. **Frictionless Friend Challenges**: Challenge URLs (`/challenge/:code`) allow friends to play against the creator's score without signing up.
7. **Verified Leaderboards**: Global daily and weekly leaderboards display verified, tamper-proof player results.
8. **Streak Persistence**: Consecutive daily gameplay increments streaks accurately across sessions and browser reloads.
9. **Admin Editorial Tool**: The admin dashboard allows authoring, validating, scheduling, and previewing daily puzzles.
10. **30+ Seed Puzzles**: At least 30 verified historical cricket puzzles across 7 categories are authored and seeded in D1.
11. **Zero Paid API Verification**: The codebase contains zero external paid sports or AI API dependencies.
12. **E2E Test & Mobile Verification**: End-to-end tests (Playwright) verify the complete player journey across mobile and desktop viewports.
