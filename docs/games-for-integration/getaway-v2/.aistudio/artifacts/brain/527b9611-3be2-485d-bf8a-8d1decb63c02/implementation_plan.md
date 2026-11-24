# Rung (Court Piece) — Multi-Game Expansion

Add the classic South Asian 4-player partnership trump game **Rung** (Court Piece / Rang) directly alongside **Getaway** inside the existing card table PWA, sharing the same royal felt aesthetic, coin bankroll, win streak economy, and real-time multiplayer engine.

---

## User Review & Critical Decisions

### Confirmed Decisions (Locked In)
- **Rule Variants:** Both **Classic Single Sar** (default) and **Double Sar** toggleable from the pre-game setup and room settings.
- **Supported Modes:** Full parity across **Solo vs AI**, **Public Auto-Match** (with live match invites), **Private Rooms** (shareable code/link + host bot-fill), and **Watch as Guest** (hidden hands + live guest count when > 0).
- **Economy & Streak:** **Shared bankroll & win streak** with Getaway. All 4 seats boot in (`4 × boot` pot); the **winning partnership (2 players)** splits the pot evenly (`2 × boot` payout each → `+1 × boot` net each), while the losing team forfeits their boot. Winning increments your win streak (triggering the 3+ streak bonus popup & confetti at game end); losing resets it.
- **Game Selection UX:** **Game switcher tabs** (`Getaway` | `Rung`) directly on the Main Menu, preserving the unified bankroll header and Solo / Public / Private launch flow.

### Thoughtful Defaults (Please Confirm or Adjust)
1. **Hand Victory & Kot Rule:**
   - **Single Sar:** First team to win **7 tricks** wins the hand immediately (or plays on if a team is undefeated on a 7–0 streak? Default: **end immediately at 7 tricks** to keep matches crisp and mobile-friendly, awarding a **"Kot" badge** if a team wins 7–0).
   - **Double Sar:** Tricks accumulate in a center pile until one team wins **2 consecutive tricks** to sweep the pile into their score. If Trick 13 finishes with an uncollected pile and neither team has reached 7 yet, the winner of Trick 13 collects the remaining pile so every hand concludes cleanly without a deadlock.
2. **Trump Caller Selection:** On Deal 1 (or any single-hand match), the starting Trump Caller is randomized (or Seat 0 in Solo if desired — default: **random seat** across all 4 seats so the human gets to call Rung and also defend against bot/opponent calls; in rematch rounds, the caller rotates clockwise).
3. **Multiplayer Seating & Teams:** Rung is strictly **4 players (2v2)** with fixed cross-table partnerships (**Team A: Seats 1 & 3** vs **Team B: Seats 2 & 4**). In the Private/Public Room Lobby, players see clear `Team A` / `Team B` indicators and can tap an open seat to choose their partner before the match starts.

---

## 1. Overview & Core Concept

**Rung** brings deep partnership trump strategy to complement **Getaway's** fast shedding chaos:
- **Classic 5–4–4 Deal:** Every player is dealt 5 cards first. The designated **Trump Caller** inspects their 5-card hand and declares **Rung** (Spades, Hearts, Diamonds, or Clubs). Once declared, the remaining 8 cards (4 + 4) are dealt to form 13-card hands and the caller leads Trick 1.
- **Partnership Trick-Taking:** Players must follow the led suit if able (Ace high down to 2 low). When void in the led suit, a player may cut (trump) with a Rung card or slough an off-suit card. The highest Rung card wins the trick; otherwise, the highest card of the led suit wins. The trick winner leads the next trick.
- **Two Authentic Scoring Modes:**
  - **Single Sar (Classic):** Every trick immediately counts `+1` for the winning partnership. First team to **7 tricks** wins the hand.
  - **Double Sar (Court Piece):** Won tricks stack in a visible center **Sar Pile**. A partnership only collects the entire pile when it wins **2 consecutive tricks** (by either partner on the same team). First team to collect **7+ tricks** wins the hand.

---

## 2. User Experience & Visual Design

