# GAMEPAD.win — Candidate Game Roadmap Backlog

> **Authority Document:** [GAMEPAD-PLATFORM-DIRECTION.md](file:///e:/Alamia/crickame.com/docs/product/GAMEPAD-PLATFORM-DIRECTION.md) (Section 6)  
> **Status:** Discovery Only — **Un-activated Backlog**  
> **Governing Policy:** These concepts are candidates for product discovery and prioritization. They are **ideas, not commitments**. Agents and developers must **not** implement or activate any candidate without an explicit owner request or an approved issue.  
> **Mandatory Authoring Protocol:** When requested to implement any game from this backlog, agents **MUST ALWAYS** use the canonical [GAMEPAD Game Authoring Skill](file:///e:/Alamia/crickame.com/skills/gamepad-game-authoring/SKILL.md) and scaffold from `templates/game-module/`. Do NOT create custom one-off skills. The reference implementation is [Number Steps](file:///e:/Alamia/crickame.com/skills/gamepad-game-authoring/examples/number-steps/).

---

## 1. Candidate Concepts Overview

| Candidate Game | Core Loop | Fit for GAMEPAD.win | Initial Priority | Status |
|---|---|---|:---:|:---:|
| **Merge Rush** | Merge matching values / objects on a sliding board to reach high targets | Simple intuitive rules, high repeat play, satisfying personal-best score chasing | #1 | **Top Priority (Approved Candidate)** |
| **Group Theory** *(working title)* | Find four hidden categories among a set of 16 words, pictures, or objects | Quick daily puzzle, high "aha!" satisfaction, spoiler-safe shareable result grid | #2 | **Discovery Only** |
| **Pixel Reveal** | Solve a nonogram / picross-style numerical grid to reveal a pixel illustration | Bridges daily board puzzles with visual learning; appeals across age brackets | #3 | **Discovery Only** |
| **Spot the Difference** | Find 5 subtle visual differences between two illustrations under optional time pressure | Family-friendly, highly visual, accessible without literacy barrier, easily shareable | #4 | **Discovery Only** |
| **Mini Crossword** | Solve a compact 5×5 daily crossword with concise, clever clues | Beloved daily ritual, broad casual demographic appeal, sub-3-minute play loop | #5 | **Discovery Only** |
| **Pattern Pop** | Complete a missing number, shape, or color in an escalating sequence | Scales cleanly across adult logic difficulty and child learning modes | #6 | **Discovery Only** |
| **Block Party** | Place geometric tetromino/polyomino pieces on a grid to clear full lines | Immediate spatial understanding, zero explanation needed, timeless replayability | #7 | **Discovery Only** |
| **Memory Match** | Turn over themed card pairs with progressive grid sizes and adjustable difficulty | Natural expansion for Kids and family play (audit against existing `/learn.html` first) | #8 | **Discovery Only** |

---

## 2. Mandatory Evaluation Rubric (Before Any Candidate Approval)

Prior to promoting any candidate to an active implementation issue, the feature must satisfy all eight evaluation gates:

1. **Under 10-Second Comprehension**: Can a new casual player grasp the fundamental goal and mechanic in under 10 seconds?
2. **Compact Session Duration**: Is an entire round playable in 30 seconds to 5 minutes?
3. **Daily Cadence & Replay Value**: Does it offer meaningful daily freshness (00:00 UTC universal reset) or natural replay without artificial grind?
4. **Spoiler-Safe Shareability**: Can victory results be shared as an emoji grid or spoiler-free score card (e.g. WhatsApp, social channels)?
5. **Universal Input Support**: Does it work fluidly with touch tap/drag, mouse clicks, keyboard navigation, and screen reader announcements?
6. **Tunable Difficulty Curve**: Can puzzle generation be calibrated for casual and advanced players?
7. **Originality & Licensing**: Is the mechanic, artwork, and puzzle content 100% original or appropriately licensed? Zero infringement on proprietary puzzle IP.
8. **Platform Architectural Reuse**: Integrates with the platform's unified session (`GET /api/session`), `@crickiq/game-engine` registry, player streaks, personal bests, and analytics telemetry without duplicated micro-services.

---

## 3. Active Portfolio vs. Candidate Distinction

| Portfolio Slice | Member Experiences | Engine & Registry Status |
|---|---|---|
| **Active Daily Board Games** | `GridLock`, `Minefield`, `CodeBreak`, `Target Six`, `Word Ladder Duel`, `Daily Flip`, `Number Steps` | **Active & Live** in `packages/game-engine/src/registry.ts` and `workers/api/src/registry.ts` |
| **Active Kids Games** | `Play & Learn` (`/learn.html`) | **Active & Live** in `apps/web/learn.html` |
| **Candidate Roadmap** | **Merge Rush (#1 Top Priority)**, Group Theory, Pixel Reveal, Spot the Difference, Mini Crossword, Pattern Pop, Block Party, Memory Match | **Backlog (Merge Rush Top Priority)** |
| **Archived Experiences** | Cricket quizzes, trivia, historical matches | **Archived** in source tree; not surfaced in public navigation or discovery |

---

## 4. Platform & Social Features Backlog

| Feature Concept | Scope & Description | Roadmap Reference | Status |
|---|---|---|:---:|
| **Automated 1v1 Matchmaking** | Public matchmaking queue, ELO-matched ghost replay against real leaderboard solvers, and transparent AI practice bots | [MATCHMAKING-AND-DUELS-ROADMAP.md](file:///e:/Alamia/crickame.com/docs/product/MATCHMAKING-AND-DUELS-ROADMAP.md) | **Backlog Only** |
