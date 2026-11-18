# Feature Specification: 005 — Platform Economy, Non-Gambling Rewards, Referrals, and End-to-End User Journeys

**Feature Branch**: `revamp/platform-foundation` (Tracked in `specs/005-economy-and-user-journeys/`)  
**Created**: 18 November 2026  
**Status**: Ready for Review / P1 Final Milestone  
**Governing Documents**:
- [`docs/platform-revamp/README.md`](file:///e:/Alamia/crickame.com/docs/platform-revamp/README.md)
- [`docs/platform-revamp/architecture-decisions.md`](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md)
- [`docs/platform-revamp/DAG.md`](file:///e:/Alamia/crickame.com/docs/platform-revamp/DAG.md) (Tasks P1-14, P1-17, P1-18)
- [Project Constitution](file:///e:/Alamia/crickame.com/.specify/memory/constitution.md)

---

## 1. Platform Economy & Non-Gambling Compliance (P1-14)

### 1.1 Virtual Play Credits & Ledger Immutability
- **Play Credits:** In-game virtual currency used for room stakes, hints, cosmetic avatar borders, and casual challenge entries.
- **D1 Idempotent Ledger Invariant:** All credit grants, spends, and refunds must pass through an append-only transaction ledger in Cloudflare D1. Every mutation requires an `idempotency_key TEXT UNIQUE` and foreign keys marked with `ON DELETE RESTRICT`.

### 1.2 Absolute Non-Gambling Invariants
1. **No Wagering or Chance Mechanics:** Gameplay is strictly skill-based, puzzle logic, or deterministic card strategy.
2. **One-Way Currency Flow:** Purchased or earned play credits CANNOT be redeemed, withdrawn, or converted back to real-world monetary value.
3. **Compliance Gate:** Any cashable promotional prize, tournament prize pool, or sponsored challenge remains strictly blocked until formal legal, tax, anti-fraud, and KYC compliance sign-offs are completed (Phase P13 gate).
4. **Kids Isolation:** Child accounts (`/kids`) are structurally barred from the credit ledger, wallet balance UI, and reward redemption.

### 1.3 Referral Attribution & Social Sharing
- Every player profile receives a unique 6-character referral code (e.g. `REF_88A2`).
- When a new referee signs up via `https://gamepad.win/?ref=REF_88A2` and completes their first daily game solve:
  - Both referrer and referee receive a bonus credit reward.
  - Attribution event logged in `referral_attribution` table with anti-abuse fingerprinting (IP rate limits, device checks).

---

## 2. End-to-End User Journeys (P1-17)

### Journey A: Seamless Guest-to-Permanent Account Onboarding
```mermaid
flowchart TD
  Visit[First Visit to gamepad.win] --> GuestID[Guest Identity Assigned]
  GuestID --> SolvePuzzle[Solve Daily Puzzle in <60s]
  SolvePuzzle --> StreakPrompt["Prompt: 'Save your 1-Day Streak'"]
  StreakPrompt --> GoogleAuth[Click 'Sign in with Google']
  GoogleAuth --> ServerMerge[D1 Atomic Batch: Transfer Guest Stats to Permanent UUID]
  ServerMerge --> SyncedSession[Session Synced: Streak & Solve Intact]
```

### Journey B: Social Multiplayer Card Room Flow
1. **Room Creation:** Player taps "Create Room" on `/card-games` $\rightarrow$ Selects Bhaabi Dhola, 4 players, 15s turn timer $\rightarrow$ Durable Object room `gp_room_BHA774` spawns.
2. **WhatsApp Invitation:** Host taps "Invite on WhatsApp" $\rightarrow$ 3 friends tap link $\rightarrow$ WebSockets connect directly to Durable Object.
3. **Gameplay & Secrecy:** Cards dealt via server PRNG; each player receives only their 13 cards. Turns advance clockwise.
4. **Voice Note Banter:** Player 2 holds mic icon $\rightarrow$ records 5s audio $\rightarrow$ uploads to R2 $\rightarrow$ audio bubble pops up on opponent screens with 1-tap playback.
5. **Match Conclusion & Rematch:** Last player with cards receives Bhaabi penalty; match snapshot flushed to D1; players vote "Rematch" $\rightarrow$ new game starts in same room.

### Journey C: The Daily Competitor (00:00 UTC Drop)
1. **Countdown Alert:** Player opens PWA at 23:59 UTC; top bar timer hits 00:00:00 UTC $\rightarrow$ daily drop banner triggers.
2. **Solve Sequence:** Player completes **GridLock** (sports matrix) $\rightarrow$ **Merge Rush** (timed burst sprint) $\rightarrow$ **Daily Flip** (tile memory).
3. **Grand Slam Unlock:** Solving all active puzzles on the same date triggers "Grand Slam Architect" confetti animation and increments the Grand Slam streak.
4. **Podium Check:** Player checks `/ranks.html` $\rightarrow$ sees their updated weekly score and rank on the Championship Podium.

### Journey D: Bot Proxy & Reconnect Recovery
1. **Matchmaking:** 3 human players queue for Rung $\rightarrow$ System adds standard AI bot `🤖 Bot_Arjun` to fill the 4th seat.
2. **Network Dropout:** Human Player 3 takes an elevator, losing cellular connectivity.
3. **10s Grace Window:** Player 3's avatar shows a 10s countdown timer.
4. **Bot Proxy Fallback:** At $t = 10\text{s}$, server spawns a bot proxy that plays valid legal moves on Player 3's behalf.
5. **Seamless Reconnect:** Player 3 exits the elevator; client WebSocket reconnects with session token; control is restored without disrupting the table.

### Journey E: Kids Developmental Mode
1. **Guardian Lock:** Parent taps `/kids` $\rightarrow$ PWA switches to playful dark-blue/coral theme with large friendly animal icons.
2. **Toddler Gameplay:** 4-year-old taps "Animal Match" $\rightarrow$ audio guidance prompts: *"Can you find the matching lion?"* $\rightarrow$ animal roars on correct match $\rightarrow$ celebratory star bursts.
3. **Protected Exit:** Child tries to tap the navigation bar $\rightarrow$ Guardian modal appears ($8 \times 6 = ?$) $\rightarrow$ requires adult input to return to the public hub.

---

## 3. Spec Kit Quality Review & Acceptance (P1-18)

All 5 core specifications have been systematically reviewed against the program DAG and Project Constitution:
- [x] **001**: Platform Vision, Public Marketing (`gamepad.win`), and Unified PWA Shell (`play.gamepad.win`).
- [x] **002**: Category Catalogues & Experiences (Card Engine, Kids Guardian Model, Puzzle Suite & Merge Rush).
- [x] **003**: Player Identity, Guest Account Linking, and Consolidated Session Hydration (`GET /api/session`).
- [x] **004**: Realtime Multiplayer Rooms (Durable Objects), Bot Proxies, and Asynchronous Voice Messages (R2).
- [x] **005**: Platform Economy, Non-Gambling Compliance, Referrals, and End-to-End User Journeys.

**Phase P1 is complete. All product specifications and user journeys are documented, testable, and ready to guide Phase P2 technical spikes.**
