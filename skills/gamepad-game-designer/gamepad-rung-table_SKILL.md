---
name: gamepad-rung-table
description: Design and implement the 4-player 2v2 partnership Rung (Court Piece / Rang) game table for GamePad.win. Covers fixed North-South vs East-West partnership seating, 5-4-4 batch dealing, Trump (Rung) caller selection, trick resolution, court/sir counting, and GameAdapter Contract v1 conformance.
---

# Rung (Court Piece) Table & Game Engine Specification

Rung (also known as Court Piece, Coat Pees, Rang, or Seven Hands) is the premier 2-versus-2 strategic trick-taking card game of South Asia. 

---

## 1. Core Mechanics & Partnerships

### Players & Teams
- **4 Players** seated in a circle, organized into **2 fixed partnerships**:
  - **Team Us (North & South)**: Player (South / Bottom) + Partner (North / Top).
  - **Team Them (East & West)**: Opponent 1 (West / Left) + Opponent 2 (East / Right).
- No cross-talk or card signaling. Team tricks are pooled together.

### Deck & Card Ranking
- Standard 52-card deck (no jokers).
- Rank hierarchy within each suit (highest to lowest):
  `A > K > Q > J > 10 > 9 > 8 > 7 > 6 > 5 > 4 > 3 > 2`

---

## 2. Deal Sequence & Trump (Rung) Selection

1. **Initial Deal (Batch 1 - 5 cards each)**:
   - Dealer deals 5 cards to each player counter-clockwise or clockwise.
2. **Trump Selection (Rung Calling)**:
   - The player to the dealer's lead (the **Trump Caller / Rung Maker**) inspects their 5 cards.
   - The Trump Caller selects the **Trump Suit (Rung)**: Spades (♠), Hearts (♥), Diamonds (♦), or Clubs (♣).
   - *Variant: Hidden / Band Rung*: Trump caller places one card face-down. The suit is revealed only when a player cannot follow suit and asks for Trump.
3. **Subsequent Deals (Batches 2 & 3 - 4 cards each)**:
   - Once Trump is declared, dealer deals two additional batches of 4 cards each (or one batch of 8 cards), giving every player exactly 13 cards.

---

## 3. Trick Play Rules

1. **Lead**: The Trump Caller leads the very first trick.
2. **Following Suit**:
   - Players must follow the led suit if they hold any card of that suit.
3. **Cutting with Trump**:
   - If a player holds zero cards of the led suit (void), they may play any card.
   - Playing a card of the Trump suit is a **Cut** (Trumping).
   - If multiple players trump the trick, the highest trump card wins.
4. **Trick Winner**:
   - If no trumps are played, the highest card of the led suit wins.
   - The winner of the trick collects the cards for their partnership and leads the next trick.

---

## 4. Win Conditions & Scoring

1. **Court / Hand Objective**:
   - There are 13 total tricks in a round.
   - The first partnership to win **7 tricks** wins the round ("Sir" / Hand).
2. **Kot / Court (Special Victory)**:
   - If the winning team wins the first 7 consecutive tricks, they achieve **Kot** (Court / Sweep), awarding double points/coins.
   - Winning all 13 tricks is a **Bawan / Grand Kot** (maximum reward).

---

## 5. Table Layout & UI Design (Landscape 844×390 Baseline)

### Zones
- **Top / Bottom (North & South)**: South is "You" (hand fanned at bottom, active controls). North is your "Partner" (avatar with blue badge).
- **Left / Right (West & East)**: Left is Opponent 1, Right is Opponent 2 (red/orange badges).
- **Center Oval Felt**:
  - Radial green gradient felt (`#1A6B52` -> `#0C3B2E`) with dark border `#1F2850`.
  - **Trump Badge**: Prominently displayed in table header/center: e.g. `RUNG: ♥ HEARTS` with vibrant suit color.
  - **Scoreboard Pill**: `Us: 4  |  Them: 2  (Target: 7)`.
  - **Trick Pile**: 4 card slots arranged in cross pattern pointing toward North, South, East, West.

### Interactive Hand
- Cards 56×80 px, overlapping by 26 px.
- Playable cards lift 14 px with gold outline (`#FFC857`).
- Unplayable cards dimmed to 55% opacity.
- 10-second turn timer ring around active seat avatar.

---

## 6. Engine Architecture (GameAdapter Contract v1)

```typescript
export interface RungGameState {
  phase: 'dealing_5' | 'declaring_trump' | 'dealing_8' | 'playing' | 'round_over';
  trumpSuit: 'H' | 'D' | 'S' | 'C' | null;
  trumpCallerSeat: number; // 0: South, 1: West, 2: North, 3: East
  currentTurn: number;
  hands: Card[][];
  currentTrick: { seat: number; card: Card }[];
  tricksWon: { teamUs: number; teamThem: number }; // teamUs: seats 0 & 2, teamThem: seats 1 & 3
  consecutiveTricks: { team: 'us' | 'them' | null; count: number };
}
```

The game engine must be implemented as pure, zero-DOM TypeScript functions in `@crickiq/game-engine` or portable game module with comprehensive unit tests before UI integration.
