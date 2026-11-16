# GAMEPAD.win — Automated 1v1 Matchmaking & Duels Roadmap

> **Document Type:** Product & Architectural Roadmap  
> **Authority Document:** [GAMEPAD-PLATFORM-DIRECTION.md](file:///e:/Alamia/crickame.com/docs/product/GAMEPAD-PLATFORM-DIRECTION.md)  
> **Status:** Roadmap Backlog (Pending Activation)  
> **Governing Policy:** This document outlines the roadmap for automated online player pairing, ghost replay matchmaking, and calibrated AI practice bots for 1v1 Duels on GAMEPAD.win.

---

## 1. Executive Summary & Problem Statement

Currently, 1v1 Duels on GAMEPAD.win operate exclusively via **direct link invitation** (WhatsApp / P2P share). A player must manually send a URL to an external contact and wait for them to open the game.

When a solo player wants to duel immediately without sharing a link externally, the platform requires an **automated matchmaking pipeline** that pairs them instantly with:
1. **Real Online Players** (when concurrent active users are searching),
2. **Ghost Replay Matchups** (matching against real, verified past solves from today's leaderboard), and
3. **Calibrated AI Practice Bots** (when playing offline or practicing).

---

## 2. Matchmaking Architecture & Phased Rollout

```mermaid
flowchart TD
    Player["Player on /duels.html clicks 'Find Match'"] --> SelectGame["Select Game (GridLock / Minefield / CodeBreak)"]
    SelectGame --> FindQueue["POST /api/matchmaking/find\n(Check D1 / KV Waiting Pool)"]

    FindQueue --> HasLive{"Concurrent Online Opponent Found?<br/>(Within 3-5 seconds)"}
    
    HasLive -- Yes --> PairLive["1. Live Real-Time Match<br/>Pair with active online player"]
    HasLive -- No --> CheckGhost{"Real Solves Exist for Today's Puzzle in D1?"}

    CheckGhost -- Yes --> GhostMatch["2. Ghost Replay Match<br/>Race against real player's verified solve time<br/>(Matched within ±100 ELO rating)"]
    CheckGhost -- No --> AIMatch["3. Calibrated AI Partner<br/>Transparent training bot with realistic solve curves<br/>(e.g., 'Gamepad Bot · Master')"]

    PairLive --> StartMatch["Start 1v1 Showdown on Identical Board"]
    GhostMatch --> StartMatch
    AIMatch --> StartMatch
    StartMatch --> SettleDuel["Record Result in challenges Table & Update ELO/1v1 Record"]
```

---

## 3. Implementation Phases

### Phase 1: Ghost Replay Matchmaking (Highest Priority / Zero Cold-Start)
- **Why First:** Solves the "empty room" problem. Even with modest concurrent traffic, hundreds of players complete daily boards. A solo player can be matched instantly with a real human who completed today's puzzle earlier.
- **Mechanic:**
  - When a player clicks *"Instant Match"*, the API queries `game_sessions` for completed solves on today's `challenge_date` matching the selected `game_id`.
  - Filters by the player's ELO rating ($\pm 100$ points) to ensure a fair, competitive contest.
  - The player races against the real human's verified target time and attempt count.
  - **Zero Invented Data Invariant:** Uses verified player nicknames and real D1 session telemetry. Never generates fictitious competitors.
- **Estimated Dev Effort:** 1–2 days (queries existing D1 tables, no WebSockets required).

### Phase 2: Calibrated AI Practice Opponents (Offline & Training)
- **Why Second:** Enables immediate practice play, offline capability via PWA service worker, and warm-up games before competitive duels.
- **Mechanic:**
  - Clearly labeled as an AI partner: `GAMEPAD Bot (Casual)`, `GAMEPAD Bot (Pro)`, or `GAMEPAD Bot (Grandmaster)`.
  - Solves the identical board with realistic latency curves and human-like mistake distributions (e.g. GridLock in 22s for Casual, 11s for Pro).
  - Fully transparent: Never deceives the user into thinking an AI is a human.
- **Estimated Dev Effort:** 1–2 days.

### Phase 3: Live Concurrent Queue (WebSockets / Cloudflare Durable Objects)
- **Why Third:** Requires high concurrent user density to avoid queue timeouts.
- **Mechanic:**
  - Uses Cloudflare Durable Objects or KV with a 15-second matchmaking ticket.
  - When two players search simultaneously, creates a synchronized duel session.
  - If no live match is found within 5 seconds, gracefully cascades to **Phase 1 (Ghost Replay)** so the user experience is zero-wait.
- **Estimated Dev Effort:** 3–4 days.

---

## 4. API & Database Contracts (Ready for Implementation)

### Database Schema Expansion (`0008_matchmaking_queue.sql`)
```sql
-- Matchmaking tickets for active queue
CREATE TABLE IF NOT EXISTS matchmaking_queue (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL,
  challenge_date TEXT NOT NULL,
  elo_rating INTEGER NOT NULL DEFAULT 1200,
  status TEXT NOT NULL DEFAULT 'searching', -- 'searching', 'matched', 'expired'
  matched_challenge_id TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_matchmaking_active 
ON matchmaking_queue(game_id, challenge_date, status, elo_rating);
```

### API Endpoints
- `POST /api/matchmaking/find`: Enqueues player and attempts instant match (live or ghost).
- `GET /api/matchmaking/status/:ticketId`: Polls queue status (or falls back to ghost after 5s).
- `POST /api/matchmaking/cancel`: Removes player from the waiting pool.

---

## 5. UI Integration on `/duels.html`

When activated, `/duels.html` will gain an **"Instant Match"** action card:
- Button: `⚡ Find Online Match` (with 1-click game selector).
- Status feedback: *"Searching for opponent… (3s)"* -> *"Opponent found! Starting GridLock duel"*.
- Fallback toggle: `Practice with GAMEPAD Bot` for instant warmup.
