# Bhaabi Dhola (Get Away) — Official Game & Rules Specification (P11-02)

**Game ID:** `bhaabi-dhola`  
**Category:** `cards`  
**Audience:** `general`  
**Seating Capacity:** 3 to 6 players (Canonical Default: 4 players)  
**Deck:** Standard 52-card deck (no jokers)  
**Card Rank Hierarchy:** `A > K > Q > J > 10 > 9 > 8 > 7 > 6 > 5 > 4 > 3 > 2` (Ace high, 2 low)  

---

## 1. Game Overview & Philosophy

**Bhaabi Dhola** (commonly known in South Asia and internationally as *Get Away*, *Bhabhi*, or *Bhabhi Thulla*) is a classic **shedding card game**.

Unlike Western trick-taking games (like Bridge, Hearts, or Spades) where the objective is to accumulate points or tricks, in Bhaabi Dhola:
- **There is NO single winner.** The objective of every player is to **shed all cards from their hand** and "Get Away" (Clear).
- The first player to shed all cards is Safe (1st Place).
- The second player to shed all cards is Safe (2nd Place).
- The third player to shed all cards is Safe (3rd Place).
- The **last remaining player holding cards** when all others have cleared is the **Bhaabi** (the designated loser of the game).

---

## 2. Seating, Dealing & Hand Distribution

### 2.1 Seating Modes
- **4 Players (Standard / Canonical):**
  - Exactly 13 cards dealt per player ($4 \times 13 = 52$).
  - Perfect balanced dealing with 0 deck remainder.
- **3 Players:**
  - 17 cards dealt per player ($3 \times 17 = 51$).
  - 1 card excluded or added to the holder of the Ace of Spades (or cut deck variant).
- **5 Players:**
  - 10 cards dealt per player ($5 \times 10 = 50$). 2 cards remainder dealt to the first 2 seats.
- **6 Players:**
  - 8 cards dealt per player ($6 \times 8 = 48$). 4 cards remainder dealt to the first 4 seats.

### 2.2 Dealing Protocol
- The dealer is chosen randomly or by seat rotation.
- Cards are dealt one by one clockwise (round-robin) until the deck is distributed.
- Player hands are private (server-authoritative secrecy; opponents only see facedown cards and card counts).

---

## 3. The Opening Trick (The Ace of Spades Invariant)

1. The player holding the **Ace of Spades (♠A)** MUST lead the very first trick of the game.
2. In the first trick:
   - The lead card is always **♠A**.
   - Every other active player must play a Spade in clockwise order if they hold one.
   - If a player holds no Spades on the opening trick, they discard any card from their hand, but **no penalty (Thoka) is assessed on the opening trick**.
3. All cards played in the opening trick are swept into the completed discard pile (nobody picks them up).
4. The player who played the Ace of Spades (or highest spade) wins the right to lead the second trick.

---

## 4. Trick Flow & Turn Sequence

From the second trick onward, normal trick-taking and shedding rules apply:

### 4.1 Leading a Trick
- The player who has the lead may play **ANY card of ANY suit** from their hand.
- That card establishes the **Lead Suit** of the trick.

### 4.2 Following Suit
- In clockwise order, every active player MUST play a card of the **Lead Suit** if they hold one in their hand.
- Playing off-suit while holding a card of the lead suit is a revoking foul and is strictly prevented by the server validator (`validateCardPlay`).

### 4.3 Clean Trick (All Follow Suit)
- If all active players follow suit with cards of the lead suit:
  - The player who played the **highest-ranked card** of the lead suit wins the trick.
  - All cards in the trick are discarded to the waste pile.
  - The trick winner leads the next trick.

---

## 5. The Thoka / Dhola (Penalty Hit)

The signature strategic mechanic of Bhaabi Dhola is the **Thoka** (also called *Dhola* or *Penalty Hit*):

### 5.1 Triggering a Thoka
- When an active player **does NOT hold any cards in the Lead Suit**, they are "void" in that suit.
- They may play **ANY card from their hand** as a penalty card (*Thoka*).
- Usually, players strategically play their highest-ranked card of another suit to shed dangerous liabilities.

### 5.2 Resolution of a Thoka
1. As soon as a Thoka card is played, the trick **immediately terminates** (remaining players who have not played do not play in this trick).
2. The player who played the **HIGHEST card of the Lead Suit** in this trick is penalised.
3. **The Penalty:** That highest lead-suit player must **pick up ALL cards in the current trick** (including the lead card, all followed cards, and the Thoka card) and add them directly into their hand!
4. **Next Lead:** The player who gave the Thoka (or in some regional rules, the player who picked up the pile; in standard Punjab rules, the player who delivered the Thoka) earns the lead for the next trick.

---

## 6. Clearing Out ("Getting Away")

1. When a player plays their last remaining card:
   - If the trick completes cleanly without them having to pick up, or if they gave a Thoka that cleared their hand:
   - That player has **"Got Away"** and is **CLEARED**!
2. Cleared players sit out for the remainder of the match with their safe placement recorded (1st, 2nd, 3rd, etc.).
3. The remaining players continue playing. If the next lead belonged to a player who just cleared out, the lead passes clockwise to the next active player with cards.

---

## 7. Match Conclusion & The Bhaabi

1. The game continues until only **ONE player remains** holding cards.
2. That last player is declared the **Bhaabi** (Loser).
3. The match immediately finalizes:
   - Cleared players receive win/progression credit, XP, and rating boosts.
   - The Bhaabi receives a loss entry in career statistics.
   - The match result is immutably committed via `MatchFinalizer` (`P10-04`).

---

## 8. Bot Substitution & 10-Second Grace Period

To ensure zero stalled rooms in multiplayer:
- Each player has **10 seconds** to play a card on their turn.
- A visual countdown ring displays on the active seat.
- If the countdown reaches 0:
  - The server autonomous bot (`BotParticipant`, `P10-07`, `P10-09`) steps in as a proxy.
  - The bot automatically evaluates legal cards via `CardBotStrategy` (`P10-08`) and plays the optimal card without interrupting match flow.
