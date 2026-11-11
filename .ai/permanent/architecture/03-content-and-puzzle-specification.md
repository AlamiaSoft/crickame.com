# 03 - Content & Puzzle Specification

## 1. Multi-Format Extensibility
CrickIQ avoids monotony by rotating between multiple distinct puzzle formats rather than a single static trivia style.

### The 7 Core Launch Categories
1. **Guess the Cricketer**: Clues detail international caps, domestic teams, batting/bowling style, signature records.
2. **Guess the Bowler**: Clues focus on bowling actions, career-best bowling figures, famous dismissals, and economy records.
3. **Identify the Match**: Clues describe venue, tournament, memorable turning points, scorecard snippets, and iconic commentary moments.
4. **Cricket Records**: Puzzles centered around statistical anomalies, rare double centuries, fastest fifties, or hat-tricks.
5. **Player-versus-Player (PVP) Comparisons**: Identifying head-to-head records (e.g. bowler who dismissed a batter most times in Test cricket).
6. **Historical Cricket Moments**: Iconic World Cup moments, tied tests, super overs, or revolutionary tactical shifts.
7. **Guess the Team**: Identifying historic squads, tournament winners, or underdog franchise XI lineups.

---

## 2. Universal Puzzle Schema Contract
Every puzzle in `packages/content/` and Cloudflare D1 must strictly validate against the following contract:

```typescript
interface Puzzle {
  id: string;                         // UUID or slug (e.g., "crickiq-2026-11-12")
  schema_version: number;             // e.g. 1
  category: PuzzleCategory;          // Enum (cricketer, bowler, match, record, pvp, moment, team)
  difficulty: "easy" | "medium" | "hard";
  scheduled_date: string;             // UTC release date: "YYYY-MM-DD"
  question: string;                   // The primary mystery premise
  correct_answer: string;             // Canonical answer string
  accepted_variants: string[];        // Phonetic variants, nicknames, abbreviated names
  progressive_hints: Array<{
    order: number;                    // 1 through 5
    text: string;                     // Progressive clue text
  }>;
  explanation: string;                // Post-game educational context / trivia snippet
  source_notes: string;               // Verified historical source/citation (e.g. Cricsheet, Wisden)
  status: "draft" | "scheduled" | "published";
  created_at: string;
  updated_at: string;
}
```

---

## 3. Seed Dataset Requirements
- **Launch Requirement**: A minimum of **30 verified initial puzzles** curated and verified prior to launch, providing an uninterrupted month of daily gameplay.
- **Verification Rule**: All historical statistics, dates, and match facts must be cross-checked against reliable, open cricket databases (e.g., Cricsheet archives, historical encyclopedias). No hallucinated or unverified trivia is permitted.
