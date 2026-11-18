# GamePad Architecture, Threat Model, and Deployment Invariants (P3-12, P3-13)

**Version:** 1.0.0  
**Phase:** P3 — Target Architecture, Domain Model, and Contracts  
**Status:** RATIFIED  
**Governing Specs:** [`specs/001-platform-vision-and-shell/spec.md`](../specs/001-platform-vision-and-shell/spec.md), [`specs/003-player-identity-and-progression/spec.md`](../specs/003-player-identity-and-progression/spec.md), [`specs/004-realtime-rooms-and-communication/spec.md`](../specs/004-realtime-rooms-and-communication/spec.md), [`specs/005-economy-and-user-journeys/spec.md`](../specs/005-economy-and-user-journeys/spec.md)

---

## 1. System Trust Boundaries & Authority Model (P3-12)

GamePad enforces a **Zero-Client-Authority** model. The browser is treated solely as a presentation and intent-submission surface.

```mermaid
flowchart LR
    subgraph UntrustedZone ["Untrusted Client Zone"]
        Browser["Player Browser / PWA"]
    end

    subgraph EdgeBoundary ["Cloudflare Edge Perimeter"]
        WAF["Cloudflare WAF & DDoS Shield"]
        AuthGateway["JWT & Session Validator"]
    end

    subgraph AuthoritativeRuntime ["Authoritative Computation Zone"]
        DO["Durable Object Room (State Machine)"]
        APIRoute["Hono Worker (Ledger & Streaks)"]
    end

    subgraph StoragePerimeter ["Isolated Edge Storage"]
        D1[("Cloudflare D1 (SQL)")]
        R2[("Cloudflare R2 (Media)")]
    end

    Browser -- "HTTP / WSS (Untrusted)" --> WAF
    WAF --> AuthGateway
    AuthGateway -- "Validated WebSocket" --> DO
    AuthGateway -- "Signed API Request" --> APIRoute
    DO -- "Atomic Event Flush" --> D1
    APIRoute -- "Idempotent Ledger Mutate" --> D1
    APIRoute -- "Presigned Media URLs" --> R2
```

### Trust Matrix

| Operation | Client Authority | Server Authority | Enforcement Mechanism |
|---|:---:|:---:|---|
| **Turn / Card Action** | None (Submits intent) | Absolute | Durable Object validates command against current `Match.state` before applying reducer. |
| **Score / Winner** | None | Absolute | Computed purely within authoritative reducer upon terminal state. |
| **Credits / Wallet** | None | Absolute | D1 atomic transactions verify balance >= delta; immutable ledger append only. |
| **Voice Notes** | None (Uploads audio) | Absolute | Edge worker validates duration (<10s) and size (<256kB) before granting presigned R2 PUT URL. |
| **Identity Profile** | Partial (Name/avatar) | Absolute | Verified session token required; unique username collision check enforced in D1. |

---

## 2. Threat Model & Mitigation Controls (STRIDE)

| Threat Category | Potential Attack Vector | GamePad Architectural Defense |
|---|---|---|
| **Spoofing** | Attacker impersonates another player's seat in a multiplayer room. | WebSockets require cryptographically signed `authToken` containing `playerId` and `sessionId`. Durable Object strictly maps incoming connection to authorized `seatIndex`. |
| **Tampering** | Attacker tampers with game state payload or injects out-of-turn moves. | Server ignores state in client frames; client sends only `CommandEnvelope` containing `type` and parameters. Reducer rejects commands where `actorSeatIndex !== activeSeatIndex`. |
| **Repudiation** | Attacker claims they never spent credits on a match entry. | Every financial mutation generates an immutable double-entry row in `credit_ledger` tied to a unique `idempotencyKey` and `matchId`. |
| **Information Disclosure** | Competitor inspects hidden card hands or puzzle answers via network traffic. | Server scrubs private state before broadcast: each player receives only their own hand; opponents' hands are sanitized to `{ cardCount: number }`. Unrevealed puzzle answers are never sent in public DTOs. |
| **Denial of Service** | Flooding WebSocket with rapid commands or voice notes. | WebSocket frame rate-limited to 10 commands/second per connection. Exceeding drops connection. Voice uploads capped at 1 per 5 seconds per player. |
| **Elevation of Privilege** | Player calls `/api/admin/*` endpoints. | JWT payload verified for `role: 'admin'`; D1 `admin_users` table checked via edge middleware. |

---

## 3. Child Safety Architecture (COPPA & GDPR-K Compliance)

GamePad includes a dedicated Kids category catering to age bands `4-6`, `7-9`, and `10-12`. To ensure absolute child safety:
1. **Zero Child PII:** Child profiles require only a non-identifying display name (e.g. "Little Tiger") and an avatar selection. No email, phone number, real name, or location is ever collected.
2. **Guardian Authorization Gate:** Child profiles are strictly subordinate to an authenticated adult guardian account (`guardianPlayerId`).
3. **Hardware Air-Gap for Communication:** The client PWA shell completely unmounts microphone and text chat DOM elements when a child profile is active. Furthermore, the API and Durable Object gateway reject any voice note or chat message originating from a child profile token.
4. **Zero Monetization Exposure:** Store screens, credit top-ups, and ledger spending are locked behind a parental consent pin / gate.

---

## 4. Environment, Secrets, and Deployment Isolation (P3-13)

```mermaid
flowchart TD
    subgraph StagingEnv ["Isolated Staging Environment (Cloudflare)"]
        StagingWorker["gamepad-staging-api.amr-shah.workers.dev"]
        StagingWeb["gamepad-staging.amr-shah.workers.dev"]
        StagingD1[("gamepad-db-staging (d9087df0-fb30-4ad6-abbe-9619fe90f014)")]
        StagingR2[("gamepad-media-staging")]
    end

    subgraph ProdEnv ["Protected Production Environment (Cloudflare)"]
        ProdWorker["gamespad-api.amr-shah.workers.dev"]
        ProdWeb["gamespad-win.amr-shah.workers.dev"]
        ProdD1[("crickiq-db (b0d0399a-359e-49e4-af1e-d14f206345d6)")]
        ProdR2[("gamepad-media-prod")]
    end

    StagingWeb --> StagingWorker
    StagingWorker --> StagingD1
    StagingWorker --> StagingR2

    ProdWeb --> ProdWorker
    ProdWorker --> ProdD1
    ProdWorker --> ProdR2
```

### Invariants:
1. **Database Partitioning:** Staging and Production point to mutually exclusive D1 database UUIDs. Under no circumstances may staging configurations reference `crickiq-db`.
2. **Secret Separation:** Secrets (`GOOGLE_CLIENT_SECRET`, `JWT_SIGNING_KEY`, `SESSION_SECRET`) are provisioned separately via `wrangler secret put --env <target>`.
3. **Migration Discipline:** Schema migrations are validated on local D1 fixtures and staging before any production rollout. Rollback SQL files must be authored alongside forward migrations.

---

## 5. Observability, Recovery, and Resilience

1. **Correlation Tracking:** Every inbound HTTP request and WebSocket connection is assigned an `x-correlation-id` that propagates through API routes, Durable Objects, and database queries.
2. **Durable Object Hibernation:** Inactive rooms hibernate to conserve memory; Cloudflare automatically wakes them upon receiving incoming WebSocket traffic.
3. **10-Second Grace Reconnection:** Disconnected players receive a 10-second grace window during which game turns pause or are temporarily held. Upon timer expiration, an AI bot proxy automatically steps in to keep match progression fluid.
4. **Edge Health Probes:** `/health` endpoints continuously monitor edge latency, database round-trips, and DO heartbeat metrics.
