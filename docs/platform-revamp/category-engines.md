# GamePad Category Engine Framework & Engines Guide

**Platform Revamp Phase P9 Specification & Developer Guide**  
*Document Version:* 1.0.0  
*Applicable GDK Version:* 1.0.0

---

## 1. Architectural Architecture & Role

GamePad separates generic platform capabilities (rooms, players, transport, session store, streaks, wallets) from specialized game genre semantics.

```
+-----------------------------------------------------------------------+
|                         GamePad Base Engine                           |
|      (GDK Registry, Room Lifecycle, PRNG, WebMCP, Unified Session)    |
+-----------------------------------------------------------------------+
                                   ▲
                                   │ extends ICategoryEngine
         +-------------------------+-------------------------+
         │                         │                         │
+-----------------+       +-----------------+       +-----------------+       +-----------------+
|   Card Engine   |       |  Puzzle Engine  |       |   Kids Engine   |       |  Trivia Engine  |
|  (P9-03 - P9-05)|       |  (P9-06 - P9-07)|       |  (P9-08 - P9-09)|       |     (P9-10)     |
+-----------------+       +-----------------+       +-----------------+       +-----------------+
         ▲                         ▲                         ▲                         ▲
         │                         │                         │                         │
    Bhaabi Dhola               Merge Rush               Color Match               Daily Cricket
    Rung / Court Piece         Number Steps             Animal Memory             Trivia Arena
```

Each category engine extends `BaseCategoryEngine<TState, TCommand, TEvent>` and conforms to the `ICategoryEngine` contract:
- **`id`**: Unique category identifier (`'cards'`, `'puzzles'`, `'kids'`, `'trivia'`).
- **`category`**: Associated `GameCategory`.
- **`supportedGdkVersion`**: Strict semantic major version compatibility check.
- **`capabilities`**: Declarative feature flags exposed to the platform.
- **`createInitialState(config)`**: Generates authoritative state.
- **`validateCommand(state, command, seat)`**: Enforces category-specific invariants.
- **`reduce(state, command, seat)`**: Returns `{ nextState, events }`.

---

## 2. Card Category Engine (`cards`)

The Card Category Engine handles multiplayer trick-taking, partnership games, and card shedding mechanics.

### 2.1 Deck & Card Primitives (P9-03)
- **Suits & Ranks**: Standard 4 suits (`spades`, `hearts`, `diamonds`, `clubs`) and 13 ranks (`2` through `A`).
- **Deck Variations**: Standard 52-card deck, cut decks (e.g., omitting lower ranks), or double decks.
- **Fisher-Yates PRNG Shuffle**: Cryptographically seeded pseudo-random permutation guaranteeing reproducible deals given a seed.
- **Hand Operations**: Deep cloning, sorting by custom suit order and rank values, card removal, and drawing.

### 2.2 Dealing & Trick Management (P9-04)
- **Dealing Modes**:
  - `dealRoundRobin()`: Cyclically distributes cards across seats.
  - `dealBatch()`: Deals in defined batches (e.g. 5-4-4 for Rung/Court Piece trump selection).
- **Turn Progression**: Clockwise or counter-clockwise seat advancement with active/cleared player skipping.
- **Trick Resolution**: Evaluates winning card and seat taking trump suit and lead suit hierarchy into account.
- **Partnership Teams**: Built-in 2v2 partner team abstraction (Seats 0 & 2 vs 1 & 3) with team trick tracking.

### 2.3 Hidden Information Secrecy & Validation (P9-05)
- **Client Secrecy Projection (`maskCardStateForSeat`)**: The server strictly projects state to individual players so they only see their own cards. Opponents' hands are redacted to `{ seatIndex, cardCount }`.
- **Move Validation (`validateCardPlay`)**:
  - Strictly enforces turn order.
  - Enforces hand card ownership.
  - Enforces suit-following invariants: If a player holds any card in the lead suit, they must follow suit.
  - Supports penalty triggers (such as Bhaabi "Thoka" when playing off-suit).

