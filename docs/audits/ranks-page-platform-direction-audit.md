# Ranks Page (Leaderboard) Platform Direction Audit

**Target:** `apps/web/ranks.html` & related leaderboard data flows  
**Date:** 16 November 2026  
**Auditor:** Agentic Engineer (Antigravity)  
**Authority:** `docs/product/GAMEPAD-PLATFORM-DIRECTION.md` & `RULE[e:\Alamia\crickame.com\.agents\AGENTS.md]`

---

## 1. Executive Summary

This audit catalogs all legacy cricket artifacts, hardcoded persona records, broken/deprecated selectors, and outdated visual treatments currently present on the `ranks.html` leaderboard page. It outlines the domain model reconciliation required to align the leaderboard with GAMEPAD.win's current platform direction: daily board games (GridLock, Minefield, CodeBreak), the Daily Grand Slam (+200 bonus), weekly Blitz championships, and universal fluid responsiveness.

---

## 2. Inventory of Hardcoded Fields & Outdated Copy

| Location / Element ID | Current Content (Legacy) | Platform Direction Replacement |
|---|---|---|
| `<title>` & `<meta description>` | "Check the weekly cricket trivia standings, podium toppers..." | "GAMEPAD.win Leaderboard — Daily Grand Slam & Weekly Blitz Standings" |
| Header Brand | Older header with raw `<img>` without standard `.games-header` class | Standard sticky `.games-header` with transparent `gamepad-logo.webp`, drawer toggle, and "ALL GAMES" navigation link |
| `#ranks-game-selector` | Has legacy 4-game selector referencing CrickIQ behind the scenes | 4 modern filters: "🌟 All Games (Grand Slam)", "🧩 GridLock", "💣 Minefield", "🔐 CodeBreak" |
| `#open-rules-btn` & `#rules-modal` | Explains 6-ball cricket wicket guessing ("Guess 1: 100 pts ... Guess 6: 50 pts") | Modern 3-game scoring: Daily Board Games (0-700 PTS), Daily Grand Slam (+200 PTS, 2,300 max), Weekly Blitz, and deterministic tie-breaker hierarchy |
| Social Card Banner | "Create a private league for your cricket group chat... settle weekend banter with automated scorecards" (`sports_cricket` icon) | "Challenge Friends & Rivalries — Compete in 1v1 duels across GridLock, Minefield, and CodeBreak to settle daily scores" (Links to `/duels.html` and WhatsApp Share) |
| Hardcoded Podium HTML | Rank 1: `BabarCoverDrive` (700 pts, 11 tries)<br>Rank 2: `KohliKing18` (680 pts, 13 tries)<br>Rank 3: `SultanOfSwing` (670 pts, 14 tries) | Dynamic hydration from `session-store.js` + neutral modern fallback ("Awaiting Today's Champion", "Contender", "Challenger") with clean initial badges |
| Hardcoded Contenders HTML | Rows 4–8: `YorkerBumrah`, `DoosraWizard`, `Tariq Khan`, `Sam Billings`, `Shakib_Tactics`, `DevonConway` | Dynamic rendering from `/api/leaderboard?game=...` or `/api/session` with clean empty state |
| Elo Rating Caption | "Ratings calibrated via ICC Matchday Elo • Updated every 5 mins" | "Rankings updated dynamically • Verified server-side scoring • Daily reset at 00:00 UTC" |
| Streak Subtitle in `session-store.js` | Stale text `isGrandSlam ? "${e.gamesSolved}/4 SOLVED" : ...` | Updated to `isGrandSlam ? "${e.gamesSolved}/3 SOLVED" : ...` reflecting the 3 active board games |

---

## 3. Data Contract & Domain Model Mapping

The unified domain data model for the GAMEPAD.win leaderboard consists of:

### Daily Grand Slam Leaderboard Entry (`LeaderboardEntry`)
```typescript
interface GrandSlamLeaderboardEntry {
  rank: number;
  playerId: string;
  nickname: string;
  score: number;           // Total normalized points [0, 2300]
  gamesSolved: number;     // Number of distinct games solved today [0, 3]
  isGrandSlam: boolean;    // true if all 3 games solved on same UTC date
  bonusScore: number;     // 200 if isGrandSlam else 0
  durationSeconds: number; // Cumulative elapsed seconds across solved games
  gameBreakdown: {
    gridlock: number;      // Normalized points [0, 700]
    minefield: number;     // Normalized points [0, 700]
    codebreak: number;     // Normalized points [0, 700]
  };
}
```

### Individual Board Game Leaderboard Entry
```typescript
interface SingleGameLeaderboardEntry {
  rank: number;
  playerId: string;
  nickname: string;
  score: number;           // Game score [0, 1000]
  durationSeconds: number; // Solve time in seconds
  completedAt: string;     // ISO UTC timestamp
}
```

---

## 4. Visual & Fluid Layout Remediation

1. **Typography:** Update headings, podium numbers, ranks, and scores to **Space Grotesk** (`--font-display`) and body/labels to **Nunito Sans** (`--font-ui`). Use tabular numerals (`font-variant-numeric: tabular-nums`) for scores and timers.
2. **Color Palette:** Midnight navy surface (`#050B2B`, `#0B1742`, `#12224F`, `#26365F`), electric cyan accents (`#08BCEB`), gold podium accents (`#FFC21C`), and white text (`#F8FAFF`).
3. **Fluid Responsiveness:**
   - On wide desktop and tablet landscape viewports, arrange in a balanced 2-column layout (`grid-template-columns: minmax(0, 5fr) minmax(0, 7fr)`).
   - On tablet portrait (Surface Pro 10 960×1440 portrait) and mobile viewports, stack vertically without dead space or horizontal overflow.
   - Interactive touch targets (`--min-touch-target: 44px`) on all pills, buttons, and drawer toggles.
