# Cross-Screen Audit: Hardcoded Dummy Personas & Leaderboard Invariants

## 1. Audit Overview & Scope
- **Target Screens**: `index.html`, `ranks.html`, `cards.html`, `play.html`, `results.html`, `duels.html`, `stats.html`.
- **Target Backend Systems**: `workers/api/src/db.ts`, `workers/api/src/index.ts`, `apps/web/public/session-store.js`.
- **Purpose**: Identify every hardcoded seed number, dummy persona, and fallback name across the product, map each to the unified domain data model, and eliminate synthetic placeholders in favor of actual calculated human and computer/bot player rankings.

---

## 2. Identified Hardcoded Data & Dummy Personas

| Screen / File | Line(s) | Hardcoded Field / Persona | Impact & Root Cause | Target Unified Domain Field |
|---|---|---|---|---|
| `apps/web/index.html` | 517 | `<span id="rank-name-1">Ayesha</span>` | Hardcoded static 1st place weekly rank name | `session.weekly.leaderboard[0].nickname` |
| `apps/web/index.html` | 519 | `<b id="rank-score-1">2,840</b>` | Hardcoded static 1st place score | `session.weekly.leaderboard[0].totalScore` |
| `apps/web/index.html` | 524 | `<span id="rank-name-2">Hamza</span>` | Hardcoded static 2nd place weekly rank name | `session.weekly.leaderboard[1].nickname` |
| `apps/web/index.html` | 526 | `<b id="rank-score-2">2,610</b>` | Hardcoded static 2nd place score | `session.weekly.leaderboard[1].totalScore` |
| `apps/web/index.html` | 530 | `<span id="rank-my-pos">14</span>` | Hardcoded static user rank | `session.weekly.personal.rank` |
| `apps/web/index.html` | 533 | `<b id="rank-my-score">980</b>` | Hardcoded static user score | `session.weekly.personal.totalScore` |
| `apps/web/index.html` | 646, 652 | `e1.nickname \|\| 'Ayesha'`, `e2.nickname \|\| 'Hamza'` | Client-side script fallback to invented personas | Real nickname or `Open Slot` if unallocated |
| `apps/web/ranks.html` | 140 | `podium-rank-2-name`: `Challenger` | Placeholder dummy podium silver name | Real nickname or `Open Slot` |
| `apps/web/ranks.html` | 159 | `podium-rank-1-name`: `Champion` | Placeholder dummy podium gold name | Real nickname or `Open Slot` |
| `apps/web/ranks.html` | 176 | `podium-rank-3-name`: `All-Rounder` | Placeholder dummy podium bronze name | Real nickname or `Open Slot` |
| `apps/web/ranks.html` | 220–235 | `You (Player)`, `#1`, `1,200 PTS`, `Top 10%` | Hardcoded initial sticky user bar stats | Real `userRank` or `Unranked · 0 PTS` |
| `apps/web/public/session-store.js` | 782, 807, 832 | `e.nickname \|\| 'Champion'`, `'Challenger'`, `'Strategist'` | Fallback names when database nickname missing | Real `nickname` or sanitized `Player_${id}` |
| `apps/web/public/session-store.js` | 699, 715, 734 | `fetchLeaderboardForGame(game, timeframe)` | Discards `timeframe`; always fetches daily | Passes `?game=${g}&timeframe=${t}` |
| `workers/api/src/db.ts` | 3032–3114 | `getUnifiedSession` | Drops `weeklyData` whenever Grand Slam exists | Returns both `session.leaderboard` AND `session.weekly` |
| `workers/api/src/db.ts` | 1614–1656 | `getWeeklyCompetition` | Only reads `weekly_scores` (CrickIQ); ignores all puzzle `game_sessions` and card matches | Multi-game SQL aggregation over current ISO week |

---

## 3. Unified Domain Data Model Mapping

### A. Weekly Leaderboard Entry (`WeeklyLeaderboardEntryDTO`)
```typescript
interface WeeklyLeaderboardEntryDTO {
  rank: number;
  playerId: string;
  nickname: string;
  isBot: boolean;
  totalScore: number;
  puzzlesSolved: number;
  totalTimeSeconds: number;
  lastSolvedAt: string | null;
  percentile?: number;
}
```

### B. Personal Weekly Standing (`PersonalWeeklyStandingDTO`)
```typescript
interface PersonalWeeklyStandingDTO {
  playerId: string;
  nickname: string;
  rank: number | null; // null if unranked / 0 solves
  totalScore: number;
  puzzlesSolved: number;
  totalTimeSeconds: number;
  percentile?: number;
  statusText: string; // e.g. "Rank #3 · 850 PTS" or "Unranked this week"
}
```

### C. Unified Session Response Enhancement
```typescript
interface UnifiedSessionDTO {
  player: PlayerDTO;
  daily: DailyStatusDTO;
  leaderboard: DailyLeaderboardDTO; // Daily Grand Slam standings
  weekly: WeeklyCompetitionDTO;     // Current Week Monday-Sunday UTC standings
  platform: PlatformStateDTO;
}
```

---

## 4. Remediation Plan

1. **Backend Aggregator**:
   - Multi-game aggregation over the ISO week window combining `game_sessions`, `daily_results`, `card_match_participants`, and `weekly_scores`.
   - Distinct `is_bot` flagging for computer AI participants.
   - Return both `session.leaderboard` and `session.weekly` in `GET /api/session`.
2. **API Route Update**:
   - Support `?timeframe=daily|weekly|alltime` in `GET /api/leaderboard`.
3. **Frontend Client Update**:
   - Remove all hardcoded "Ayesha", "Hamza", "Champion", "Challenger", "Strategist" from HTML and JS.
   - Hydrate home screen Weekly Ranks directly from `session.weekly`.
   - Wire `ranks.html` timeframe tabs to fetch real weekly/all-time data.
   - Render `[BOT]` badge for computer players.
   - Display `Open Slot` for empty podium positions instead of inventing fake people.
