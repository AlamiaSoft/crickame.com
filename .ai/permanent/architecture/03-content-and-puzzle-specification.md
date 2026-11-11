# 03 - Content & Puzzle Specification

## 1. Automated Content Generation Architecture
Per ADR-004 and `docs/rnd/review-0.1.md`, CrickIQ does not rely on daily human authoring or expensive/unreliable runtime LLM calls. Content is generated deterministically through an automated pipeline backed by a verified knowledge base.

```mermaid
flowchart LR
    KB["Structured Cricket Knowledge Base (Players, Records, Matches, Figures)"]
    Templates["Reusable Puzzle Templates (Deterministic Pattern Assemblers)"]
    Generator["Puzzle Generation Engine (Selects Entity + Assembles Progressive Clues)"]
    Validator["Automated Validation Engine (Uniqueness, Clue Accuracy, Difficulty)"]
    Queue["30-Day Auto-Replenishing Queue (D1 Scheduled Puzzles)"]
    Admin["Exception-Only Admin Dashboard (Health, Overrides, Fallback)"]

    KB --> Generator
    Templates --> Generator
    Generator --> Validator
    Validator -->|Pass| Queue
    Validator -->|Fail| Generator
    Queue --> Admin
```

---

## 2. Structured Knowledge Base
The knowledge base (`packages/content/data/`) contains structured, verified factual records:
- **Players**: Career stats, debut year, nationality, batting style, domestic clubs, famous milestones, nicknames.
- **Bowlers**: Bowling action, career-best bowling figures (Test, ODI, T20), iconic dismissals, strike rates.
- **Historic Matches**: Date, venue, opposition, turning points, match records, final scorecards.
- **Records**: Specific record holders, numbers, tournament achievements.

---

## 3. Template-Driven Generation Patterns
Templates define reusable patterns for question and hint assembly. Examples:
- `Template: Cricketer Career Arc`:
  - Question: Mystery player premise based on primary milestone.
  - Hint 1: Debut match & age.
  - Hint 2: Signature career statistic or World Cup performance.
  - Hint 3: Domestic team & franchise.
  - Hint 4: Test/ODI caps & total runs/wickets.
  - Hint 5: Well-known nickname or signature shot/delivery.
- `Template: Bowling Feat`:
  - Question: Specific bowling figures in a memorable match.
  - Progressive clues narrowing country, bowling style, dismissals.
- `Template: Historic Chase / Match`:
  - Question: Target chased or legendary score.
  - Clues detailing venue, batting hero, final over drama.

---

## 4. Automated Validation Gates
Before any generated puzzle enters the scheduled queue, it must satisfy automated validation:
1. **Uniqueness**: The combination of clues must uniquely resolve to exactly one entity in the knowledge base.
2. **Progressive Difficulty Ordering**: Clue 1 must be the broadest; Clue 5 must be the most giveaway/specific.
3. **Absence of Duplicates**: No identical entity or premise may be scheduled within a rolling 60-day window.
4. **Factual Consistency**: All template interpolations are checked against verified database records.

---

## 5. Queue Inventory & Emergency Fallback
- **Target Inventory**: The system automatically maintains at least **30 days of verified puzzles scheduled ahead**.
- **Auto-Replenish Threshold**: When scheduled inventory falls below 14 days, the auto-replenishment cron triggers to generate the next batch.
- **Evergreen Fallback Queue**: A curated collection of 15+ timeless, evergreen puzzles is pre-loaded into D1 to ensure the daily game never fails even if generation encounters an anomaly.
- **Admin Role**: Admin uses the dashboard strictly for **exception handling** (viewing inventory health, swapping a puzzle, or overriding a scheduled entry).
