# GamePad Core Domain Model and Entity Specifications (P3-03, P3-04)

**Version:** 1.0.0  
**Phase:** P3 — Target Architecture, Domain Model, and Contracts  
**Status:** RATIFIED  
**Governing Specs:** [`specs/001-platform-vision-and-shell/spec.md`](../specs/001-platform-vision-and-shell/spec.md), [`specs/003-player-identity-and-progression/spec.md`](../specs/003-player-identity-and-progression/spec.md), [`specs/004-realtime-rooms-and-communication/spec.md`](../specs/004-realtime-rooms-and-communication/spec.md), [`specs/005-economy-and-user-journeys/spec.md`](../specs/005-economy-and-user-journeys/spec.md)

---

## 1. Entity-Relationship Model Overview

The GamePad domain model strictly decouples **Identity & Access Management (IAM)**, **Realtime Rooms & Matches**, **The GamePad Base Engine**, and **The Immutable Economy Ledger**.

```mermaid
erDiagram
    PLAYER ||--o{ IDENTITY_MAPPING : "has"
    PLAYER ||--o{ CHILD_PROFILE : "guards"
    PLAYER ||--o{ SESSION : "authenticates"
    PLAYER ||--|| WALLET : "owns"
    WALLET ||--o{ LEDGER_ENTRY : "records"
    PLAYER ||--o{ STREAK : "accumulates"
    
    ROOM ||--|{ SEAT : "contains"
    SEAT ||--o| PARTICIPANT : "allocates"
    PARTICIPANT }o--|| PLAYER : "maps to (or bot)"
    ROOM ||--o{ MATCH : "hosts"
    MATCH ||--o{ MATCH_EVENT : "logs"
    MATCH ||--o{ TURN : "sequences"
    
    ROOM ||--o{ VOICE_NOTE : "relays"
    ROOM ||--o{ CHAT_MESSAGE : "broadcasts"
```

---

## 2. Identity, Player, and Child Profile Domain Model (P3-03)

### 2.1 Player Entity (`usr_...`)
The root entity for all user interaction across GamePad. Google OAuth and Apple IDs are auxiliary external identities mapped to this internal ID.

```typescript
export interface Player {
  /** Canonical GamePad user ID (e.g., usr_01HXYZ1234567890ABCDEF) */
  id: string;
  /** Unique public username / handle (3-24 alphanumeric characters, lowercase) */
  username: string;
  /** Friendly display name shown in games and leaderboards */
  displayName: string;
  /** Avatar identifier key (e.g., 'cricketer_bat', 'avatar_lion') */
  avatarKey: string;
  /** Preferred ISO 639-1 locale code (e.g., 'en', 'ur', 'hi') */
  locale: string;
  /** Whether this is an unverified guest player */
  isGuest: boolean;
  /** Account moderation status */
  status: 'active' | 'suspended' | 'locked' | 'deleted';
  /** Account creation ISO timestamp */
  createdAt: string;
  /** Last active ISO timestamp */
  lastActiveAt: string;
}
```

### 2.2 External Identity Mapping (`idm_...`)
Decouples third-party auth providers (Google OAuth, Guest sessions) from the primary player entity.

```typescript
export interface IdentityMapping {
  id: string;
  playerId: string;
  provider: 'google' | 'guest' | 'apple';
  providerSubjectId: string; // e.g. Google sub claim or guest cookie token
  email?: string;
  verifiedAt: string;
  metadata?: Record<string, unknown>;
}
```

### 2.3 Child Profile Entity (`chd_...`)
Enforces child safety, COPPA/GDPR-K compliance, and guardian supervisory controls.

```typescript
export interface ChildProfile {
  id: string;
  guardianPlayerId: string;
  displayName: string;
  avatarKey: string;
  /** Age band determining available game complexity and visual affordances */
  ageBand: '4-6' | '7-9' | '10-12';
  /** Daily playtime quota in minutes (0 = unlimited up to bedtime) */
  dailyScreenTimeLimitMinutes: number;
  /** Text-to-speech auto-narration toggle */
  audioNarrationEnabled: boolean;
  /** Child safety invariants: strictly zero chat, voice, or monetization access */
  safetyFlags: {
    voiceAllowed: false;
    chatAllowed: false;
    monetizationAllowed: false;
  };
  createdAt: string;
}
```

---

## 3. Realtime Room, Seat, Participant, and Match Domain Model (P3-04)

### 3.1 Room Aggregate (`rm_...`)
Managed authoritatively by a dedicated Cloudflare Durable Object instance.

```typescript
export interface Room {
  id: string;
  gameId: string;
  category: 'cards' | 'puzzles' | 'kids';
  name: string;
  visibility: 'public' | 'private' | 'matchmaking';
  inviteCode?: string;
  status: 'waiting' | 'in_progress' | 'completed' | 'abandoned';
  createdByPlayerId: string;
  maxSeats: number;
  seats: Seat[];
  currentMatchId?: string;
  config: GameRuntimeConfig;
  createdAt: number; // Unix epoch ms
  updatedAt: number;
}
```

### 3.2 Seat & Participant Entities
Seats are numbered `0` to `maxSeats - 1`. A seat may be empty, occupied by a human, or delegated to an AI bot proxy.

```typescript
export interface Seat {
  index: number;
  status: 'empty' | 'reserved' | 'occupied' | 'bot_proxy';
  participantId?: string;
  botProfile?: BotProfile;
}

export interface Participant {
  id: string; // Socket or session correlation ID
  playerId: string;
  displayName: string;
  avatarKey: string;
  seatIndex: number;
  isBot: boolean;
  connected: boolean;
  joinedAt: number;
  lastPingAt: number;
  /** Disconnection grace timer (10s); triggers bot substitution on expiry */
  graceTimerExpiresAt?: number;
}

export interface BotProfile {
  id: string;
  displayName: string;
  avatarKey: string;
  skillLevel: 'novice' | 'intermediate' | 'expert';
  isProxyForPlayerId?: string; // Tracks human player being substituted
}
```

### 3.3 Match Aggregate (`mtc_...`)
Represents an individual round or playthrough within a Room.

```typescript
export interface Match<TState = unknown> {
  id: string;
  roomId: string;
  gameId: string;
  category: 'cards' | 'puzzles' | 'kids';
  status: 'initializing' | 'active' | 'paused' | 'finished' | 'aborted';
  state: TState;
  turnIndex: number;
  activeSeatIndex: number;
  startedAt: number;
  endedAt?: number;
  turnDeadlineAt?: number;
  scores: Record<number, number>; // seatIndex -> score
  winnerSeatIndex?: number;
  terminalSummary?: Record<string, unknown>;
}
```

---

## 4. Invariant Rules & Cross-Aggregate Contracts

1. **Identity Isolation:** Realtime room participants reference `Player.id` but cannot mutate player profiles or ledger balances directly.
2. **Bot Transparency:** When a human player disconnects for >10 seconds, their seat transitions to `status: 'bot_proxy'`. The UI displays a clear indicator that a bot proxy is playing on their behalf. If the human reconnects, they seamlessly resume control at the next turn boundary.
3. **Child Profile Sandbox:** Child profiles operate in an air-gapped mode where realtime multiplayer is limited to approved friendly matchmaking or local pass-and-play, with zero voice notes or open chat capabilities.
4. **Deterministic Reducers:** The `Match.state` is mutated *strictly* through pure reducers responding to validated commands, guaranteeing that any match can be replayed byte-for-byte from its event log.