Rung inherits the established luxury felt design system (`Fraunces` display headers, `Plus Jakarta Sans` UI copy, `JetBrains Mono` scores/timers, emerald felt oval table with 3D adaptive perspective) while keeping the viewport uncluttered on both mobile portrait and desktop screens.

### Main Menu Game Switcher
- A crisp segmented tab control (`Getaway` | `Rung`) sits cleanly above the play-mode cards on the Main Menu.
- Switching to **Rung** adapts the quick setup controls in place:
  - Locks table size to **4 Players (2v2)**.
  - Replaces Getaway-specific toggles with the **Rule Variant** selector (**Single Sar** | **Double Sar**).
  - Keeps **Difficulty** strictly labeled **Easy**, **Medium**, **Hard** (zero percentage disclosures), the balance-capped **Boot Slider** (`100` up to available balance, short-form currency `1H`, `5K`, `1.2M`), and the configurable **Card Throw Pace** slider (`1s–20s`, default `3s`).
- **Ongoing Public Matches** and **Match Invite Popups** display a clear game tag (`Getaway` or `Rung · Single Sar` / `Rung · Double Sar`) so players know exactly which game they are joining or spectating.

### Rung Table HUD & Visual Hierarchy
- **Zero-Clutter Spatial Budget:**
  - **Top-Left Collapsible `i` Bar:** Expands to reveal Match Mode, Variant (`Single Sar` / `Double Sar`), Pot (`4 × boot`), Pace, and Settings/Sound/Rules/Quit actions; collapses automatically to keep >80% of the viewport dedicated to the felt table.
  - **Top-Right Corner:** Compact circular SVG turn countdown ring (`TurnTimerBar`) + live guest icon/count shown **only when ≥ 1 guest is watching**.
  - **Compact Team Score & Rung Strip:** Positioned unobtrusively near the top felt rim — shows **Team A vs Team B** collected tricks (e.g., `Us 4 · Them 2`), the active **Rung Suit** symbol + suit name (e.g., `♥ Hearts`), and in Double Sar mode a crisp **Pile** counter (`Pile 2 · Us streak 1`) so players instantly know which team is one trick away from sweeping the pile.
- **2v2 Cross-Table Seat Arrangement:**
  - **Bottom:** You (Team A — emerald accent + `You` label).
  - **Top (Across):** Your Partner (Team A — emerald accent + `Partner` label).
  - **Left & Right:** Opponents (Team B — amber/rose accent + `Opponent` indicator, never relying on hue alone).
  - Preserves the ultra-compact player pill style: nickname + numeric card count badge (e.g., `13`) + compact amber **`H`** badge next to whoever currently holds the winning trick card. No mini card fans or verbose `"13 cards"` labels.
- **5–4–4 Trump Calling Overlay:**
  - During the calling phase, the Trump Caller's 5 dealt cards fan cleanly in `PlayerHand` at the bottom while a sleek centered suit-picker panel appears over the felt with 4 high-contrast touch targets (`♠ Spades`, `♥ Hearts`, `♦ Diamonds`, `♣ Clubs`, each ≥44px tall).
  - Non-callers (and guests) see a brief status cue (`Waiting for <Caller> to declare Rung…`) with the corner countdown ring active; if a human caller times out, the server/engine auto-selects their strongest suit so the match never stalls.
- **Center Trick & Tactile Feedback:**
  - Reuses the clean `CenterTrick` layout: displays only the led suit name (`Spades`, `Hearts`, `Diamonds`, `Clubs`) — no cluttered per-card player or `· High` sub-labels.
  - Subtle animated glow or brief felt toast when a player **cuts with Rung** or **sweeps a Double Sar pile** (`Team A swept +3 tricks!`), paired with tactile Web Audio card-snap and trick-sweep sound cues.
- **End-of-Hand Settlement & Streak Celebration:**
  - Clean Game Over modal showing final trick score (`7 – 4`, plus `KOT!` highlight on a `7 – 0` sweep), Winning Partnership names, per-player coin delta (`+1K` or `-1K`), and immediate **Play Again** / **Back to Menu** actions.
  - Reuses `ConfettiBurst` and `StreakBonusPopup` exclusively at game end when the local player hits a **3+ win streak** across Getaway and Rung.

---

