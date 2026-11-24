---
name: gamepad-multiplayer-bots
description: Design the real-time multiplayer layer for GamePad.win rooms: server-authoritative game state, turn timers with grace, bot takeover and difficulty, reconnection, room codes and anti-cheat. Use for any multiplayer room, lobby, matchmaking or bot logic.
---

# Multiplayer and Bots

## Architecture
- Server is authoritative. Clients send intents (`playCard`), the server validates with the shared rules engine and broadcasts the new state.
- Transport: WebSocket (fallback to long-polling). Messages versioned: `{v, type, seq, payload}`.
- Never send other players' hands. Each client receives only its own hand plus card counts.
- Keep a per-room event log so a reconnecting client can replay or resync from `seq`.

## Rooms
- 4-character room code (no vowels, to avoid words), shareable link, QR code.
- States: `lobby → dealing → playing → finished`. Host can start with 2+ humans and fill the rest with bots.
- Lobby shows avatars, ready state and bot slots with difficulty chips (Easy, Normal, Hard).

## Turn timer
- 10 s per turn plus 10 s grace once per game, shown as the ring around the seat.
- On timeout: auto-play the lowest legal card and mark the seat "Idle". After 2 timeouts in a row, a bot takes the seat (small "Bot" pill) and the player can tap "Take back seat".

## Reconnection
- Hold the seat for 60 s. Show "Reconnecting 0:42" on the seat. Bot plays meanwhile, then hands control back on return.
- Resume from the last `seq` with a full state snapshot if the gap is larger than 20 events.

## Bots
- Levels: Easy (random legal card), Normal (play low, keep high cards for control, remember suits others failed to follow), Hard (card counting, infer void suits, minimize pile risk).
- Human-like delay: 600–1800 ms per move, never instant.
- Bots never see hidden hands. They get the same information a human would.
- Name bots clearly: "Zara (bot)".

## Fairness and safety
- Deal from a server-side seeded shuffle; store the seed for dispute review.
- Rate-limit actions per connection. Reject out-of-turn or illegal moves with a reason code, not a silent drop.
- Quick chat as preset phrases and voice notes only for ages 13+. No free text, no chat in kids rooms.
- Play credits only. No wagers, no cash-out, no purchasable chips.
