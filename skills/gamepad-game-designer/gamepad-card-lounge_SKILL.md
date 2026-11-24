---
name: gamepad-card-lounge
description: Design and implement the multiplayer Card Games Lounge for GamePad.win (cards.html), conforming to the approved mobile (390px) and desktop (1280px) responsive layouts. Covers live status strips, featured Bhabi card with table art, room code joining, open tables feed, 1-line Rung teaser, and 4-step illustrated rules sheet.
---

# Card Games Lounge Design & Architecture

The Card Games Lounge (`apps/web/cards.html`) is the social hub for real-time trick-taking and shedding card games on GamePad.win. It bridges quick-matching casual players with custom room hosts.

---

## 1. Core Principles & Layouts

### A. Viewport Archetypes
1. **Mobile Baseline (`390×1180` / fluid width < 1024px):**
   - Single-column vertical stream.
   - Fixed top bar with user streak & coin balance.
   - Header: "Card games" (Space Grotesk 26px bold #F1F4FF) + "Play with friends. Bots fill empty seats." (Inter 14px #B4BEE0).
   - **Featured Bhabi Card** with oval felt art preview (140px height) and fanned playing cards.
   - **Quick Room Code Join Box** (84px height, 4-char input with 2px letter-spacing + Join button).
   - **Open Tables Feed** with "See all" header, showing host avatar, seat occupancy dots (e.g. 3/4 seated), and instant Join CTA.
   - **Rung (Court Piece) Teaser** (76px compact 1-line card, blue gradient icon, "Notify me" button).
   - **How to Play Sheet Trigger** (64px interactive row opening 4-step modal).
   - Standard Mobile Bottom Navigation (`<gamepad-nav-bar active="cards">`).

2. **Desktop Baseline (`1280×820` / fluid width >= 1024px):**
   - **Zero stretched mobile UI**: Desktop uses a wide 2-column content grid with left sidebar navigation (`SideNav` or expanded shell nav) instead of a bottom nav bar stretching across 1920px.
   - **Left Column (600px width):**
     - Large Featured Bhabi Card (190px felt table art with 5-card fan + badges + "Play Bhabi" & "Create table" CTAs).
     - Rung 1-line teaser row (76px height).
     - How to play Bhabi 4-step sheet trigger (64px height).
   - **Right Column (358px width):**
     - Room Code Join box (84px height).
     - Open Tables feed with live friend badges and seat counters.

---

## 2. Visual Design Tokens & Table Art

| Element | Specification |
|---|---|
| Background | `#0B1020` |
| Surface Primary | `#141B33` (rounded-3xl / 20–24px radius) |
| Surface Secondary | `#1A2240` (border / chips) |
| Table Felt Gradient | `radial-gradient(ellipse at 50% 40%, #1A6B52, #0C3B2E)` with border `6px solid #1F2850` |
| Primary CTA ("Play Bhaabi") | `#FF5A5F` background, text `#0B1020`, Space Grotesk 16px bold, subtle glow animation |
| Secondary CTA ("Create table") | `border: 2px solid #4C8DFF`, text `#8FB4FF`, Space Grotesk 15px bold |
| Join CTA ("Join") | `#FF5A5F` (in table rows) or `#1A2240` (in room code box), text `#0B1020` or `#F1F4FF` |
| Live Badge | Pill `rgba(11,16,32,0.75)`, text `#8DF0B0`, 8px pulsing green dot (`animation: pulse 1.5s infinite`) |

---

## 3. Component Specs

### 1. Featured Bhabi Card
- **Felt Table Visual**: Contains an authentic green radial-felt oval with a layered hand fan of 5 cards:
  - Cards: `[A♠, K♥, 10♣, 7♦, 2♠]`
  - Rotations: `[-16deg, -8deg, 0deg, 8deg, 16deg]`
  - Margin offsets to create an arched fan effect.
- **Metadata**:
  - Title: "Bhabi" / "Bhabi Thulla" (Space Grotesk 24px bold)
  - Subtitle: "Also called Get Away · 4 players"
  - Chips: "Bots fill empty seats" and "Voice notes" (background `#1A2240`, text `#C9D2F0`)
- **Actions**:
  - Primary button: "Play Bhaabi" -> directs to `/bhaabi` (quick match into existing table or bot room).
  - Secondary button: "Create table" -> opens room configuration modal.

### 2. Room Code Join Box
- Clean, focused input container (84px height):
  - Input: 4-6 uppercase alphanumeric characters, centered or large tracking (`letter-spacing: 2px`).
  - Action: "Join" button triggering room routing `/bhaabi?room=CODE`.

### 3. Open Tables Feed (`TableRow`)
- Displays live active public rooms from edge session store or mock seed:
  - Host avatar: 44px circle with host initial, colored according to player theme (e.g. `#A78BFA`, `#FF8FA3`, `#5EEAD4`).
  - Room Title: e.g. "Hamza's table" (Space Grotesk 15px bold).
  - Seating dots: 4 dots (8×8px), filled red `#FF5A5F` for occupied seats, slate `#3A4678` for open seats.
  - Seating label: e.g. "3/4 seated · Friend".
  - Action button: 44px high "Join" button.

### 4. Rung (Court Piece) 1-Line Teaser
- **Rule: Never give coming-soon games equal 50% screen weight.**
- Compact 76px row:
  - 44×44px icon with blue gradient (`linear-gradient(135deg, #4C8DFF, #1E3A8A)`).
  - Title: "Rung (Court Piece)"
  - Subtitle: "2v2 teams · Coming soon"
  - Action: "Notify me" button (`border: 2px solid #3A4678`, text `#C9D2F0`). Stores notification intent in `localStorage`.

### 5. 4-Step Illustrated "How to Play" Sheet
- Trigger row: 64px button "How to play Bhaabi · 4 steps" with right chevron.
- Modal / Bottom Sheet containing 4 concise steps with mini visual diagrams:
  1. **The Deal & Lead**: 52 cards dealt equally (13 each). The player holding Ace of Spades (A♠) leads the first trick.
  2. **Must Follow Suit**: Every player must follow the led suit if they have a card of that suit in hand.
  3. **The Thoka (Cut)**: If you have no cards of the led suit, you throw any card. This triggers a Thoka! The player who played the highest card of the led suit picks up all cards from the table.
  4. **Escape Safe**: Whenever you run out of cards, you "Get Away" safe. The last player left holding cards is declared the **Bhabi**!

---

## 4. Canonical Naming Rule
Always use **"Bhabi Thulla"** (or "Bhabi Thulla (Get Away)"). Never use "Bhaabi Dhola", "Dhola", or "Thulla" alone without the canonical brand name.