## 3. Key Product Decisions & Trade-Offs

1. **Dedicated Rung Engine vs. Overloading Getaway Engine:**
   - **Decision:** Build a clean, pure TypeScript **Rung Engine** alongside the existing Getaway engine rather than branching inside Getaway's shedding state machine.
   - **Rationale:** Trick-taking with trump selection, 5–4–4 staged dealing, fixed 2v2 partnerships, and Double Sar consecutive-trick accumulation has fundamentally different invariants from Getaway's shedding/Thoka loop. Keeping the engines separate eliminates regression risk in Getaway while sharing common primitives (`deck`, `sound`, `economy`, `PlayingCard`, `PlayerHand`, `TableSeat`, `TurnTimerBar`, `BootSlider`).
2. **Partner-Aware Rung AI (Easy / Medium / Hard):**
   - **Easy:** Calls trump from its longest 5-card suit; plays random legal cards with basic trump usage when void.
   - **Medium:** Evaluates honors + length for trump calling; respects partner's currently winning card (plays lowest legal card instead of overtaking partner); trumps opponent's winning trick with the lowest winning Rung when void.
   - **Hard:** Tracks played high cards and known void suits across all 4 seats; draws trumps when leading with trump strength; protects partner's winning leads by sloughing losing singletons; and in **Double Sar** plays aggressively to break an opponent's 1-trick streak or lock in a 2nd consecutive trick to sweep a large center pile.
3. **Unified Multiplayer Room & Presence Pipeline:**
   - **Decision:** Extend existing rooms, public matchmaking queues, match invites, and ongoing match listings with `gameType: 'getaway' | 'rung'` and `rungVariant: 'single_sar' | 'double_sar'`.
   - **Rationale:** Players remain in a single live presence pool; public matchmaking automatically pairs players searching for the same game (and variant for Rung), broadcasts balance-gated invites tagged with the game name, allows early host/public start (auto-filling empty seats up to 4 with bots), supports seamless disconnected-human Auto-Bot takeover, and keeps guest spectating strictly zero-knowledge (hands masked on the server).
4. **Team Economy & Fairness:**
   - **Decision:** In Rung, all 4 seats post `boot` (`totalPot = 4 × boot`). Both members of the winning team receive `2 × boot` (`net = +boot` each); both members of the losing team net `-boot`.
   - **Trade-off:** Even if a human is paired with an AI bot (e.g., Solo mode or partially filled Public room), the human still pays `boot` and earns `+boot` net on victory—identical risk/reward fairness to a 4-human match without inflating payouts.

---

## 4. Technical Architecture & Data Strategy

### System & Real-Time Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Unified Main Menu Shell                         │
│   [ Bankroll & Streak ]   [ Tab: Getaway | Rung ]   [ Pace / Boot ]     │
└───────────────────┬─────────────────────────────────┬───────────────────┘
                    │                                 │
          ┌─────────▼─────────┐             ┌─────────▼─────────┐
          │   Getaway Flow    │             │     Rung Flow     │
          │ (Existing Engine  │             │  (New 2v2 Engine  │
          │   & Table Views)  │             │   & Table Views)  │
          └─────────┬─────────┘             └─────────┬─────────┘
                    │                                 │
    ┌───────────────┴───────────────┬─────────────────┴───────────────┐
    │                               │                                 │
┌───▼───────────────────┐ ┌─────────▼─────────┐ ┌─────────────────────▼───┐
│   Shared UI Kit       │ │  Shared Economy   │ │ Unified WebSocket Room  │
│ • PlayingCard / Hand  │ │ • localStorage    │ │   Manager (server.ts)   │
│ • Compact TableSeat   │ │   Bankroll/Streak │ │ • gameType routing      │
│ • Circular Timer      │ │ • Getaway Payouts │ │ • Server-auth 5-4-4     │
│ • BootSlider / FX     │ │ • Rung 2v2 Split  │ │ • Hidden-hand masking   │
└───────────────────────┘ └───────────────────┘ │ • Bot fill & takeover   │
                                                │ • Invites & Guests      │
                                                └─────────────────────────┘
