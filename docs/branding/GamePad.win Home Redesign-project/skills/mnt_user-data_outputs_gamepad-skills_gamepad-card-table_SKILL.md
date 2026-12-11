---
name: gamepad-card-table-legacy-archive
description: ARCHIVED / SUPERSEDED — Consolidated into skills/gamepad-game-designer/references/domain-archetypes.md. Do NOT use this archive copy.
---

> **SUPERSEDED ARCHIVE**: Consolidated into [`skills/gamepad-game-designer/references/domain-archetypes.md`](../../../../skills/gamepad-game-designer/references/domain-archetypes.md).

# Card Table Design (Legacy Archive)

## Layout (landscape 844×390 baseline)
- Landscape is the default for 3+ players. Lock orientation when the table opens; show a "rotate your phone" screen in portrait.
- Zones: top bar (44 px), felt oval (about 624×226, centered), seats on the oval edge, your hand fanned along the bottom, action buttons bottom-right.
- Seats clockwise from you: left, top, right. Seat = avatar 44 px, name, card count pill. Active seat gets a 10 s countdown ring (gold).
- Center pile: cards in a cross pattern, each offset toward the seat that played it, small rotation (-8° to 8°), 56×80 px. Empty slots are dashed outlines; the slot for the active player pulses.
- Safe area: keep controls 24 px from left/right edges (notches). Use `env(safe-area-inset-*)`.

## Hand rendering
- Card 56×80, overlap about 26 px so 13 cards fit in 56 + 12×26 = 368 px. Beyond 13, overlap more, never scroll.
- Sort by suit then rank. Suits alternate dark and red where possible for readability.
- Playable cards lift 14 px with a gold outline. Unplayable cards stay in place at 55% opacity. Tapping an unplayable card shakes it and shows a one-line reason ("Follow ♥").
- Play by tap-to-select then tap-again, or drag up. Never single-tap-to-play without an undo window of 600 ms.
- Card face: rank top-left (Space Grotesk 700), large central suit, red #C81E2B / dark #141B33 on #F8FAFF. Back: blue diagonal stripes with white border.

## Bhaabi (Get Away) rules, as configurable flags
- 52 cards, 4 players, 13 each. Holder of A♠ leads the first trick (`firstLeadAceSpades: true`).
- Players must follow the led suit if able.
- If a player cannot follow, they throw any card ("cut"). The trick ends immediately; the player who played the highest card of the led suit picks up the whole pile and leads next.
- If all follow suit, the pile is discarded and the highest card of the led suit leads next.
- A player who empties their hand is safe and leaves the round. The last player holding cards is the Bhaabi.
- Variant flags: `aceHigh`, `firstLeadAceSpades`, `mustPlayHighestOnFirstTrick`. Never hard-code a single variant; expose it in room settings.

## Rules engine
- Pure functions in a separate module: `legalMoves(hand, ledSuit)`, `resolveTrick(pile, ledSuit)`, `nextLeader(...)`, `isRoundOver(hands)`. No UI, no I/O. Unit-test with fixed seeds.
- The UI asks the engine which cards are legal; it never decides legality itself.

## States every table needs
Waiting for players, dealing, your turn, opponent's turn, trick resolving (cards sweep to winner or collector), pile pickup (cards fly into collector's seat, count animates), player out (seat greys with "Safe"), game over (Bhaabi reveal), disconnected (seat shows "Reconnecting 0:12"), bot takeover (small "Bot" pill).

## Money
No real-money wagering, stakes or purchasable chips. Play credits only, with no cash value.