---

## 3. Puzzle Category Engine (`puzzles`)

The Puzzle Category Engine provides board, grid, pathfinding, and progression primitives for single-player logic games.

### 3.1 Board, Grid & Graph Primitives (P9-06)
- **2D Grid Matrix (`PuzzleGrid<T>`)**: Dynamic row/column matrices, boundary safety checks, neighbor retrieval (orthogonal and diagonal).
- **Graph Pathfinding (`findShortestPath`)**: Breadth-First-Search (BFS) pathfinder for grid and graph traversal.
- **Tile Shift & Merge (`shiftAndMergeLine`)**: Pure numeric row/column collapse with adjacent equal-number merges (2048 and Merge Rush core mechanics).

### 3.2 Move Validation, Hints & Difficulty (P9-07)
- **History & Undo/Redo**: Snapshot stack enabling seamless undo operations when permitted by config.
- **Hint Progression**: Progressive revelation of structured hints (`PuzzleHint`) with cost and order tracking.
- **Difficulty Multipliers**:
  - Easy: `1.0x`
  - Medium: `1.5x`
  - Hard: `2.0x`
  - Expert: `3.0x`
- **Completion & Failure**: Validates target states, par moves, and failure conditions.

---

## 4. Kids Category Engine (`kids`)

The Kids Category Engine is designed under strict COPPA and age-appropriate design guidelines.

### 4.1 Objectives & Pedagogical Progression (P9-08)
- **Learning Objectives**: `numeracy`, `literacy`, `spatial`, `memory`, `logic`.
- **Positive Reinforcement Stars (`calculateKidsStars`)**:
  - 1st attempt: 3 stars (Super Star!)
  - 2-3 attempts: 2 stars (Great Job!)
  - 4+ attempts: 1 star (Good Effort! Never 0 stars).
- **Skill Mastery Aggregation**: Tracks stars and mastery percentages per learning objective across a child session.

### 4.2 Age Bands & Child Safety Policies (P9-09)
- **Age Bands**: `4-6` (preschool), `7-9` (early primary), `10-12` (intermediate).
- **Parent Gate Challenge**: Arithmetic gate challenge (`generateParentGate`) preventing kids from navigating to external links or modifying account settings without adult intervention.
- **Guardian Controls**: Time limits, audio prompt replays, and complete isolation from unmoderated chat and monetary purchases.

---

## 5. Trivia Category Engine (`trivia`)

The Trivia Category Engine provides synchronized multiplayer and daily challenge quiz mechanics (P9-10).

- **Timed Rounds**: Configurable time limits per question with automated round expiration.
- **Fast-Finger Bonus**: Extra points awarded for answering correctly within the first 5 seconds.
- **Streak Multipliers**: 1.2x multiplier for 2 consecutive correct answers, 1.5x multiplier for 3+ consecutive answers.
- **Client Secrecy Projection (`maskTriviaStateForSeat`)**: The correct answer index and explanatory notes are strictly hidden from clients until the round is revealed.

---

## 6. Category Configuration Schemas (P9-11)

Every game declares its category configuration conforming to declarative schemas registered in `CategorySchemaRegistry`:
- `CardCategorySchema`: Validates deck types, turn directions, player card counts, and team rules.
- `PuzzleCategorySchema`: Validates move caps, difficulty tiers, hint allowances, and undo flags.
- `KidsCategorySchema`: Validates age bands, time limits, and guardian controls.
- `TriviaCategorySchema`: Validates questions per match, default timers, and bonus settings.

---

## 7. Starter Templates & Manifests (P9-12)

The engine provides zero-boilerplate starter manifests in `packages/game-engine/src/categories/templates/`:
- `CARD_STARTER_MANIFEST`
- `PUZZLE_STARTER_MANIFEST`
- `KIDS_STARTER_MANIFEST`
- `TRIVIA_STARTER_MANIFEST`