```

### Rung Match State Machine

```
WAITING_FOR_DEAL ──► DEALING_5 ──► CALLING_RUNG (caller sees 5 cards, picks suit)
                                        │
                                        ▼
                                   DEALING_8 (deal remaining 8 cards → 13 each)
                                        │
                                        ▼
                             ┌──► PLAYING_TRICK (4 cards played in turn order)
                             │          │
                             │          ▼
                             │   TRICK_RESOLVING (pause per Pace; evaluate winner)
                             │          │
                             │          ├─ Single Sar: winningTeam.tricks += 1
                             │          └─ Double Sar: push to sarPile; if same team
                             │             won 2 consecutive tricks (or Trick 13),
                             │             winningTeam.tricks += sarPile; reset pile
                             │          │
                             └──────────┴─ (if max(teamA, teamB) < 7 and tricks < 13)
                                        │
                                        ▼ (team reaches 7+ tricks or Trick 13 ends)
                                    GAME_OVER (settle 2v2 pot, update shared streak)
```

### Core Data Entities
- **Rung Match State:**
  - `variant`: `'single_sar' | 'double_sar'`
  - `phase`: `'CALLING_RUNG' | 'PLAYING_TRICK' | 'TRICK_RESOLVING' | 'GAME_OVER'`
  - `players`: 4 fixed seats (`seat 0 & 2` → `team: 'A'`, `seat 1 & 3` → `team: 'B'`), each holding `id`, `name`, `isBot`, `hand` (masked to `cardCount` for opponents & guests over the wire), and `isCaller`.
  - `trumpCallerSeat`: `0 | 1 | 2 | 3`
  - `trumpSuit`: `Suit | null` (locked once declared during `CALLING_RUNG`)
  - `currentTrick`: ordered `{ seat, card }[]`, `ledSuit`, `highestSeat` (drives the compact `H` badge on the leading player's seat pill), and `activeTurnSeat`.
  - `teamTricks`: `{ A: number; B: number }`
  - `doubleSarState`: `{ pileCount: number; lastTrickWinnerTeam: 'A' | 'B' | null }`
  - `winnerTeam`: `'A' | 'B' | null`, `isKot`: `boolean`, `payouts`: per-seat coin settlement.
- **Multiplayer Protocol Extensions:**
  - Room creation, public auto-match, and presence invites accept `gameType: 'getaway' | 'rung'` and `rungVariant?: 'single_sar' | 'double_sar'`.
  - New client-to-server intents: `rung:select_trump` (`{ suit }`) and `lobby:swap_seat` (`{ targetSeat }`) for choosing a partner before start in 2v2 lobbies.
  - Server-authoritative state broadcaster (`game:state`) emits a sanitized per-recipient Rung view:
    - During `CALLING_RUNG`: each player sees only their own 5 dealt cards; opponents see `cardCount: 5`; guests see zero cards.
    - During `PLAYING_TRICK` / `TRICK_RESOLVING`: each player sees only their own remaining cards plus the public center trick, `trumpSuit`, `teamTricks`, and `doubleSarState`.
    - All turn timers (both trump selection and card play), pace-controlled bot delays (`1s–20s`, default `3s`), and disconnect auto-bot takeovers run authoritatively on the server.

### Interactive Component Mapping
- **Main Menu (`Getaway` | `Rung` tabs)** → switches active launch configuration, updates Solo/Public/Private payloads, and preserves shared coins, win streak, pace, and difficulty.
- **Room Lobby (Rung mode)** → renders 4 fixed seats grouped clearly as `Team A (Seats 1 & 3)` vs `Team B (Seats 2 & 4)` with open-seat tap-to-swap, variant badge (`Single Sar` / `Double Sar`), boot & pace settings, and host early-start (filling open seats with AI bots).
- **Rung Table (Solo & Multiplayer)** → binds `PlayerHand` legal-card highlighting to Rung follow-suit rules, overlays the 4-suit Rung Picker during `CALLING_RUNG` when it is the local player's turn to call, renders the compact Team Score + Rung Suit + Double Sar Pile strip, shows `H` on the trick-winning seat pill, and settles shared coins + 3+ streak celebrations on `GAME_OVER`.
