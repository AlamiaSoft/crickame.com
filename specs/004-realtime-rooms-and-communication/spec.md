# Feature Specification: 004 — Realtime Multiplayer Rooms, Seating Lifecycles, Bot Participants, and In-Game Communication

**Feature Branch**: `revamp/platform-foundation` (Tracked in `specs/004-realtime-rooms-and-communication/`)  
**Created**: 18 November 2026  
**Status**: Ready for Review / P1 Baseline  
**Governing Documents**:
- [`docs/platform-revamp/README.md`](file:///e:/Alamia/crickame.com/docs/platform-revamp/README.md)
- [`docs/platform-revamp/architecture-decisions.md`](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md) (GP-ADR-003, GP-ADR-010, GP-ADR-011)
- [`docs/platform-revamp/DAG.md`](file:///e:/Alamia/crickame.com/docs/platform-revamp/DAG.md) (Tasks P1-08, P1-09, P1-10, P1-11, P1-12, P1-13, P1-16)
- [Project Constitution](file:///e:/Alamia/crickame.com/.specify/memory/constitution.md)

---

## 1. Cloudflare Durable Objects Room Architecture & Lifecycle (P1-08)

### 1.1 Distinct Room and Match Lifecycles
The platform strictly separates the **Room lifecycle** (social lobby, seating, player arrivals, chat, rematch coordination) from the **Match lifecycle** (an authoritative single game session). A single room may host multiple sequential matches.

```mermaid
stateDiagram-v2
  [*] --> LOBBY: Host creates room (Durable Object spawned)
  LOBBY --> LOBBY: Players join / leave / ready up
  LOBBY --> STARTING: All ready / Host starts
  STARTING --> IN_MATCH: Initial deal / Challenge start
  IN_MATCH --> IN_MATCH: Turn actions / Trick resolutions
  IN_MATCH --> MATCH_ENDED: Terminal state reached / Winner declared
  MATCH_ENDED --> LOBBY: Rematch voted (New match in same room)
  MATCH_ENDED --> CLOSED: Room expires / Host closes
  LOBBY --> CLOSED: 15-min idle timeout
  CLOSED --> [*]
```

### 1.2 Room Codes, Links, and Discovery
- **Room Identification:** 6-character uppercase alphanumeric code (e.g. `BHA774`).
- **Shareable Invitation Link:** `https://play.gamepad.win/card-games?room=BHA774`.
- **WhatsApp Integration (P1-16):** 1-tap invite button generating encoded share text:  
  `"Join my Bhaabi Dhola table on GamePad! Tap here to play: https://play.gamepad.win/card-games?room=BHA774"`.
- **Idle Timeout:** Rooms inactive for 15 minutes automatically hibernate and cleanly terminate in Durable Objects.

---

## 2. Seating Models & Capability Declarations (P1-09)

Games declare their seating capability in their manifest; the room coordination layer enforces declared constraints:
1. **Fixed-Seat Partnerships (e.g. Rung / Court Piece):**
   - Exactly 4 seats labeled `North`, `East`, `South`, `West`.
   - Partnerships are fixed diagonally: `North-South` vs. `East-West`.
   - Match cannot start until all 4 seats are occupied by players or assigned AI bots.
2. **Variable-Seat Free-for-All (e.g. Bhaabi Dhola):**
   - Minimum 3 players, maximum 6 players.
   - Dynamic clockwise turn rotation starting from the holder of the Ace of Spades.
   - Players who shed all cards exit the active turn cycle; remaining players continue until one *Bhaabi* is left.

---

## 3. Participants, AI Bots & Reconnect Handling (P1-10)

### 3.1 Participant Types
- **Human Players:** Authenticated via internal GamePad UUID.
- **AI Computer Bots:** Server-executed bots with distinct visual badging (`🤖 Bot`) and configurable difficulty (easy, standard, master). Bots adhere to the exact same game rules and visibility limits as humans.
- **Spectators:** Permitted in public rooms or friendly private tables; receive delayed or public-only match state without access to private cards.

### 3.2 Reconnect Storms & Bot Proxying
- **WebSocket Session Resume:** When a mobile browser switches tabs or temporarily loses connection, the client reconnects using an ephemeral session token.
- **10-Second Disconnect Grace:**
  - If a player disconnects during active play, a 10-second countdown badge is shown on their avatar to all opponents.
  - If the player reconnects within 10s, their view instantly synchronizes from the Durable Object memory state.
  - If the player fails to return within 10s, an AI bot proxy takes over their seat, executing valid legal moves to prevent stalled matches.
  - When the human returns, control is seamlessly restored without resetting the match.

---

## 4. Responsive Gameplay UX & Immersion (P1-11)

- **Fullscreen Immersion:** Utilizes the Web Fullscreen API where available; provides zero-scroll fixed viewport on iOS Safari.
- **Adaptive Breakpoints:**
  - **Mobile Portrait (<640px):** Circular oval card table layout with own hand docked at bottom; swipe/tap gestures with minimum 44px hit targets.
  - **Mobile Landscape & Tablet (640px–1024px):** Expanded horizontal felt table with side-panel game logs and chat drawers.
  - **Desktop Wide (>1024px):** Rich table view with persistent right-hand chat/stats drawer and keyboard hotkeys.
- **Haptic Feedback:** Native vibration triggers on trick wins, turn warnings (last 5s), and penalty actions.

---

## 5. In-Game Communication Architecture (P1-12)

### 5.1 Contextual Floating Emotes & Stickers
- Quick-reaction radial menu: 8 animated stickers (applause, crying, laughing, fire, thinking, shocked, thumbs-up, heart).
- Emotes render as floating SVG physics animations above the player's avatar.

### 5.2 Text Chat & Moderation Policy
- Pre-set tactical quick-chats: *"Good game!"*, *"Hurry up!"*, *"Well played!"*, *"Unbelievable!"*.
- Free-form text chat restricted to authenticated players; subject to client-side and edge profanity filtering.
- Player safety controls: 1-tap **Mute Player**, **Block User**, and **Report Table** flags.

### 5.3 Asynchronous Voice Messages (GP-ADR-010)
- **Capture:** Browser `MediaRecorder` API (`audio/webm` on Chromium, `audio/mp4` on Safari).
- **Constraints:** Maximum duration **10 seconds** per voice note; maximum rate 2 notes per minute per player.
- **Edge Storage:** Voice clips uploaded directly to Cloudflare R2 via presigned URLs.
- **Retention & Safety:** Auto-deleted from R2 after 7 calendar days; voice audio can be reported for moderation.
- **Live Voice Notice (GP-ADR-011):** Continuous real-time WebRTC voice is deferred and will not be implemented in this phase.

---

## 6. Match Event Logs, Replay & Dispute Auditability (P1-13)

### 6.1 Structured Append-Only Event Stream
Every action in a match generates an immutable event envelope:
```typescript
export interface MatchEvent {
  sequenceNumber: number;
  matchId: string;
  roomId: string;
  timestamp: string;
  actorPlayerId: string;
  eventType: 'DEAL' | 'PLAY_CARD' | 'PENALTY_THULLA' | 'TRICK_WON' | 'PLAYER_SHED' | 'MATCH_END';
  payload: Record<string, unknown>;
}
```

### 6.2 Durable Snapshot Persistence
- During live play, state and events reside in Durable Object memory for ultra-fast, zero-latency turn resolution.
- Upon match conclusion (`MATCH_END`), the complete event log, final rankings, score differentials, and wallet rewards are flushed into Cloudflare D1 via an atomic transaction.
- Players can review historical game replays step-by-step from their profile.

---

## 7. Functional Requirements Summary

- **FR-ROM-001**: Cloudflare Durable Objects MUST govern active room lifecycle, capacity enforcement, and WebSocket broadcasts.
- **FR-ROM-002**: Room codes MUST be 6 alphanumeric characters; URLs MUST generate 1-tap WhatsApp invitation previews.
- **FR-ROM-003**: System MUST support both fixed 4-seat partnerships and variable 3–6 seat free-for-all tables.
- **FR-ROM-004**: System MUST trigger an AI bot proxy if a disconnected player does not reconnect within 10 seconds.
- **FR-ROM-005**: Voice messages MUST use browser MediaRecorder and Cloudflare R2 with strict 10s limits and 7-day TTL.
- **FR-ROM-006**: Match events MUST be appended to an immutable event stream and persisted to D1 upon match conclusion.
