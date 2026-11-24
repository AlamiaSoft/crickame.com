---
name: gamepad-card-table
description: Design and implement multiplayer card game tables for GamePad.win (Bhabi Thulla / Get Away, and trick-taking or shedding card games). Use for any card table screen, hand layout, trick pile, seating, turn timer, or card rules engine.
---

# Card Table Design (Bhabi Thulla & Multiplayer Lounge)

This skill governs the visual and technical implementation of horizontal/landscape card game tables on GamePad.win, with `apps/web/bhaabi.html` as the golden implementation.

---

## 1. Table Architecture (Landscape 844×390 Baseline)

- **Orientation**: Landscape is the default for 3+ players. If opened on mobile in portrait, display an orientation advisory prompting rotation, with a non-blocking "Continue anyway" dismiss.
- **Background**: Deep vignette gradient `radial-gradient(ellipse at 50% 45%, #16213F 0%, #0B1020 70%)`.
- **Oval Felt Arena**:
  - Size: `624×226 px`, centered on table.
  - Border: `6px solid #1F2850` with `border-radius: 113px` and `box-shadow: inset 0 0 40px rgba(0,0,0,0.4)`.
  - Gradient: `radial-gradient(ellipse at 50% 40%, #1A6B52, #0C3B2E)`.
- **Seats Clockwise from Bottom (You)**:
  - Bottom: `me` (avatar 44px, name "You", card count, active timer ring).
  - Left: `left` (e.g. "Ayesha", avatar #FF8FA3, card count pill).
  - Top: `top` (e.g. "Hamza", avatar #A78BFA, card count pill).
  - Right: `right` (e.g. "Zara (bot)", avatar #5EEAD4, card count pill).
- **Seat Component (`PlayerSeat`)**:
  - 44px avatar with player initial.
  - 10s countdown SVG ring (`stroke-dasharray="151"`, stroke `#FFC857`, rotating from top).
  - Name pill + Card count pill with mini card icon.
- **Center Trick Pile (`PlayingCard`)**:
  - Cards in a cross pattern, each offset toward the seat that played it with slight natural rotation (-5° to +7°), size 56×80 px.
  - Active drop slot: 56×80 px dashed border (`2px dashed #FFC857`), pulsing with `animation: slot 1.5s infinite`.

---

## 2. Interactive Hand (`PlayingCard`)

- **Card Sizing**: 56×80 px default (height = `Math.round(w * 1.43)`).
- **Overlapping Fan**: Cards overlap by 26 px (`margin-left: -26px` on subsequent cards). Overlap scales dynamically if hand > 13 cards so cards never scroll horizontally off-screen.
- **Card States**:
  - `playable`: `border: 2px solid #FFC857`, `box-shadow: 0 0 0 3px rgba(255,200,87,0.35), 0 6px 14px rgba(0,0,0,0.4)`, lifted `translateY(-14px)`.
  - `dim` (unplayable): `opacity: 0.55`, background `#DDE3F5`. Tapping an unplayable card shows a subtle shake and banner: "Must follow led suit".
  - `face`: Standard resting face card on table.
  - `back`: Diagonal blue pattern (`repeating-linear-gradient(45deg, #1E3A8A 0 6px, #2A4FB5 6px 12px)`).
  - `ghost`: Transparent drop target placeholder with gold dashed border.
- **Card Action Controls (Bottom Right)**:
  - Sort Hand (suit/rank toggle).
  - Hint button (highlights optimal playable card).
  - Voice chat / quick emote notes button.

---

## 3. Bhabi Thulla (Get Away) Pure Rules Engine

- 52 cards, 4 players, 13 each.
- Holder of Ace of Spades (A♠) leads trick 1.
- Players must follow led suit if able.
- If void, throwing off-suit triggers **Thoka** (Cut): trick ends immediately; player who played highest card of led suit picks up entire pile and leads next.
- If all follow suit, pile is discarded to graveyard; highest card leads next.
- Players who empty hand escape **Safe** and sit out.
- Last player holding cards is the **Bhabi**!

---

## 4. Audio & Juice
- Haptic/visual pop on card play (`scale(1.05)`).
- Card pickup sweep animation when trick resolves into a seat's hand count.
- Confetti and "Safe!" badge celebration when human player gets away.
